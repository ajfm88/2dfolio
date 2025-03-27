/**
 * src/game/battle_interface.ts — 1:1 MIRROR, strict, of `src/battle_interface.c`
 * (refs/pokeemeraude/src/battle_interface.c, ~2600 lines).
 *
 * CONSOLIDATION IN PROGRESS (same function/global names as the decomp):
 *   ✅ BARS chunk (formerly battle-hp-bar.ts): SetBattleBarStruct (1015) ·
 *      MoveBattleBar (2238) · CalcNewBarValue (2334) · CalcBarFilledPixels (2413) ·
 *      GetScaledExpFraction (2497) · GetHPBarLevel (2527) · struct battleBars.
 *   ✅ PARTY-SUMMARY chunk (formerly battle-party-summary.ts):
 *      CreatePartyStatusSummarySprites (1450) · Task_HidePartyStatusSummary (1671)
 *      + _BattleStart_1/_2/_DuringBattle · SpriteCB_StatusSummaryBar/Balls_* (1817-1910)
 *      + subsprite tables (535-635) · gBattlerStatusSummaryTaskId.
 *   ⏳ TO ABSORB (phases C2-C3, still living in src/engine/battle/):
 *      battle-healthbox-l.ts (CreateBattlerHealthboxSprites / UpdateHealthboxAttribute /
 *      SetHealthboxSprite* / InitBattlerHealthboxCoords / UpdateHpTextInHealthbox /
 *      MoveBattleBarGraphically) + battle-healthbox.ts (camelCase rendering primitives
 *      to be renamed to the decomp names: UpdateLvlInHealthbox / UpdateNickInHealthbox /
 *      UpdateStatusIconInHealthbox / TextIntoHealthboxObject / assets) +
 *      SwapHpBarsWithHpText (battle-controller-player) + GetScaledHPFraction (util).
 *
 * The old engine files are RE-EXPORTS of this mirror (zero duplication — the code
 * lives HERE). Platform layer (sprites/OAM/tasks) = src/engine/system (see
 * sprite-c-platform-layer); FLAT sprite model (no .oam sub-object).
 */

import { MAX_BATTLERS_COUNT } from './engine/battle/state';
import { DestroySprite } from './sprite';

/** 1:1 decomp `u8 GetScaledHPFraction(s16 hp, s16 maxhp, u8 scale)`
 *  (battle_interface.c:2517-2525). Re-homed here from engine/battle/util.ts
 *  (consolidation C4); util.ts re-exports it. */
export function GetScaledHPFraction(hp: number, maxhp: number, scale: number): number {
  if (maxhp === 0) return 0;
  const result = Math.floor((hp * scale) / maxhp);
  if (result === 0 && hp > 0) return 1;
  return result;
}

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `B_HEALTHBAR_PIXELS` (battle_interface.c:2236) = 48 pixels = 6 tiles. */
export const B_HEALTHBAR_PIXELS = 48;

/** 1:1 decomp `B_EXPBAR_PIXELS` (battle_interface.c:2235) = 64 pixels = 8 tiles. */
export const B_EXPBAR_PIXELS = 64;

/** 1:1 decomp enum {HEALTH_BAR, EXP_BAR} (battle_interface.h:12-16). */
export const HEALTH_BAR = 0;
export const EXP_BAR = 1;

/** 1:1 decomp enum HP_BAR_* (battle_interface.h:18-25). */
export const HP_BAR_EMPTY = 0;
export const HP_BAR_RED = 1;
export const HP_BAR_YELLOW = 2;
export const HP_BAR_GREEN = 3;
export const HP_BAR_FULL = 4;

/** 1:1 decomp `Q_24_8(n)` macro = n << 8 (fixed-point 24.8). */
function Q_24_8(n: number): number { return n << 8; }

/** 1:1 decomp `Q_24_8_TO_INT(n)` macro = n >> 8. */
function Q_24_8_TO_INT(n: number): number { return n >> 8; }

// ─── BattleBarInfo struct 1:1 decomp ───────────────────────────────────────

/** 1:1 decomp `struct BattleBarInfo` (= field of `gBattleSpritesDataPtr->battleBars[]`).
 *  Tracking of a smooth bar animation (HP or EXP). */
export interface BattleBarInfo {
  /** Healthbox sprite ID (= reference for the graphical update). */
  healthboxSpriteId: number;
  /** Max value of the bar (= maxHP or maxExp). */
  maxValue: number;
  /** Old value before the update (= currentHP or currentExp pre-damage). */
  oldValue: number;
  /** Received value: positive = damage (drain), negative = heal (fill). */
  receivedValue: number;
  /** Current animation value (= interpolated between oldValue and newValue).
   *  Q24.8 fixed-point when maxValue < scale*8 (= small max → smoother).
   *  Sentinel `-32768` = first frame, init pending. */
  currValue: number;
}

/** Helper: creates a blank BattleBarInfo. */
function _makeBlankBattleBarInfo(): BattleBarInfo {
  return { healthboxSpriteId: 0, maxValue: 0, oldValue: 0, receivedValue: 0, currValue: 0 };
}

/** 1:1 decomp `gBattleSpritesDataPtr->battleBars[MAX_BATTLERS_COUNT]`.
 *  Per-battler tracking of the bar animation in progress. */
export const battleBars: BattleBarInfo[] = (() => {
  const arr: BattleBarInfo[] = [];
  for (let i = 0; i < MAX_BATTLERS_COUNT; i++) arr.push(_makeBlankBattleBarInfo());
  return arr;
})();

// ─── SetBattleBarStruct (battle_interface.c:1015) — 1:1 decomp ─────────────

/** 1:1 decomp `SetBattleBarStruct(battler, healthboxSpriteId, maxVal, oldVal, receivedValue)`
 *  (battle_interface.c:1015-1022). Initialises a BattleBarInfo to start a
 *  drain/fill animation.
 *
 *  The `currValue = -32768` is the sentinel for the CalcNewBarValue first-call
 *  init (= it copies oldValue into currValue, in Q24.8 if maxValue < scale). */
export function SetBattleBarStruct(
  battler: number, healthboxSpriteId: number,
  maxVal: number, oldVal: number, receivedValue: number,
): void {
  battleBars[battler].healthboxSpriteId = healthboxSpriteId;
  battleBars[battler].maxValue = maxVal;
  battleBars[battler].oldValue = oldVal;
  battleBars[battler].receivedValue = receivedValue;
  battleBars[battler].currValue = -32768;
}

// ─── MoveBattleBar (battle_interface.c:2238) — 1:1 decomp ──────────────────

/** 1:1 decomp `MoveBattleBar(battler, healthboxSpriteId, whichBar, unused)`
 *  (battle_interface.c:2238-2273). Ticks one frame of the bar drain animation.
 *  Returns the bar's current value after this tick, or -1 if the animation
 *  has finished (= newValue reached).
 *
 *  The caller must call it every frame until it returns -1. The graphical update
 *  (= MoveBattleBarGraphically) is called as a side effect on each tick. */
export function MoveBattleBar(
  battler: number, _healthboxSpriteId: number, whichBar: number, _unused: number,
): number {
  let currentBarValue: number;
  const bar = battleBars[battler];

  if (whichBar === HEALTH_BAR) {
    // HP bar : scale 6 (= B_HEALTHBAR_PIXELS / 8 = 48/8 = 6), toAdd 1.
    const newCurr = _calcNewBarValueRef({ value: bar.currValue });
    currentBarValue = CalcNewBarValue(
      bar.maxValue, bar.oldValue, bar.receivedValue,
      newCurr, B_HEALTHBAR_PIXELS / 8, 1,
    );
    bar.currValue = newCurr.value;
  } else {
    // EXP bar : scale 8 (= B_EXPBAR_PIXELS / 8 = 64/8 = 8), toAdd dynamic.
    let expFraction = GetScaledExpFraction(
      bar.oldValue, bar.receivedValue, bar.maxValue, 8,
    );
    if (expFraction === 0) expFraction = 1;
    expFraction = Math.abs(Math.floor(bar.receivedValue / expFraction));

    const newCurr = _calcNewBarValueRef({ value: bar.currValue });
    currentBarValue = CalcNewBarValue(
      bar.maxValue, bar.oldValue, bar.receivedValue,
      newCurr, B_EXPBAR_PIXELS / 8, expFraction,
    );
    bar.currValue = newCurr.value;
  }

  // 1:1 decomp lines 2266-2267: graphical update (= MoveBattleBarGraphically).
  // Our port: the caller wires it to battle-healthbox.ts via _moveBattleBarGraphicallyHook.
  if (whichBar === EXP_BAR || whichBar === HEALTH_BAR) {
    _moveBattleBarGraphicallyHook(battler, whichBar);
  }

  if (currentBarValue === -1) {
    bar.currValue = 0;
  }

  return currentBarValue;
}

/** Helper: wraps a primitive number in an object for pass-by-ref. */
type _ValueRef = { value: number };
function _calcNewBarValueRef(_r: _ValueRef): _ValueRef { return _r; }

/** Hook to wire the graphical update (= 1:1 decomp `MoveBattleBar` calls
 *  `MoveBattleBarGraphically`). WIRED at boot by battle-healthbox-l.ts:469
 *  `setMoveBattleBarGraphicallyHook(MoveBattleBarGraphically)` (rendering via the
 *  gHealthboxSpriteIds model). The default no-op below is only used BEFORE this
 *  wiring (= between the import of this module and that of battle-healthbox-l.ts). */
let _moveBattleBarGraphicallyHook: (battler: number, whichBar: number) => void = (): void => {
  // default no-op (overridden at boot by setMoveBattleBarGraphicallyHook).
};
export function setMoveBattleBarGraphicallyHook(fn: (battler: number, whichBar: number) => void): void {
  _moveBattleBarGraphicallyHook = fn;
}

// ─── CalcNewBarValue (battle_interface.c:2334) — 1:1 decomp ────────────────

/** 1:1 decomp `CalcNewBarValue(maxValue, oldValue, receivedValue, currValue*, scale, toAdd)`
 *  (battle_interface.c:2334-2411). Computes the bar's next value for the
 *  smooth animation.
 *
 *  Logic:
 *  - First call (currValue == -32768): init currValue from oldValue
 *    (= in Q24.8 if maxValue < scale).
 *  - Per call: advances currValue by one step (toAdd or Q_24_8(maxValue)/scale).
 *  - Returns -1 if it has arrived at newValue (= animation done).
 *  - Otherwise returns the current displayed value.
 *
 *  `currValue` is passed by reference (= TS object wrapper). */
export function CalcNewBarValue(
  maxValue: number, oldValue: number, receivedValue: number,
  currValue: _ValueRef, scale: number, toAdd: number,
): number {
  let ret: number;
  let newValue: number;
  scale *= 8;

  // 1:1 decomp lines 2339-2345: first function call init.
  if (currValue.value === -32768) {
    if (maxValue < scale) {
      currValue.value = Q_24_8(oldValue);
    } else {
      currValue.value = oldValue;
    }
  }

  newValue = oldValue - receivedValue;
  if (newValue < 0) newValue = 0;
  else if (newValue > maxValue) newValue = maxValue;

  // 1:1 decomp lines 2353-2362: done check.
  if (maxValue < scale) {
    if (newValue === Q_24_8_TO_INT(currValue.value) && (currValue.value & 0xFF) === 0) {
      return -1;
    }
  } else {
    if (newValue === currValue.value) {
      return -1;
    }
  }

  // 1:1 decomp lines 2364-2391: maxValue < scale path (Q24.8 fixed point).
  if (maxValue < scale) {
    const localToAdd = Math.floor(Q_24_8(maxValue) / scale);

    if (receivedValue < 0) {
      // 1:1 decomp lines 2369-2376: fill bar right (heal).
      currValue.value += localToAdd;
      ret = Q_24_8_TO_INT(currValue.value);
      if (ret >= newValue) {
        currValue.value = Q_24_8(newValue);
        ret = newValue;
      }
    } else {
      // 1:1 decomp lines 2378-2390: move bar left (damage).
      currValue.value -= localToAdd;
      ret = Q_24_8_TO_INT(currValue.value);
      // 1:1 decomp lines 2382-2384: try round up if fractional remains.
      if ((currValue.value & 0xFF) > 0) ret++;
      if (ret <= newValue) {
        currValue.value = Q_24_8(newValue);
        ret = newValue;
      }
    }
  } else {
    // 1:1 decomp lines 2392-2408: maxValue >= scale path (integer arithmetic).
    if (receivedValue < 0) {
      currValue.value += toAdd;
      if (currValue.value > newValue) currValue.value = newValue;
      ret = currValue.value;
    } else {
      currValue.value -= toAdd;
      if (currValue.value < newValue) currValue.value = newValue;
      ret = currValue.value;
    }
  }

  return ret;
}

// ─── CalcBarFilledPixels (battle_interface.c:2413) — 1:1 decomp ────────────

/** 1:1 decomp `CalcBarFilledPixels(maxValue, oldValue, receivedValue, currValue*, pixelsArray, scale)`
 *  (battle_interface.c:2413-2459). Computes how many pixels are filled
 *  per tile (= 8 pixels per tile, 6 or 8 tiles in total).
 *
 *  Returns the total of filled pixels (=0 to 48 for HP, 0 to 64 for EXP).
 *  `pixelsArray[]` is filled with the count per tile (0..8). */
export function CalcBarFilledPixels(
  maxValue: number, oldValue: number, receivedValue: number,
  currValue: _ValueRef, pixelsArray: number[], scale: number,
): number {
  let pixels: number;
  let filledPixels: number;

  let newValue = oldValue - receivedValue;
  if (newValue < 0) newValue = 0;
  else if (newValue > maxValue) newValue = maxValue;

  const totalPixels = scale * 8;

  // 1:1 decomp line 2427: init pixelsArray to 0.
  for (let i = 0; i < scale; i++) pixelsArray[i] = 0;

  // 1:1 decomp lines 2429-2432: compute pixels.
  if (maxValue < totalPixels) {
    pixels = (currValue.value * totalPixels / maxValue) >> 8;
  } else {
    pixels = currValue.value * totalPixels / maxValue;
  }
  pixels = Math.floor(pixels);

  filledPixels = pixels;

  // 1:1 decomp lines 2436-2456: distribute pixels per tile.
  if (filledPixels === 0 && newValue > 0) {
    pixelsArray[0] = 1;
    filledPixels = 1;
  } else {
    for (let i = 0; i < scale; i++) {
      if (pixels >= 8) {
        pixelsArray[i] = 8;
      } else {
        pixelsArray[i] = pixels;
        break;
      }
      pixels -= 8;
    }
  }

  return filledPixels;
}

// ─── GetScaledExpFraction (battle_interface.c:2497) — 1:1 decomp ───────────

/** 1:1 decomp `GetScaledExpFraction(oldValue, receivedValue, maxValue, scale)`
 *  (battle_interface.c:2497-2515). Scaled EXP fraction for the MoveBattleBar
 *  EXP path (= determines the speed of the EXP bar animation). */
export function GetScaledExpFraction(
  oldValue: number, receivedValue: number, maxValue: number, scale: number,
): number {
  scale *= 8;
  let newVal = oldValue - receivedValue;

  if (newVal < 0) newVal = 0;
  else if (newVal > maxValue) newVal = maxValue;

  // s8 cast on the decomp side; we simulate it by clipping to signed 8 bits.
  const oldToMaxFull = Math.floor(oldValue * scale / maxValue);
  const newToMaxFull = Math.floor(newVal * scale / maxValue);
  const oldToMax = _toS8(oldToMaxFull);
  const newToMax = _toS8(newToMaxFull);
  const result = oldToMax - newToMax;

  return Math.abs(result);
}

/** Helper: convert int to signed 8-bit (s8). */
function _toS8(v: number): number {
  v = v & 0xFF;
  if (v >= 128) v -= 256;
  return v;
}

// ─── GetHPBarLevel (battle_interface.c:2527) — 1:1 decomp ──────────────────

/** 1:1 decomp `GetHPBarLevel(hp, maxhp)` (battle_interface.c:2527-2549).
 *  HP colour level classification (FULL/GREEN/YELLOW/RED/EMPTY). */
export function GetHPBarLevel(hp: number, maxhp: number): number {
  let result: number;

  if (hp === maxhp) {
    result = HP_BAR_FULL;
  } else {
    const fraction = GetScaledHPFraction(hp, maxhp, B_HEALTHBAR_PIXELS);
    if (fraction > Math.floor(B_HEALTHBAR_PIXELS * 50 / 100)) {
      result = HP_BAR_GREEN;
    } else if (fraction > Math.floor(B_HEALTHBAR_PIXELS * 20 / 100)) {
      result = HP_BAR_YELLOW;
    } else if (fraction > 0) {
      result = HP_BAR_RED;
    } else {
      result = HP_BAR_EMPTY;
    }
  }

  return result;
}

// ─── Devtools expose ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleHpBar = {
  SetBattleBarStruct, MoveBattleBar, CalcNewBarValue, CalcBarFilledPixels,
  GetScaledExpFraction, GetHPBarLevel,
  battleBars,
  HEALTH_BAR, EXP_BAR,
  HP_BAR_EMPTY, HP_BAR_RED, HP_BAR_YELLOW, HP_BAR_GREEN, HP_BAR_FULL,
  B_HEALTHBAR_PIXELS, B_EXPBAR_PIXELS,
};
/**
 * battle-party-summary.ts — 1:1 strict port of the PARTY SUMMARY chunk of
 * `battle_interface.c` (the bar + 6 team-status balls at the intro of trainer
 * battles, and at switch-out during battle).
 *
 * Source of truth: refs/pokeemeraude/src/battle_interface.c
 *   - sStatusSummaryBar_Subsprites_Enter/Exit + tables   (lines 535-635)
 *   - sStatusSummaryBarSpriteSheet/Pal + Balls            (lines 640-658)
 *   - sOamData_64x32 / sOamData_StatusSummaryBalls        (lines 661-693)
 *   - sStatusSummaryBar/BallsSpriteTemplates              (lines 695-737)
 *   - CreatePartyStatusSummarySprites                     (lines 1450-1668)
 *   - Task_HidePartyStatusSummary (+_BattleStart_1/_2/_DuringBattle) (lines 1671-1809)
 *   - SpriteCB_StatusSummaryBar_Enter/Exit                (lines 1817-1831)
 *   - SpriteCB_StatusSummaryBalls_Enter/Exit/OnSwitchout  (lines 1833-1910)
 *
 * Assets (same gfx as the decomp, pre-extracted):
 *   - ball_status_bar.png 128×8 = 16 tiles = gBattleInterface_BallStatusBarGfx (0x200)
 *   - ball_display.png     32×8 =  4 tiles = gHealthboxElementsGfxTable[HEALTHBOX_GFX_STATUS_BALL..]
 *     (4 consecutive states: Full(+0) / Empty(+1) / Statused(+2) / Fainted(+3) — the order
 *      of the +N is that of the decomp's `oam.tileNum += N`: +1 empty, +2 status, +3 fainted.)
 *
 * CHUNK of battle_interface.c → to be CONSOLIDATED into src/game/battle_interface.ts
 * (mirror migration). Platform divergence: loads PNG async (preloaded, then
 * LoadSpriteSheet/LoadSpritePalette synchronous 1:1); SE via __PlaySE (no panning).
 */

import { getRuntime, SetSubspriteTables, clearSubspriteTable, FreeSpriteTilesByTag, type NamingSubsprite } from '../harness/runtime/decomp-globals';
import { LoadSpriteSheet, LoadSpritePalette, FreeSpritePaletteByTag } from './sprite';
import { loadIndexedPngStrict, extractPngPlte } from '../harness/gba/png-loader';
import { gBattleTypeFlags } from './engine/battle/state';
import { GET_BATTLER_SIDE, B_SIDE_PLAYER, BATTLE_TYPE_DOUBLE, BATTLE_TYPE_MULTI, BATTLE_TYPE_TWO_OPPONENTS } from './engine/battle/constants';
import {
  setPartyStatusSummaryShown, incSummaryBarsActive, decSummaryBarsActive, getSummaryBarsActive,
} from './engine/battle/battle-sprites-data';
import { SE_BALL_TRAY_ENTER, SE_BALL_TRAY_BALL, SE_BALL_TRAY_EXIT } from '../include/constants/songs';

// ─── Constants 1:1 ───────────────────────────────────────────────────────────
const PARTY_SIZE = 6;
/** 1:1 decomp `HP_EMPTY_SLOT` (battle_interface.h): empty slot / egg. */
export const HP_EMPTY_SLOT = 0xFFFF;
const TILE_BYTES = 32;

/** 1:1 decomp `struct HpAndStatus` (battle_interface.h). */
export interface HpAndStatus { hp: number; status: number; }

/** 1:1 decomp `EWRAM_DATA u8 gBattlerStatusSummaryTaskId[MAX_BATTLERS_COUNT]`
 *  (battle_main.c) — taskId of the party-summary bar, per battler. */
export const gBattlerStatusSummaryTaskId: number[] = [0, 0, 0, 0];

// ─── Sprite/task plumbing types (flat runtime model) ────────────────────────
interface Spr {
  spriteId: number; oamIndex: number;
  x: number; y: number; x2: number; y2: number;
  data: number[]; tileBase: number; subpriority: number;
  invisible: boolean; inUse: boolean; hFlip: boolean;
  objMode: number;
  callback: ((s: Spr) => void) | null;
}
interface Tsk { taskId: number; func: ((t: Tsk) => void) | null; data: number[]; }

function _rt(): ReturnType<typeof getRuntime> { return getRuntime(); }
function _spr(id: number): Spr | undefined {
  return _rt()?.gSprites[id] as unknown as Spr | undefined;
}
function _playSE(id: number): void {
  const g = globalThis as { __PlaySE?: (id: number) => void };
  g.__PlaySE?.(id);
}

// ─── Subsprite tables 1:1 (battle_interface.c:535-635) ──────────────────────
// decomp .x = u16 truncated to s8 (DISPLAY_WIDTH=240→-16 ; 32*5=160→-96 ; 32*6=192→-64 ;
// 32*7=224→-32 ; 32*0..2 = 0/32/64). Enter bar = 128px [x-96, x+32).
const sStatusSummaryBar_Subsprites_Enter: readonly NamingSubsprite[] = [
  { x: -96, y: 0, shape: 1, size: 1, tileOffset: 0,  priority: 1 },
  { x: -64, y: 0, shape: 1, size: 1, tileOffset: 4,  priority: 1 },
  { x: -32, y: 0, shape: 1, size: 1, tileOffset: 8,  priority: 1 },
  { x: 0,   y: 0, shape: 1, size: 1, tileOffset: 12, priority: 1 },
];
// Exit = 192px (right extension, reuses tileOffset 8 ×2 + 12 at the end).
const sStatusSummaryBar_Subsprites_Exit: readonly NamingSubsprite[] = [
  { x: -96, y: 0, shape: 1, size: 1, tileOffset: 0,  priority: 1 },
  { x: -64, y: 0, shape: 1, size: 1, tileOffset: 4,  priority: 1 },
  { x: -32, y: 0, shape: 1, size: 1, tileOffset: 8,  priority: 1 },
  { x: 0,   y: 0, shape: 1, size: 1, tileOffset: 8,  priority: 1 },
  { x: 32,  y: 0, shape: 1, size: 1, tileOffset: 8,  priority: 1 },
  { x: 64,  y: 0, shape: 1, size: 1, tileOffset: 12, priority: 1 },
];

// ─── Assets (tags 1:1; data preloaded, then LoadSpriteSheet sync 1:1) ────────
const TAG_STATUS_SUMMARY_BAR_TILE = 'TAG_STATUS_SUMMARY_BAR_TILE';
const TAG_STATUS_SUMMARY_BALLS_TILE = 'TAG_STATUS_SUMMARY_BALLS_TILE';
const TAG_STATUS_SUMMARY_BAR_PAL = 'TAG_STATUS_SUMMARY_BAR_PAL';
const TAG_STATUS_SUMMARY_BALLS_PAL = 'TAG_STATUS_SUMMARY_BALLS_PAL';
const BALL_STATUS_BAR_PNG = '/decomp/em/battle_interface/ball_status_bar.png';
const BALL_DISPLAY_PNG = '/decomp/em/battle_interface/ball_display.png';

let _barGfx: Uint8Array | null = null;        // 16 tiles (0x200)
let _ballsGfx: Uint8Array | null = null;      // 4 tiles (0x80)
let _barPal: Uint16Array | null = null;
let _ballsPal: Uint16Array | null = null;

/** Preloads the PNGs (1×). The LoadSpriteSheet/Palette (tags) calls happen at EVERY
 *  creation, 1:1 decomp CreatePartyStatusSummarySprites lines 1489-1492. */
async function _ensurePartySummaryAssets(): Promise<boolean> {
  if (_barGfx && _ballsGfx && _barPal && _ballsPal) return true;
  try {
    const bar = await loadIndexedPngStrict(BALL_STATUS_BAR_PNG, 4);
    const balls = await loadIndexedPngStrict(BALL_DISPLAY_PNG, 4);
    const barPlte = await extractPngPlte(BALL_STATUS_BAR_PNG);
    const ballsPlte = await extractPngPlte(BALL_DISPLAY_PNG);
    if (!barPlte || !ballsPlte) return false;
    _barGfx = bar.charData; _ballsGfx = balls.charData;
    _barPal = barPlte.subarray(0, 16); _ballsPal = ballsPlte.subarray(0, 16);
    return true;
  } catch { return false; }
}

// ─── Sprite callbacks 1:1 (battle_interface.c:1817-1910) ────────────────────

/** 1:1 `SpriteCB_StatusSummaryBar_Enter` (:1817): slides x2 toward 0 by step data[0]. */
function SpriteCB_StatusSummaryBar_Enter(sprite: Spr): void {
  if (sprite.x2 !== 0) sprite.x2 += sprite.data[0];
}

/** 1:1 `SpriteCB_StatusSummaryBar_Exit` (:1823): accelerates outward. */
function SpriteCB_StatusSummaryBar_Exit(sprite: Spr): void {
  sprite.data[1] += 32;
  if (sprite.data[0] > 0) sprite.x2 += sprite.data[1] >> 4;
  else sprite.x2 -= sprite.data[1] >> 4;
  sprite.data[1] &= 0xF;
}

/** 1:1 `SpriteCB_StatusSummaryBalls_Enter` (:1833): delay data[1], then x2
 *  accelerates (data[3]+=56, step = data[3]>>4) toward 0; SE on arrival. */
function SpriteCB_StatusSummaryBalls_Enter(sprite: Spr): void {
  if (sprite.data[1] > 0) { sprite.data[1]--; return; }
  const isOpponent = sprite.data[2];
  let v = (sprite.data[3] + 56) & 0xFFFF;
  sprite.data[3] = v & 0xFFF0;
  if (isOpponent !== 0) {
    sprite.x2 += v >> 4;
    if (sprite.x2 > 0) sprite.x2 = 0;
  } else {
    sprite.x2 -= v >> 4;
    if (sprite.x2 < 0) sprite.x2 = 0;
  }
  if (sprite.x2 === 0) {
    // 1:1: data[7]!=0 (empty slot) → SE_BALL_TRAY_EXIT, otherwise SE_BALL_TRAY_BALL.
    // (stereo pan omitted: __PlaySE without pan, port pattern.)
    if (sprite.data[7] !== 0) _playSE(SE_BALL_TRAY_EXIT);
    else _playSE(SE_BALL_TRAY_BALL);
    sprite.callback = null;  // = SpriteCallbackDummy
  }
}

/** 1:1 `SpriteCB_StatusSummaryBalls_Exit` (:1878). */
function SpriteCB_StatusSummaryBalls_Exit(sprite: Spr): void {
  if (sprite.data[1] > 0) { sprite.data[1]--; return; }
  const isOpponent = sprite.data[2];
  let v = (sprite.data[3] + 56) & 0xFFFF;
  sprite.data[3] = v & 0xFFF0;
  if (isOpponent !== 0) sprite.x2 += v >> 4;
  else sprite.x2 -= v >> 4;
  if (sprite.x2 + sprite.x > 248 || sprite.x2 + sprite.x < -8) {
    sprite.invisible = true;
    sprite.callback = null;  // = SpriteCallbackDummy
  }
}

/** 1:1 `SpriteCB_StatusSummaryBalls_OnSwitchout` (:1904): follows the bar. */
function SpriteCB_StatusSummaryBalls_OnSwitchout(sprite: Spr): void {
  const bar = _spr(sprite.data[0]);
  if (!bar) return;
  sprite.x2 = bar.x2;
  sprite.y2 = bar.y2;
}

// ─── CreatePartyStatusSummarySprites 1:1 (battle_interface.c:1450-1668) ─────

/** 1:1 decomp `u8 CreatePartyStatusSummarySprites(battler, partyInfo, skipPlayer,
 *  isBattleStart)` — creates the bar (subsprites, slide-in) + 6 ball icons + the
 *  task that holds them. Returns the taskId. Platform ASYNC: the gfx are preloaded by
 *  ensurePartySummaryAssets (see the controller handlers). */
export function CreatePartyStatusSummarySprites(
  battler: number, partyInfo: HpAndStatus[], skipPlayer: boolean, isBattleStart: boolean,
): number {
  const rt = _rt();
  if (!rt || !_barGfx || !_ballsGfx || !_barPal || !_ballsPal) return -1;

  // ── lines 1459-1487: geometry per side. (B_POSITION_OPPONENT_RIGHT = doubles.)
  let isOpponent: boolean;
  let bar_X: number, bar_Y: number, bar_pos2_X: number, bar_data0: number;
  if (GET_BATTLER_SIDE(battler) === B_SIDE_PLAYER) {
    isOpponent = false;
    bar_X = 136; bar_Y = 96;
    bar_pos2_X = 100;
    bar_data0 = -5;
  } else {
    isOpponent = true;
    bar_X = 104; bar_Y = 40;
    bar_pos2_X = -100;
    bar_data0 = 5;
  }

  // ── lines 1489-1492: load sheets + palettes (tags 1:1, idempotent per tag).
  const barTileStart = LoadSpriteSheet({ data: _barGfx, size: 0x200, tag: TAG_STATUS_SUMMARY_BAR_TILE });
  const ballsTileStart = LoadSpriteSheet({ data: _ballsGfx, size: 0x80, tag: TAG_STATUS_SUMMARY_BALLS_TILE });
  const barPalSlot = LoadSpritePalette({ data: _barPal, tag: TAG_STATUS_SUMMARY_BAR_PAL });
  const ballsPalSlot = LoadSpritePalette({ data: _ballsPal, tag: TAG_STATUS_SUMMARY_BALLS_PAL });

  // ── lines 1494-1507: the bar (sOamData_64x32, subpriority 10) + Enter subsprites.
  const bar = rt.CreateSpriteAtOam({
    tileId: barTileStart, paletteBank: barPalSlot,
    x: bar_X, y: bar_Y,
    shape: 1, size: 3,           // 1:1 sOamData_64x32 (the real rendering = subsprites)
    priority: 1, subpriority: 10,
  });
  const barSp = _spr(bar.spriteId);
  if (!barSp) return -1;
  barSp.tileBase = barTileStart;
  SetSubspriteTables(bar.spriteId, sStatusSummaryBar_Subsprites_Enter);
  barSp.x2 = bar_pos2_X;
  barSp.data[0] = bar_data0;
  if (isOpponent) {
    barSp.x -= 96;
    barSp.hFlip = true;          // 1:1 oam.matrixNum = ST_OAM_HFLIP
  } else {
    barSp.x += 96;
  }
  barSp.callback = SpriteCB_StatusSummaryBar_Enter as unknown as Spr['callback'];

  // ── lines 1509-1538: 6 ball icons (8×8, subpriority 9).
  const ballIds: number[] = [];
  for (let i = 0; i < PARTY_SIZE; i++) {
    const b = rt.CreateSpriteAtOam({
      tileId: ballsTileStart, paletteBank: ballsPalSlot,
      x: bar_X, y: bar_Y - 4,
      shape: 0, size: 0,
      priority: 1, subpriority: 9,
    });
    const sp = _spr(b.spriteId);
    if (!sp) continue;
    sp.tileBase = ballsTileStart;
    sp.callback = (isBattleStart ? SpriteCB_StatusSummaryBalls_Enter : SpriteCB_StatusSummaryBalls_OnSwitchout) as unknown as Spr['callback'];
    sp.data[0] = bar.spriteId;
    if (!isOpponent) {
      sp.x += 10 * i + 24;
      sp.data[1] = i * 7 + 10;
      sp.x2 = 120;
    } else {
      sp.x -= 10 * (5 - i) + 24;
      sp.data[1] = (6 - i) * 7 + 10;
      sp.x2 = -120;
    }
    sp.data[2] = isOpponent ? 1 : 0;
    ballIds.push(b.spriteId);
  }

  // ── lines 1540-1650: ball states (tileNum += 1 empty / 2 status / 3 KO).
  // (BATTLE_TYPE_ARENA clause omitted: arenaLostMons not ported, type never set.)
  const setTile = (spriteId: number, delta: number, isEmpty: boolean): void => {
    const sp = _spr(spriteId);
    if (!sp) return;
    sp.tileBase += delta;
    const oam = rt.gba.oam[sp.oamIndex];
    if (oam) oam.tileId = sp.tileBase;
    if (isEmpty) sp.data[7] = 1;
  };
  if (GET_BATTLER_SIDE(battler) === B_SIDE_PLAYER) {
    if (gBattleTypeFlags & BATTLE_TYPE_MULTI) {
      for (let i = 0; i < PARTY_SIZE; i++) {
        if (partyInfo[i].hp === HP_EMPTY_SLOT) setTile(ballIds[i], 1, true);
        else if (partyInfo[i].hp === 0) setTile(ballIds[i], 3, false);
        else if (partyInfo[i].status !== 0) setTile(ballIds[i], 2, false);
      }
    } else {
      // 1:1 lines 1566-1592: empty slots are placed on the RIGHT (var decreases),
      // real mons on the LEFT (i increases).
      let iReal = 0, varEmpty = PARTY_SIZE - 1;
      for (let j = 0; j < PARTY_SIZE; j++) {
        if (partyInfo[j].hp === HP_EMPTY_SLOT) { setTile(ballIds[varEmpty], 1, true); varEmpty--; continue; }
        if (partyInfo[j].hp === 0) setTile(ballIds[iReal], 3, false);
        else if (partyInfo[j].status !== 0) setTile(ballIds[iReal], 2, false);
        iReal++;
      }
    }
  } else {
    if (gBattleTypeFlags & (BATTLE_TYPE_MULTI | BATTLE_TYPE_TWO_OPPONENTS)) {
      let v = PARTY_SIZE - 1;
      for (let i = 0; i < PARTY_SIZE; i++) {
        if (partyInfo[i].hp === HP_EMPTY_SLOT) setTile(ballIds[v], 1, true);
        else if (partyInfo[i].hp === 0) setTile(ballIds[v], 3, false);
        else if (partyInfo[i].status !== 0) setTile(ballIds[v], 2, false);
        v--;
      }
    } else {
      // 1:1 lines 1622-1649: empty slots on the LEFT (i increases), real mons on the RIGHT
      // (PARTY_SIZE-1-var decreases).
      let iEmpty = 0, varReal = 0;
      for (let j = 0; j < PARTY_SIZE; j++) {
        if (partyInfo[j].hp === HP_EMPTY_SLOT) { setTile(ballIds[iEmpty], 1, true); iEmpty++; continue; }
        if (partyInfo[j].hp === 0) setTile(ballIds[PARTY_SIZE - 1 - varReal], 3, false);
        else if (partyInfo[j].status !== 0) setTile(ballIds[PARTY_SIZE - 1 - varReal], 2, false);
        varReal++;
      }
    }
  }

  // ── lines 1652-1666: the holding task (TaskDummy prio 5) + fields 1:1
  // (tBattler=data[0], tSummaryBarSpriteId=data[1], tBallIconSpriteId(i)=data[3+i],
  //  tIsBattleStart=data[10]).
  const taskId = rt.CreateTask(() => { /* 1:1 TaskDummy */ }, 5);
  const task = rt.gTasks[taskId] as unknown as Tsk | undefined;
  if (task) {
    task.data[0] = battler;
    task.data[1] = bar.spriteId;
    for (let i = 0; i < PARTY_SIZE; i++) task.data[3 + i] = ballIds[i] ?? -1;
    task.data[10] = isBattleStart ? 1 : 0;
  }
  if (isBattleStart) incSummaryBarsActive();   // 1:1 animationData->field_9_x1C++
  _playSE(SE_BALL_TRAY_ENTER);                 // 1:1 PlaySE12WithPanning(SE_BALL_TRAY_ENTER, 0)
  void skipPlayer;  // used by the decomp for B_POSITION_OPPONENT_RIGHT (doubles)
  return taskId;
}

// ─── Task_HidePartyStatusSummary 1:1 (battle_interface.c:1671-1809) ─────────

const BLDCNT_HIDE = 0x3F40;  // 1:1 BLDCNT_TGT2_ALL | BLDCNT_EFFECT_BLEND
function _bldAlpha(eva: number, evb: number): number { return (eva & 0x1F) | ((evb & 0x1F) << 8); }

/** 1:1 decomp `void Task_HidePartyStatusSummary(u8 taskId)` — starts the removal
 *  (alpha fade + slide-out if battle-start, fade only otherwise). Set it via
 *  `gTasks[taskId].func = Task_HidePartyStatusSummary` (Hide handlers). */
export function Task_HidePartyStatusSummary(task: Tsk): void {
  const rt = _rt();
  if (!rt) return;
  const isBattleStart = task.data[10] !== 0;
  const summaryBarSpriteId = task.data[1];
  const battler = task.data[0];

  rt.SetGpuReg?.(0x050, BLDCNT_HIDE);
  rt.SetGpuReg?.(0x052, _bldAlpha(16, 0));
  task.data[15] = 16;  // tBlend

  for (let i = 0; i < PARTY_SIZE; i++) {
    const sp = _spr(task.data[3 + i]);
    if (sp) sp.objMode = 1;  // ST_OAM_OBJ_BLEND
  }
  const barSp = _spr(summaryBarSpriteId);
  if (barSp) barSp.objMode = 1;

  if (isBattleStart) {
    for (let i = 0; i < PARTY_SIZE; i++) {
      // 1:1: on the opponent side the delays apply in reverse order.
      const id = GET_BATTLER_SIDE(battler) !== B_SIDE_PLAYER
        ? task.data[3 + (PARTY_SIZE - 1 - i)]
        : task.data[3 + i];
      const sp = _spr(id);
      if (!sp) continue;
      sp.data[1] = 7 * i;
      sp.data[3] = 0;
      sp.data[4] = 0;
      sp.callback = SpriteCB_StatusSummaryBalls_Exit as unknown as Spr['callback'];
    }
    if (barSp) {
      barSp.data[0] = (barSp.data[0] / 2) | 0;
      barSp.data[1] = 0;
      barSp.callback = SpriteCB_StatusSummaryBar_Exit as unknown as Spr['callback'];
      SetSubspriteTables(summaryBarSpriteId, sStatusSummaryBar_Subsprites_Exit);
    }
    task.func = Task_HidePartyStatusSummary_BattleStart_1;
  } else {
    task.func = Task_HidePartyStatusSummary_DuringBattle;
  }
}

/** 1:1 `Task_HidePartyStatusSummary_BattleStart_1` (:1727): alpha fade, 1 step per 2 frames. */
function Task_HidePartyStatusSummary_BattleStart_1(task: Tsk): void {
  const rt = _rt();
  if (!rt) return;
  if ((task.data[11]++ % 2) === 0) {
    if (--task.data[15] < 0) return;
    rt.SetGpuReg?.(0x052, _bldAlpha(task.data[15], 16 - task.data[15]));
  }
  if (task.data[15] === 0) task.func = Task_HidePartyStatusSummary_BattleStart_2;
}

/** Common destruction of the sprites (bar + 6 balls) — 1:1 lines 1750-1768:
 *  the RESOURCES (tiles/palette per tag) are only freed when NO bar is active
 *  any more (field_9_x1C == 0). */
function _destroySummarySprites(task: Tsk, freeResources: boolean): void {
  const rt = _rt();
  if (!rt) return;
  const barId = task.data[1];
  clearSubspriteTable(barId);
  if (freeResources) {
    // 1:1 DestroySpriteAndFreeResources: tiles + palettes per tag.
    FreeSpriteTilesByTag(TAG_STATUS_SUMMARY_BAR_TILE);
    FreeSpriteTilesByTag(TAG_STATUS_SUMMARY_BALLS_TILE);
    FreeSpritePaletteByTag(TAG_STATUS_SUMMARY_BAR_PAL);
    FreeSpritePaletteByTag(TAG_STATUS_SUMMARY_BALLS_PAL);
  }
  DestroySprite(barId);
  for (let i = 0; i < PARTY_SIZE; i++) {
    const id = task.data[3 + i];
    if (id >= 0) DestroySprite(id);
  }
}

/** 1:1 `Task_HidePartyStatusSummary_BattleStart_2` (:1740). */
function Task_HidePartyStatusSummary_BattleStart_2(task: Tsk): void {
  const rt = _rt();
  if (!rt) return;
  const battler = task.data[0];
  if (--task.data[15] === -1) {
    decSummaryBarsActive();  // 1:1 animationData->field_9_x1C--
    _destroySummarySprites(task, getSummaryBarsActive() === 0);
  } else if (task.data[15] === -3) {
    setPartyStatusSummaryShown(battler, false);
    rt.SetGpuReg?.(0x050, 0);
    rt.SetGpuReg?.(0x052, 0);
    rt.DestroyTask(task.taskId);
  }
}

/** 1:1 `Task_HidePartyStatusSummary_DuringBattle` (:1779): fade 1 step/frame. */
function Task_HidePartyStatusSummary_DuringBattle(task: Tsk): void {
  const rt = _rt();
  if (!rt) return;
  const battler = task.data[0];
  if (--task.data[15] >= 0) {
    rt.SetGpuReg?.(0x052, _bldAlpha(task.data[15], 16 - task.data[15]));
  } else if (task.data[15] === -1) {
    _destroySummarySprites(task, true);
  } else if (task.data[15] === -3) {
    setPartyStatusSummaryShown(battler, false);
    rt.SetGpuReg?.(0x050, 0);
    rt.SetGpuReg?.(0x052, 0);
    rt.DestroyTask(task.taskId);
  }
}

/** 1:1 decomp `gTasks[gBattlerStatusSummaryTaskId[battler]].func = Task_HidePartyStatusSummary`
 *  (PlayerHandleHidePartyStatusSummary :3060 / Opponent :1971) — an inline statement in the
 *  decomp, exposed as a helper because gTasks lives on the runtime. */
export function SetTaskFuncToHidePartyStatusSummary(taskId: number): void {
  const task = _rt()?.gTasks[taskId] as unknown as Tsk | undefined;
  if (task) task.func = Task_HidePartyStatusSummary as unknown as Tsk['func'];
}

// ─── API handlers (controllers) ──────────────────────────────────────────────

/** Preloads the gfx (called by the handlers BEFORE CreatePartyStatusSummarySprites —
 *  platform async divergence, see the header). */
export { _ensurePartySummaryAssets as ensurePartySummaryAssets };

/** Devtools / A-B. */
(globalThis as Record<string, unknown>).__battlePartySummary = {
  CreatePartyStatusSummarySprites, Task_HidePartyStatusSummary,
  ensurePartySummaryAssets: _ensurePartySummaryAssets,
  getSummaryBarsActive, gBattlerStatusSummaryTaskId,
};
/**
 * battle-healthbox-l.ts — path-L layer of the battle healthbox, STRICT decomp model.
 *
 * 1:1 decomp `src/battle_interface.c`: `gHealthboxSpriteIds[battler]` (= u8 sprite id
 * of the LEFT healthbox) + `CreateBattlerHealthboxSprites` + `SpriteCB_HealthBar` /
 * `SpriteCB_HealthBoxOther` + `SetHealthboxSpriteVisible/Invisible` +
 * `InitBattlerHealthboxCoords` + `UpdateHealthboxAttribute` + `MoveBattleBarGraphically`.
 *
 * The sprites are linked by DATA FIELDS (1:1 decomp), not by a "handle" struct:
 *   - LEFT  : data[5] = healthbar sprite id (hMain_HealthBarSpriteId)
 *             data[6] = battler             (hMain_Battler)
 *             data[7] = right sprite id     (decomp = oam.affineParam ; the runtime has
 *                                            no affineParam-as-u8 → data[7])
 *   - RIGHT : data[5] = left sprite id      (hOther_HealthBoxSpriteId)
 *   - BAR   : data[5] = left sprite id      (hBar_HealthBoxSpriteId)
 *             data[6] = data6               (hBar_Data6 ; 0=player, 2=opponent single)
 *
 * Reuses the 1:1 RENDERING PRIMITIVES of battle-healthbox.ts (draw tiles bar/
 * digits/level/status/nick/exp) + the 1:1 bar logic of battle-hp-bar.ts
 * (MoveBattleBar/CalcNewBarValue). The `HealthboxHandle` is only used as a
 * TRANSIENT BUNDLE (rebuilt from the data fields on every call) to call
 * these primitives — it is NOT the persistent state (= gHealthboxSpriteIds is).
 *
 * Path V (battle-flow.ts, persistent handle + hook) stays UNTOUCHED = the
 * production path for the real encounters. Explicit debt: to remove once path V is gone.
 *
 * LATE-IMPORT module (path-L boot): it self-registers on
 * `globalThis.__battleHealthbox` (which the controllers already read via
 * `_gHealthboxSpriteId` / `_UpdateHealthboxAttribute`). No TDZ cycle (see the warning
 * at the top of battle-healthbox.ts) because nobody imports it statically early.
 */

// (getRuntime / gBattleTypeFlags / GET_BATTLER_SIDE / B_SIDE_PLAYER: already imported
//  by the earlier sections. SetBattleBarStruct / MoveBattleBar / battleBars /
//  HEALTH_BAR / EXP_BAR / setMoveBattleBarGraphicallyHook: LOCAL, bars section.)
import { syncSubspriteOam } from '../harness/runtime/decomp-globals';
// (createBattlerHealthboxSprites / setHealthboxVisible / updateHealthbox* /
//  drawBallCaughtIndicator / HealthboxHandle: LOCAL since phase C3 —
//  the primitives/assets section below, formerly battle-healthbox.ts.)
import {
  gPlayerParty, gEnemyParty, GetMonData,
  MON_DATA_HP, MON_DATA_MAX_HP, MON_DATA_LEVEL, MON_DATA_STATUS,
  MON_DATA_SPECIES, MON_DATA_NICKNAME,
} from './engine/battle/party-storage';
import { gBattlerPartyIndexes, gBattlersCount } from './engine/battle/state';
import { getExpForLevel } from './data/pokemon/experience_tables';
import { getSpeciesGrowthRate } from './data/pokemon/species_info';
import { GetGenderFromSpeciesAndPersonality } from '../include/pokemon';
import { GetBattlerPosition } from './engine/battle/util';
import { BATTLE_TYPE_TRAINER, BATTLE_TYPE_WALLY_TUTORIAL } from './engine/battle/constants';
import { GetSetPokedexFlag } from './pokedex';
import { FLAG_GET_CAUGHT } from '../include/pokedex';
import { SpeciesToNationalPokedexNum } from './engine/data/game-data';

/** Type of GetMonData's mon parameter (= Pokemon). Avoids importing the type
 *  Pokemon (potential cycle); the __battleHealthbox hook edge passes `unknown`. */
type Mon = Parameters<typeof GetMonData>[0];

// ─── HEALTHBOX_* element ids (1:1 decomp include/battle_interface.h:52-63) ──────
const HEALTHBOX_ALL = 0;
const HEALTHBOX_CURRENT_HP = 1;
const HEALTHBOX_MAX_HP = 2;
const HEALTHBOX_LEVEL = 3;
const HEALTHBOX_NICK = 4;
const HEALTHBOX_HEALTH_BAR = 5;
const HEALTHBOX_EXP_BAR = 6;
const HEALTHBOX_STATUS_ICON = 9;

// ─── 1:1 decomp `gHealthboxSpriteIds[MAX_BATTLERS]` (battle_main.c) ─────────────
/** LEFT healthbox sprite id per battler (= what CreateBattlerHealthboxSprites returns).
 *  -1 = not created yet. Read by the controllers via `__battleHealthbox.gHealthboxSpriteIds`. */
export const gHealthboxSpriteIds: number[] = [-1, -1, -1, -1];

/** 1:1 decomp `IsDoubleBattle()` (battle_util.c): gBattleTypeFlags & BATTLE_TYPE_DOUBLE.
 *  ALL the DOUBLE paths of this module are gated on it → single byte-identical. */
function IsDoubleBattle(): boolean {
  return (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0;
}

// ─── 1:1 decomp `gBattleSpritesDataPtr->battlerData[b].hpNumbersNoBars:1` ────────
/** Per-battler state: show the HP NUMBERS instead of the bars (START toggle in
 *  DOUBLE, 1:1 `SwapHpBarsWithHpText` battle_interface.c:1389). Stays 0 everywhere outside
 *  double (never toggled in single: the SwapHpBars gate skips both battlers) →
 *  the `!hpNumbersNoBars` guards are TRUE in single = single path UNCHANGED.
 *  Stored HERE ("battle_interface local", see step 2; precedent = battlerData harness
 *  engine/battle/battle-sprites-data.ts for behindSubstitute/invisible) because the 2
 *  READERS (UpdateHpTextInHealthboxInDoubles, UpdateStatusIconInHealthbox) live
 *  in this module; the WRITER _SwapHpBarsWithHpText (battle_controller_player.ts) reaches it
 *  through the __battleHealthbox hook (like gHealthboxSpriteIds). */
const _hpNumbersNoBars: number[] = [0, 0, 0, 0];
/** 1:1 read of `gBattleSpritesDataPtr->battlerData[b].hpNumbersNoBars`. */
export function isHpNumbersNoBars(battler: number): boolean { return (_hpNumbersNoBars[battler] | 0) !== 0; }
/** 1:1 `hpNumbersNoBars ^= 1` (SwapHpBarsWithHpText:1389). Returns the new value. */
export function toggleHpNumbersNoBars(battler: number): number { return (_hpNumbersNoBars[battler] ^= 1); }
/** Reset per battle (= fresh allocation of gBattleSpritesDataPtr). */
export function resetHpNumbersNoBars(): void { for (let i = 0; i < _hpNumbersNoBars.length; i++) _hpNumbersNoBars[i] = 0; }

/** Side of a battler (1:1 `GetBattlerSide`: position & BIT_SIDE). Single:
 *  even position (0/2) = player, odd (1/3) = opponent. */
function _sideOf(battler: number): 'player' | 'opponent' {
  return (GetBattlerPosition(battler) & 1) === 0 ? 'player' : 'opponent';
}

function _partyMon(battler: number): Mon {
  const party = _sideOf(battler) === 'player' ? gPlayerParty : gEnemyParty;
  return party[gBattlerPartyIndexes[battler]] as Mon;
}

/** Rebuilds a TRANSIENT HealthboxHandle from the data fields of the LEFT sprite
 *  (1:1 decomp: the rendering functions read gSprites[healthboxSpriteId].hMain_*).
 *  The handle is NOT persistent — it just bundles the 3 ids for the primitives. */
function _handleFromSpriteId(healthboxSpriteId: number): HealthboxHandle | null {
  const rt = getRuntime();
  if (!rt) return null;
  const left = rt.gSprites[healthboxSpriteId];
  if (!left || !left.data) return null;
  const battler = left.data[6] | 0;
  const side = _sideOf(battler);
  const barSpriteId = left.data[5] | 0;
  // 1:1 decomp: the rendering fns address via `gSprites[healthboxSpriteId].oam.tileNum
  // * TILE_SIZE_4BPP` (box) and `gSprites[healthBarSpriteId].oam.tileNum * TILE_SIZE_4BPP`
  // (bar). The runtime names the field `oam.tileId` (= decomp `oam.tileNum`). So we read
  // the base PER POSITION directly from the sprite's OAM (step 3). Fallback = constant
  // single side if the OAM is absent → guarantees the single path UNCHANGED even on a
  // failed read. Single proof: the left box is created with tileId = HEALTHBOX_{PLAYER,OPPONENT}_VRAM/32
  // → oam.tileId*32 == the constant; same for the bar = HPBAR_{PLAYER,OPP}_LEFT_VRAM.
  const leftOam = rt.gba.oam[left.oamIndex];
  const barSprite = rt.gSprites[barSpriteId];
  const barOam = barSprite ? rt.gba.oam[barSprite.oamIndex] : null;
  const baseVram = leftOam
    ? (leftOam.tileId | 0) * TILE_BYTES
    : (side === 'player' ? HEALTHBOX_PLAYER_VRAM : HEALTHBOX_OPPONENT_VRAM);
  const barBaseVram = barOam
    ? (barOam.tileId | 0) * TILE_BYTES
    : (side === 'player' ? HPBAR_PLAYER_LEFT_VRAM : HPBAR_OPP_LEFT_VRAM);
  return {
    leftSpriteId: healthboxSpriteId,
    rightSpriteId: left.data[7] | 0,
    healthbarSpriteId: barSpriteId,
    side,
    centerX: left.x,
    centerY: left.y,
    baseVram,
    barBaseVram,
  };
}

// ─── 1:1 decomp `SpriteCB_HealthBar` (battle_interface.c:979-1002) ──────────────
/** The HP bar follows the LEFT healthbox every frame (x = box.x + offset according to data6). */
function SpriteCB_HealthBar(sprite: { data: number[]; x: number; y: number; x2: number; y2: number }): void {
  const rt = getRuntime();
  if (!rt) return;
  const box = rt.gSprites[sprite.data[5] | 0];
  if (!box) return;
  const data6 = sprite.data[6] | 0;
  // 1:1 decomp: case 0/1 → +16 ; case 2 (opp) → +8.
  sprite.x = box.x + (data6 === 2 ? 8 : 16);
  sprite.y = box.y;
  sprite.x2 = box.x2;
  sprite.y2 = box.y2;
}

// ─── 1:1 decomp `SpriteCB_HealthBoxOther` (battle_interface.c:1004-1013) ─────────
/** The RIGHT healthbox sprite follows the LEFT (x = left.x + 64). */
function SpriteCB_HealthBoxOther(sprite: { data: number[]; x: number; y: number; x2: number; y2: number }): void {
  const rt = getRuntime();
  if (!rt) return;
  const main = rt.gSprites[sprite.data[5] | 0];
  if (!main) return;
  sprite.x = main.x + 64;
  sprite.y = main.y;
  sprite.x2 = main.x2;
  sprite.y2 = main.y2;
}

// ─── 1:1 decomp `CreateBattlerHealthboxSprites` (battle_interface.c:869-951) ─────
/** Creates a battler's healthbox, links the 3 sprites by data fields + callbacks,
 *  sets `gHealthboxSpriteIds[battler]`, returns the LEFT sprite id.
 *
 *  ASYNC: sprite creation (createBattlerHealthboxSprites) waits for the assets
 *  (ensureHealthboxAssets). The decomp is sync (assets preloaded); on the path-L side we
 *  wait. The caller (_BattleInitAllSprites, state machine) handles the wait. */
export async function CreateBattlerHealthboxSprites(battler: number): Promise<number> {
  const rt = getRuntime();
  if (!rt) return -1;
  const side = _sideOf(battler);
  const handle = await createBattlerHealthboxSprites(side, battler);
  if (!handle) return -1;

  // 1:1 decomp `hBar_Data6`: player single=0 (line 871), player DOUBLE=1 (line 915), opp=2
  // (single line 895 / double line 928). data6 drives SpriteCB_HealthBar.x: 0/1→+16, 2→+8.
  const data6 = side === 'player' ? (IsDoubleBattle() ? 1 : 0) : 2;
  const left = rt.gSprites[handle.leftSpriteId];
  const right = rt.gSprites[handle.rightSpriteId];
  const bar = rt.gSprites[handle.healthbarSpriteId];

  // 1:1 decomp lines 940-948: links by data fields (= replaces the persistent handle).
  if (left && left.data) {
    left.data[5] = handle.healthbarSpriteId;  // hMain_HealthBarSpriteId
    left.data[6] = battler;                   // hMain_Battler
    left.data[7] = handle.rightSpriteId;      // (decomp oam.affineParam → data[7])
    left.invisible = true;
  }
  if (right && right.data) {
    right.data[5] = handle.leftSpriteId;       // hOther_HealthBoxSpriteId
    right.callback = SpriteCB_HealthBoxOther as never;
    right.invisible = true;
  }
  if (bar && bar.data) {
    bar.data[5] = handle.leftSpriteId;         // hBar_HealthBoxSpriteId
    bar.data[6] = data6;                       // hBar_Data6
    bar.callback = SpriteCB_HealthBar as never;
    bar.invisible = true;
  }

  gHealthboxSpriteIds[battler] = handle.leftSpriteId;
  return handle.leftSpriteId;
}

// ─── 1:1 decomp `InitBattlerHealthboxCoords` (battle_interface.c:1072-1103) ──────
/** Sets the healthbox's home position. 1:1: single = player (158,88) / opp (44,30);
 *  DOUBLE = 4 distinct columns by position (PLAYER_LEFT 159,76 · PLAYER_RIGHT
 *  171,101 · OPPONENT_LEFT 44,19 · OPPONENT_RIGHT 32,44). Without the double branch, the
 *  flank battlers (2/3) stayed at the single coords → stacked on 0/1 = invisible. */
export function InitBattlerHealthboxCoords(battler: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const spriteId = gHealthboxSpriteIds[battler];
  if (spriteId < 0) return;
  const left = rt.gSprites[spriteId];
  if (!left) return;
  let x = 0, y = 0;
  if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE) === 0) {   // 1:1 !IsDoubleBattle()
    if (_sideOf(battler) !== 'player') { x = 44; y = 30; }
    else { x = 158; y = 88; }
  } else {
    // 1:1 decomp lines 1085-1099: switch (GetBattlerPosition(battler)).
    switch (GetBattlerPosition(battler)) {
      case 0: x = 159; y = 76; break;   // B_POSITION_PLAYER_LEFT
      case 2: x = 171; y = 101; break;  // B_POSITION_PLAYER_RIGHT
      case 1: x = 44; y = 19; break;    // B_POSITION_OPPONENT_LEFT
      case 3: x = 32; y = 44; break;    // B_POSITION_OPPONENT_RIGHT
    }
  }
  // 1:1 decomp line 1102: UpdateSpritePos(gHealthboxSpriteIds[battler], x, y). The port
  // sets the home position on the LEFT sprite; right/bar follow it via their SpriteCB.
  left.x = x;
  left.y = y;
}

// ─── 1:1 decomp `SetHealthboxSpriteVisible/Invisible` (lines 1024-1036) ─────────
export function SetHealthboxSpriteVisible(healthboxSpriteId: number): void {
  const handle = _handleFromSpriteId(healthboxSpriteId);
  if (handle) setHealthboxVisible(handle, true);
}
export function SetHealthboxSpriteInvisible(healthboxSpriteId: number): void {
  const handle = _handleFromSpriteId(healthboxSpriteId);
  if (handle) setHealthboxVisible(handle, false);
  // Hiding the healthbox RE-ARMS the slide-in: the NEXT appearance (send-out / switch-in)
  // must show it again AND REDRAW it (UpdateHealthboxAttribute ALL) for the incoming mon.
  // Without this reset, ShowHealthboxOnSendOut early-returns (gate set at the intro,
  // never reset) → on switch the healthbox keeps the NAME of the old mon (level/HP OK).
  // 1:1 decomp: SwitchIn_TryShinyAnimShowHealthbox redraws the healthbox of the new mon.
  const b = gHealthboxSpriteIds.indexOf(healthboxSpriteId);
  if (b >= 0) _healthboxSlideInStarted[b] = false;
}

// ─── 1:1 decomp `StartHealthboxSlideIn` + callbacks (pokeball.c:1241-1278) ──────
// The healthbox slides in from the side when the mon comes out (player: from the right;
// opponent: from the left). data fields (1:1): sSpeedX = data[0], sSpeedY = data[1]
// (slide); sDelayTimer = data[1] (PLAYER_RIGHT variant, double battle). The 3 sprites
// (box LEFT / bar / right) slide together: bar and right copy box.x2 via their callbacks
// SpriteCB_HealthBar / SpriteCB_HealthBoxOther.
const B_POSITION_PLAYER_RIGHT = 2;  // 1:1 include/battle.h

/** 1:1 decomp `SpriteCallbackDummy` (sprite.c): idle callback of the LEFT box. */
function SpriteCallbackDummy(_sprite: unknown): void { /* empty 1:1 */ }

/** 1:1 decomp `SpriteCB_HealthboxSlideIn(sprite)` (pokeball.c:1272-1278). */
function SpriteCB_HealthboxSlideIn(sprite: { data: number[]; x2: number; y2: number; callback?: unknown }): void {
  sprite.x2 -= sprite.data[0];  // sSpeedX
  sprite.y2 -= sprite.data[1];  // sSpeedY
  if (sprite.x2 === 0 && sprite.y2 === 0)
    sprite.callback = SpriteCallbackDummy as never;
}

/** 1:1 decomp `SpriteCB_HealthboxSlideInDelayed(sprite)` (pokeball.c:1262-1270).
 *  Waits 20 frames before starting the slide (= right partner, double battle). */
function SpriteCB_HealthboxSlideInDelayed(sprite: { data: number[]; callback?: unknown }): void {
  sprite.data[1]++;  // sDelayTimer
  if (sprite.data[1] === 20) {
    sprite.data[1] = 0;
    sprite.callback = SpriteCB_HealthboxSlideIn as never;
  }
}

/** 1:1 decomp `StartHealthboxSlideIn(battler)` (pokeball.c:1241-1260). The LEFT box
 *  starts offset by ±0x73 px and slides toward its home position (speed ±5/frame, ~23 frames). */
export function StartHealthboxSlideIn(battler: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const spriteId = gHealthboxSpriteIds[battler];
  if (spriteId < 0) return;
  const healthboxSprite = rt.gSprites[spriteId];
  if (!healthboxSprite || !healthboxSprite.data) return;

  healthboxSprite.data[0] = 5;     // sSpeedX
  healthboxSprite.data[1] = 0;     // sSpeedY
  healthboxSprite.x2 = 0x73;
  healthboxSprite.y2 = 0;
  healthboxSprite.callback = SpriteCB_HealthboxSlideIn as never;
  if (_sideOf(battler) !== 'player') {
    healthboxSprite.data[0] = -healthboxSprite.data[0];
    healthboxSprite.data[1] = -healthboxSprite.data[1];
    healthboxSprite.x2 = -healthboxSprite.x2;
    healthboxSprite.y2 = -healthboxSprite.y2;
  }
  // 1:1 decomp line 1257: kick the bar's callback (data[5] = bar id) → sync x2 on frame 1.
  const bar = rt.gSprites[(healthboxSprite.data[5] | 0)];
  if (bar && typeof bar.callback === 'function') (bar.callback as (s: unknown) => void)(bar);
  if (GetBattlerPosition(battler) === B_POSITION_PLAYER_RIGHT)
    healthboxSprite.callback = SpriteCB_HealthboxSlideInDelayed as never;
}

// ─── 1:1 decomp `MoveBattleBarGraphically` (battle_interface.c:2275-2330) ───────
/** Redraws the fill tiles of the bar (HP or EXP) at the interpolated currValue. Reads
 *  battleBars[battler] (currValue Q24.8) → 1:1 rendering primitive. Called DIRECTLY
 *  by MoveBattleBar via the hook (= the only indirection, cycle-safe; semantics
 *  identical to the decomp's direct call). */
function MoveBattleBarGraphically(battler: number, whichBar: number): void {
  const spriteId = gHealthboxSpriteIds[battler];
  if (spriteId < 0) return;
  const handle = _handleFromSpriteId(spriteId);
  if (!handle) return;
  const bar = battleBars[battler];
  if (whichBar === HEALTH_BAR) {
    // Q24.8 when maxValue < 48 (= B_HEALTHBAR_PIXELS), otherwise integer (see CalcNewBarValue).
    // Debt b (sub-pixel): we pass realHp (= truncated currValue); updateHealthboxHpBar
    // recomputes the array via the 1:1 function CalcBarFilledPixels. The full pixel-exact
    // (passing bar.currValue Q24.8) will be unified during the battle_interface consolidation.
    const realHp = bar.maxValue < 48 ? bar.currValue / 256 : bar.currValue;
    updateHealthboxHpBar(handle, realHp, bar.maxValue);
  } else {
    // EXP: Q24.8 when maxValue < 64 (= B_EXPBAR_PIXELS). Player only.
    const realExp = bar.maxValue < 64 ? bar.currValue / 256 : bar.currValue;
    const level = GetMonData(_partyMon(battler), MON_DATA_LEVEL) as number;
    updateHealthboxExpBar(handle, realExp, bar.maxValue, level);
  }
}

/** 1:1 decomp `TryAddPokeballIconToHealthbox` (battle_interface.c:1970-1991).
 *  CONDITION (wild battle + opposing mon already caught) → shows/clears the pokéball
 *  "owned" next to the opposing name (opp-only). VRAM rendering = `drawBallCaughtIndicator`
 *  (battle-healthbox.ts, where the asset lives) — condition/asset split accepted.
 *  noStatus = TRUE → shows; FALSE (a status takes the place) → clears. */
function TryAddPokeballIconToHealthbox(battler: number, noStatus: boolean): void {
  if (gBattleTypeFlags & BATTLE_TYPE_WALLY_TUTORIAL) return;   // 1:1 :1974
  if (gBattleTypeFlags & BATTLE_TYPE_TRAINER) return;          // 1:1 :1976
  if (GET_BATTLER_SIDE(battler) === B_SIDE_PLAYER) return;     // 1:1 :1980 (opp-only)
  const species = GetMonData(gEnemyParty[gBattlerPartyIndexes[battler]], MON_DATA_SPECIES) as number;  // 1:1 :1982
  if (!GetSetPokedexFlag(SpeciesToNationalPokedexNum(species), FLAG_GET_CAUGHT)) return;  // 1:1 :1982
  // 1:1 :1987-1990: noStatus → CpuCopy32(BALL_CAUGHT); otherwise → CpuFill32(0).
  drawBallCaughtIndicator(noStatus);
}

// ─── 1:1 decomp `UpdateHealthboxAttribute` (battle_interface.c:2163-2233) ───────
/** Dispatcher: draws the requested element (ALL = everything) on the healthbox. Reads
 *  the mon via GetMonData (1:1). Reuses the 1:1 rendering primitives. */
export function UpdateHealthboxAttribute(healthboxSpriteId: number, monRaw: unknown, elementId: number): void {
  const handle = _handleFromSpriteId(healthboxSpriteId);
  if (!handle) return;
  const mon = monRaw as Mon;
  const battler = (() => {
    const rt = getRuntime();
    const left = rt?.gSprites[healthboxSpriteId];
    return left?.data ? (left.data[6] | 0) : 0;
  })();
  const isPlayer = handle.side === 'player';

  if (isPlayer) {
    if (elementId === HEALTHBOX_LEVEL || elementId === HEALTHBOX_ALL)
      UpdateLvlInHealthbox(handle, GetMonData(mon, MON_DATA_LEVEL) as number);
    if (elementId === HEALTHBOX_CURRENT_HP || elementId === HEALTHBOX_MAX_HP || elementId === HEALTHBOX_ALL)
      updateHealthboxHpDigits(handle, GetMonData(mon, MON_DATA_HP) as number, GetMonData(mon, MON_DATA_MAX_HP) as number);
    if (elementId === HEALTHBOX_HEALTH_BAR || elementId === HEALTHBOX_ALL) {
      const maxHp = GetMonData(mon, MON_DATA_MAX_HP) as number;
      const currHp = GetMonData(mon, MON_DATA_HP) as number;
      SetBattleBarStruct(battler, healthboxSpriteId, maxHp, currHp, 0);
      MoveBattleBar(battler, healthboxSpriteId, HEALTH_BAR, 0);  // → MoveBattleBarGraphically (hook)
    }
    if (!IsDoubleBattle() && (elementId === HEALTHBOX_EXP_BAR || elementId === HEALTHBOX_ALL)) {
      // 1:1 decomp line 2190: `!isDoubles && (EXP_BAR || ALL)` — the EXP bar exists ONLY
      // on the large player single box (the small double box has no exp area → writing
      // at offsets 0x24/0xB80 would overflow the 0x800 region). Single: UNCHANGED.
      // 1:1 decomp lines 2197-2205: currExpBarValue = exp - currLevelExp ;
      // maxExpBarValue = nextLevelExp - currLevelExp (via gExperienceTables).
      const species = GetMonData(mon, MON_DATA_SPECIES) as number;
      const level = GetMonData(mon, MON_DATA_LEVEL) as number;
      const exp = GetMonData(mon, 25 /* MON_DATA_EXP */) as number;
      const gr = getSpeciesGrowthRate(species);
      const currLevelExp = getExpForLevel(gr, level);
      const currExpBarValue = exp - currLevelExp;
      const maxExpBarValue = getExpForLevel(gr, level + 1) - currLevelExp;
      SetBattleBarStruct(battler, healthboxSpriteId, maxExpBarValue, currExpBarValue, 0);
      MoveBattleBar(battler, healthboxSpriteId, EXP_BAR, 0);
    }
    if (elementId === HEALTHBOX_NICK || elementId === HEALTHBOX_ALL)
      UpdateNickInHealthbox(handle, _nick(mon), _gender(mon));
    if (elementId === HEALTHBOX_STATUS_ICON || elementId === HEALTHBOX_ALL)
      UpdateStatusIconInHealthbox(handle, _statusString(mon));
  } else {
    if (elementId === HEALTHBOX_LEVEL || elementId === HEALTHBOX_ALL)
      UpdateLvlInHealthbox(handle, GetMonData(mon, MON_DATA_LEVEL) as number);
    if (elementId === HEALTHBOX_HEALTH_BAR || elementId === HEALTHBOX_ALL) {
      const maxHp = GetMonData(mon, MON_DATA_MAX_HP) as number;
      const currHp = GetMonData(mon, MON_DATA_HP) as number;
      SetBattleBarStruct(battler, healthboxSpriteId, maxHp, currHp, 0);
      MoveBattleBar(battler, healthboxSpriteId, HEALTH_BAR, 0);
    }
    if (elementId === HEALTHBOX_NICK || elementId === HEALTHBOX_ALL)
      UpdateNickInHealthbox(handle, _nick(mon), _gender(mon));
    if (elementId === HEALTHBOX_STATUS_ICON || elementId === HEALTHBOX_ALL) {
      const st = _statusString(mon);
      UpdateStatusIconInHealthbox(handle, st);
      // 1:1 decomp: UpdateStatusIconInHealthbox calls TryAddPokeballIconToHealthbox
      // (pokéball "owned" next to the opposing name, wild battle). noStatus = no status.
      TryAddPokeballIconToHealthbox(battler, !st);
    }
  }
}

function _nick(mon: Mon): string {
  return (GetMonData(mon, MON_DATA_NICKNAME) as string) ?? '';
}

function _gender(mon: Mon): number {
  const species = GetMonData(mon, MON_DATA_SPECIES) as number;
  const personality = (mon as { personality?: number }).personality ?? 0;
  return GetGenderFromSpeciesAndPersonality(species, personality);
}

/** Converts status1 (bitmask) → the string expected by UpdateStatusIconInHealthbox
 *  ('PSN'/'PAR'/'SLP'/'FRZ'/'BRN'/null). 1:1 decomp priority. */
function _statusString(mon: Mon): string | null {
  const s = (GetMonData(mon, MON_DATA_STATUS) as number) | 0;
  if (s & 0x07) return 'SLP';          // STATUS1_SLEEP (counter bits 0-2)
  if (s & 0x08) return 'PSN';          // STATUS1_POISON
  if (s & 0x10) return 'BRN';          // STATUS1_BURN
  if (s & 0x20) return 'FRZ';          // STATUS1_FREEZE
  if (s & 0x40) return 'PAR';          // STATUS1_PARALYSIS
  if (s & 0x80) return 'PSN';          // STATUS1_TOXIC_POISON (PSN icon)
  return null;
}

/** Path-L helper: creates a battler's healthbox, draws EVERYTHING (HEALTHBOX_ALL),
 *  then makes it INVISIBLE. 1:1 decomp `BattleInitAllSprites` case 5
 *  (battle_gfx_sfx_util.c:886-892): UpdateHealthboxAttribute(ALL) +
 *  SetHealthboxSpriteInvisible. The healthbox is then SHOWN + slid in at the mon's
 *  SEND-OUT via ShowHealthboxOnSendOut (P1b — called by the controller handlers). */
export async function initBattlerHealthbox(battler: number): Promise<void> {
  const spriteId = await CreateBattlerHealthboxSprites(battler);
  if (spriteId < 0) return;
  InitBattlerHealthboxCoords(battler);
  UpdateHealthboxAttribute(spriteId, _partyMon(battler), HEALTHBOX_ALL);
  SetHealthboxSpriteInvisible(spriteId);  // 1:1 case 5: created hidden, shown at send-out
}

/** 1:1 decomp: shows a battler's healthbox at the mon's SEND-OUT (send-out).
 *  Reproduces `Intro_TryShinyAnimShowHealthbox` (battle_controller_opponent.c:320-322 /
 *  battle_controller_player.c:1006-1008): UpdateHealthboxAttribute(ALL) +
 *  StartHealthboxSlideIn + SetHealthboxSpriteVisible. Called by the send-out
 *  controller handlers (Player/Opponent HandleIntroTrainerBallThrow). Gate
 *  `_healthboxSlideInStarted` = 1:1 flag `healthboxSlideInStarted`. The decomp's
 *  multi-frame wait (ball/shiny/cry anim) is collapsed here = Debt R3 (simplified intro). */
const _healthboxSlideInStarted: boolean[] = [false, false, false, false];
export function ShowHealthboxOnSendOut(battler: number): void {
  const spriteId = gHealthboxSpriteIds[battler];
  if (spriteId < 0) return;
  if (_healthboxSlideInStarted[battler]) return;
  _healthboxSlideInStarted[battler] = true;
  UpdateHealthboxAttribute(spriteId, _partyMon(battler), HEALTHBOX_ALL);
  StartHealthboxSlideIn(battler);
  SetHealthboxSpriteVisible(spriteId);
}

// State of the init state machine (= 1:1 decomp BattleInitAllSprites spread over frames).
// 0 = not started, 1 = async creation in progress, 2 = done.
let _hbInitState = 0;

/** State machine called by `_BattleInitAllSprites` (case 18): kicks off the ASYNC
 *  creation of the healthboxes of the 2 battlers once, returns false while not finished,
 *  true afterwards. 1:1 in the spirit of the decomp (BattleInitAllSprites spreads the creation over frames). */
export function initAllHealthboxes(): boolean {
  if (_hbInitState === 0) {
    _hbInitState = 1;
    // 1:1 decomp: the HP bar is a sprite with SUB-SPRITES (SetSubspriteTables); its
    // child OAMs must be re-synchronised (oam = sprite.x + sprite.x2 + sub.x) EVERY
    // frame, otherwise they stay at their CREATION position → misaligned bar + fill
    // that does not slide in with the slide-in. The decomp does it in BuildOamBuffer
    // (AddSubspritesToOamBuffer); our runtime exposes it via the globalThis hook.
    // _syncSubspriteOam (called every frame in decomp-runtime:2360 after syncSpritesToOam).
    // We register it for the battle (= 1:1 the naming-screen-impl.ts:756 pattern).
    (globalThis as Record<string, unknown>)._syncSubspriteOam = syncSubspriteOam;
    // 1:1 decomp BattleInitAllSprites: creates the healthbox of ALL the battlers (gBattlersCount
    // = 2 single, 4 double). Single UNCHANGED (loop 0,1). Double → 4 small boxes.
    const _hbInits: Promise<void>[] = [];
    for (let b = 0; b < gBattlersCount; b++) _hbInits.push(initBattlerHealthbox(b));
    void Promise.all(_hbInits)
      .then(async () => {
        // 1:1 decomp BattleInitAllSprites case 6 (battle_gfx_sfx_util.c:899-903):
        // healthboxes (case 5) THEN LoadAndCreateEnemyShadowSprites. The callback
        // (species elevation) is set here as at the reshow case 19 (1:1 same cascade).
        const gfx = await import('./battle_gfx_sfx_util');
        await gfx.ensureEnemyShadowAssets();
        gfx.LoadAndCreateEnemyShadowSprites();
        // (SetBattlerShadowSpriteCallback: NOT here — 1:1, set by the opponent
        //  controller AFTER the send-out (Intro_WaitForShinyAnimAndHealthbox) and by the
        //  reshow case 19. Calling it at boot forced the shadow onto SetInvisible: the
        //  SpriteCB ticked before the opposing mon was created.)
        _hbInitState = 2;
      })
      .catch((e) => { console.error('[healthbox-l] initAllHealthboxes THREW:', e); _hbInitState = 2; });
    return false;
  }
  return _hbInitState === 2;
}

/** Reset per battle (1:1: sprites destroyed by ResetSpriteData at CB2_InitBattle).
 *  Call at battle-start (BattleStartClearSetData) to re-create cleanly. */
export function resetHealthboxL(): void {
  for (let i = 0; i < gHealthboxSpriteIds.length; i++) gHealthboxSpriteIds[i] = -1;
  for (let i = 0; i < _healthboxSlideInStarted.length; i++) _healthboxSlideInStarted[i] = false;
  _hbInitState = 0;
  resetHpNumbersNoBars();        // step 2: hpNumbersNoBars = 0 per battle (1:1 fresh alloc).
  resetDoublesHealthboxAssets(); // re-alloc/re-blit of the double regions at the next double battle.
  // Resets the BattleInitAllSprites machine of the gfx_sfx mirror (refs gBattleCommunication
  // 1:1) — global hook (static import = cycle, gfx_sfx already imports this module).
  (globalThis as { __battleGfxSfxUtil?: { resetBattleInitAllSpritesState?: () => void } })
    .__battleGfxSfxUtil?.resetBattleInitAllSpritesState?.();
}

// ─── 1:1 decomp `UpdateHpTextInHealthbox` (battle_interface.c:1139-1213) ─────────
const HP_CURRENT = 0, HP_MAX = 1;  // 1:1 battle_interface.h
/** Updates the healthbox's HP digits. Full 1:1 routing (bi.c:1139-1213):
 *   - single player (side==PLAYER && !IsDoubleBattle, line 1146) → big digits in the
 *     large box (updateHealthboxHpDigits);
 *   - double (player OR opponent) OR opponent single (line 1179-1182:
 *     `IsDoubleBattle() || side==OPPONENT`) → UpdateHpTextInHealthboxInDoubles (small
 *     boxes; no-op in single opponent because hpNumbersNoBars=0).
 *  The decomp's 3rd branch (lines 1184-1212, barFontGfx via side(data[6])==PLAYER outside double)
 *  is UNREACHABLE (GetBattlerSide ∈ {PLAYER,OPPONENT}).
 *  hpId = HP_CURRENT/HP_MAX. Used by CompleteOnHealthbarDone to animate the digits
 *  ALONG WITH the bar during the drain (value = current value of MoveBattleBar); the other
 *  value (max/current) comes from the mon. BEFORE: the `side==PLAYER` guard without `!IsDoubleBattle`
 *  → in double the player HP NEVER routed to the doubles function (small boxes not
 *  updated on level-up/drain). battler = gSprites[id].hMain_Battler (= data[6], 1:1). */
export function UpdateHpTextInHealthbox(healthboxSpriteId: number, value: number, hpId: number): void {
  const rt = getRuntime();
  const left = rt?.gSprites[healthboxSpriteId];
  const battler = left?.data ? (left.data[6] | 0) : 0;   // 1:1 gSprites[id].hMain_Battler

  if (GET_BATTLER_SIDE(battler) === B_SIDE_PLAYER && !IsDoubleBattle()) {
    const handle = _handleFromSpriteId(healthboxSpriteId);
    if (!handle) return;
    const mon = _partyMon(battler);
    const currHp = hpId === HP_CURRENT ? value : (GetMonData(mon, MON_DATA_HP) as number);
    const maxHp = hpId === HP_MAX ? value : (GetMonData(mon, MON_DATA_MAX_HP) as number);
    updateHealthboxHpDigits(handle, currHp, maxHp);
    return;
  }

  // 1:1 line 1179-1182: double (on both sides) OR opponent single → small boxes.
  if (IsDoubleBattle() || GET_BATTLER_SIDE(battler) !== B_SIDE_PLAYER) {
    UpdateHpTextInHealthboxInDoubles(healthboxSpriteId, value, hpId);
  }
}

// ─── spriteId primitives for SwapHpBarsWithHpText (battle_controller_player.ts) ──

/** 1:1: `gSprites[healthboxSpriteId].callback == SpriteCallbackDummy` (box AT REST,
 *  = not sliding in). The SwapHpBarsWithHpText gate (line 1383) requires this state. */
function isHealthboxAtRest(healthboxSpriteId: number): boolean {
  const rt = getRuntime();
  const sp = rt?.gSprites[healthboxSpriteId];
  if (!sp) return false;
  return sp.callback === (SpriteCallbackDummy as never) || sp.callback == null;
}

/** 1:1: `CpuFill32(0, OBJ_VRAM0 + healthBar.oam.tileNum*32, 0x100)` — clears the 8 tiles
 *  of the HP bar (bars → text). barBaseVram = bar region per position (step 3). */
function clearHealthbarTiles(healthboxSpriteId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const handle = _handleFromSpriteId(healthboxSpriteId);
  if (!handle) return;
  rt.gba.objVram.fill(0, handle.barBaseVram, handle.barBaseVram + 0x100);
}

/** 1:1: `CpuCopy32(GetHealthboxElementGfxPtr(HEALTHBOX_GFX_FRAME_END_BAR), OBJ_VRAM0 + 0x680
 *  + box.oam.tileNum*32, 32)` (text → bars, line 1410). Asset = healthbox_doubles_frameend_bar.png. */
function copyFrameEndBarToHealthbox(healthboxSpriteId: number): void {
  const rt = getRuntime();
  if (!rt || !_frameEndBarDblTile) return;
  const handle = _handleFromSpriteId(healthboxSpriteId);
  if (!handle) return;
  rt.gba.objVram.set(_frameEndBarDblTile, handle.baseVram + 0x680);
}

/** spriteId wrapper of `UpdateStatusIconInHealthbox` (+ pokéball owned on the opp side, 1:1 the
 *  UpdateHealthboxAttribute STATUS_ICON cascade). Used by SwapHpBarsWithHpText (text→bars). */
function UpdateStatusIconInHealthboxById(healthboxSpriteId: number): void {
  const handle = _handleFromSpriteId(healthboxSpriteId);
  if (!handle) return;
  const rt = getRuntime();
  const left = rt?.gSprites[healthboxSpriteId];
  const battler = left?.data ? (left.data[6] | 0) : 0;
  const mon = _partyMon(battler);
  const st = _statusString(mon);
  UpdateStatusIconInHealthbox(handle, st);
  if (handle.side !== 'player') TryAddPokeballIconToHealthbox(battler, !st);
}

// ─── Global registration (read by the controllers via __battleHealthbox) ───────
(globalThis as Record<string, unknown>).__battleHealthbox = {
  gHealthboxSpriteIds,
  CreateBattlerHealthboxSprites,
  InitBattlerHealthboxCoords,
  SetHealthboxSpriteVisible,
  SetHealthboxSpriteInvisible,
  updateHealthboxAttribute: UpdateHealthboxAttribute,  // hook name expected by battle-controller-player._UpdateHealthboxAttribute
  UpdateHealthboxAttribute,
  initBattlerHealthbox,
  initAllHealthboxes,
  resetHealthboxL,
  UpdateHpTextInHealthbox,
  StartHealthboxSlideIn,
  ShowHealthboxOnSendOut,
  // ── SwapHpBarsWithHpText surface (step 5) + hpNumbersNoBars states (step 2) ──
  isHpNumbersNoBars,
  toggleHpNumbersNoBars,
  UpdateHpTextInHealthboxInDoubles,
  UpdateStatusIconInHealthboxById,
  isHealthboxAtRest,
  clearHealthbarTiles,
  copyFrameEndBarToHealthbox,
  HEALTHBOX_HEALTH_BAR,   // 1:1 constant (= 5) for UpdateHealthboxAttribute(HEALTH_BAR).
};

// 1:1 decomp: MoveBattleBar calls MoveBattleBarGraphically. In TS, MoveBattleBar
// (battle-hp-bar.ts) is in another module → we wire it via the hook (cycle-safe).
// For path L it is OUR MoveBattleBarGraphically (gHealthboxSpriteIds model).
setMoveBattleBarGraphicallyHook(MoveBattleBarGraphically);
/**
 * battle-healthbox.ts — 1:1 port of the decomp `src/battle_interface.c`
 * `CreateBattlerHealthboxSprites` (lines 869-951) + graphic assets.
 *
 * The HP boxes in GBA Emerald are **NOT** BG windows via AddWindow.
 * They are **OAM sprites** created by `CreateBattlerHealthboxSprites`,
 * made of 3 sprites per battler:
 *   - `healthboxLeftSprite` (= "healthboxMain"): main sprite that holds
 *     the nickname, level, gender symbol, and (player side) the "HP" label
 *   - `healthboxRightSprite` (= "healthboxOther"): sprite attached on the right that
 *     holds the HP bar widget (8x widgets of 8 pixels), the numeric
 *     current/max HP label, and the status condition icon
 *   - `healthbarSprite` (= "healthBar"): separate sprite for the green/
 *     yellow/red dynamic bar (= 0..48 pixels horizontally)
 *
 * Pre-extracted tile data assets:
 *   - `/decomp/em/battle_interface/healthbox_singles_player.png`   (64×128)
 *   - `/decomp/em/battle_interface/healthbox_singles_opponent.png` (128×32)
 *   - `/decomp/em/battle_interface/hpbar.png`                      (96×8)
 *   - `/decomp/em/battle_interface/ball_status_bar.png`            (palette HEALTHBOX)
 *   - `/decomp/em/battle_interface/ball_display.png`               (palette HEALTHBAR)
 *
 * Sources of truth:
 *   - `refs/pokeemeraude/src/battle_interface.c:869-951`
 *     `CreateBattlerHealthboxSprites`
 *   - `refs/pokeemeraude/src/battle_interface.c:1072-1103`
 *     `InitBattlerHealthboxCoords` → positions player (158, 88) / opp (44, 30)
 *   - `refs/pokeemeraude/src/battle_gfx_sfx_util.c:45-84`
 *     `sSpriteSheet_SinglesPlayerHealthbox` + sSpriteSheets_HealthBar + palettes
 *   - `refs/pokeemeraude/src/graphics.c:628-629`
 *     `gHealthboxSinglesPlayerGfx` `-mwidth 8 -mheight 8`
 *     `gHealthboxSinglesOpponentGfx` `-mwidth 8 -mheight 4`
 *
 * D1 scope (= this session): just the sprites + tile data + visibility.
 * D2 (dynamic HP bar), D3 (Lv/HP digits), D4 (status icons), D5 (exp bar),
 * D6 (gender symbols) are the following sub-modules.
 */

// (getRuntime / SetSubspriteTables / clearSubspriteTable / FreeSpriteTilesByTag /
//  NamingSubsprite / loadIndexedPngStrict / extractPngPlte / LoadSpritePalette :
//  already imported by the earlier sections of the mirror.)
import { loadIndexedPng, loadIndexedPngRawIndices } from '../harness/gba/png-loader';
import { MarkObjTilesAllocated, AllocSpriteTiles, AllocSpriteTileRange, GetSpriteTileStartByTag } from './sprite';
// Healthbox text→OBJ pipeline (1:1 decomp AddTextPrinterAndCreateWindowOnHealthbox).
// Low-level UI modules (a single import direction: battle_interface → ui/*).
import { AddWindow, RemoveWindow, FillWindowPixelBuffer, GetWindowPixelBuffer } from './window';
import { FONT_SMALL, TEXT_SKIP_DRAW, FONT_BOLD, RenderTextHandleBold, encodeStringForFont, getOwCharmap } from './text';
import { AddTextPrinterParameterized4 } from './menu';

/** RGB888 → RGB555 (= GBA palette format). Inlined to AVOID importing
 *  `./gba/types`, which introduces a module cycle (battle-healthbox is imported
 *  early via battle-flow → TDZ `BG_SCREEN_SIZE before initialization` on HMR). */
function _rgba8ToRgb15(r: number, g: number, b: number): number {
  return ((r >> 3) & 0x1F) | (((g >> 3) & 0x1F) << 5) | (((b >> 3) & 0x1F) << 10);
}

/** 1:1 decomp macro `RGB(r,g,b)`: components 0..31 → u16 RGB555 (= GBA palette).
 *  Used for `sStatusIconColors` (battle_interface.c:751-757). */
function _rgb555(r: number, g: number, b: number): number {
  return (r & 0x1F) | ((g & 0x1F) << 5) | ((b & 0x1F) << 10);
}

/** Loads a multi-sub-palette indexed PNG as 4bpp tile data with LOCAL indices
 *  (= `pltteIdx % 16`). Same pattern as `_loadBattleTerrainTiles` (battle-bg.ts).
 *
 *  Needed for `status.png`: 5 status icons (PSN/PRZ/SLP/FRZ/BRN) share
 *  the SAME tile data but each status uses a different sub-palette. The indexed PNG
 *  has an 80-color PLTE (= 5 sub-palettes of 16) and the pixels use
 *  global indices (2,3,12 / 28 / 44 / 60 / 76 = same local 12 in sub-pal 0..4).
 *
 *  1:1 decomp: `status.4bpp` contains LOCAL indices 0..15; the colour is
 *  applied at runtime via the OBJ palette of the healthbox sprite (= paletteBank).
 *  `loadIndexedPngStrict` only takes the first 16 PLTE colors → the pixels
 *  sub-pal 1..4 (439 px) unmapped → transparent (warning + invisible icons). */
async function _loadMultiSubPalTiles(url: string): Promise<Uint8Array> {
  // Reads the RAW PNG indices (= parse IDAT, NOT the canvas). The canvas path
  // (drawImage → getImageData → reverse-lookup RGB→PLTE) failed on status.png:
  // the colours of the 5 sub-palettes (PSN/PRZ/SLP/FRZ/BRN) collide in RGB
  // or the canvas resamples → wrong indices (spread) → status icon rendered with
  // arbitrary healthbox colours ("BRN blue", user 2026-05-30). The raw path
  // keeps the real index: status.png uses raw {2,3,12+16*row} → %16 = {2,3,12}
  // (1:1 `status.4bpp` decomp: index 12 = status colour filled by FillPalette).
  const { widthPx, heightPx, indices } = await loadIndexedPngRawIndices(url);
  const widthTiles = widthPx / 8;
  const heightTiles = heightPx / 8;

  const charData = new Uint8Array(widthTiles * heightTiles * 32);
  for (let ty = 0; ty < heightTiles; ty++) {
    for (let tx = 0; tx < widthTiles; tx++) {
      const tileBaseOffset = (ty * widthTiles + tx) * 32;
      for (let row = 0; row < 8; row++) {
        for (let pairCol = 0; pairCol < 4; pairCol++) {
          // %16 = LOCAL index in the sub-palette (= 1:1 decomp .4bpp).
          const px1 = indices[(ty * 8 + row) * widthPx + (tx * 8 + pairCol * 2)] % 16;
          const px2 = indices[(ty * 8 + row) * widthPx + (tx * 8 + pairCol * 2 + 1)] % 16;
          charData[tileBaseOffset + row * 4 + pairCol] = (px1 & 0xF) | ((px2 & 0xF) << 4);
        }
      }
    }
  }
  return charData;
}

// ─── Asset paths ────────────────────────────────────────────────────────────

const HEALTHBOX_PLAYER_PNG   = '/decomp/em/battle_interface/healthbox_singles_player.png';
const HEALTHBOX_OPPONENT_PNG = '/decomp/em/battle_interface/healthbox_singles_opponent.png';
const HPBAR_PNG              = '/decomp/em/battle_interface/hpbar.png';
const HPBAR_ANIM_PNG         = '/decomp/em/battle_interface/hpbar_anim.png';   // YELLOW + RED tile sets
const NUMBERS1_PNG           = '/decomp/em/battle_interface/numbers1.png';     // 11 tiles : [blank, 0..9]
const NUMBERS2_PNG           = '/decomp/em/battle_interface/numbers2.png';     // 12 tiles : [0..9, blank, slash/Lv]
const STATUS_PNG             = '/decomp/em/battle_interface/status.png';       // 15 tiles : PSN/PRZ/SLP/FRZ/BRN (3 tiles each)
const MISC_PNG               = '/decomp/em/battle_interface/misc.png';         // 11 tiles : GFX_36..46 ; tile 3 = GFX_39 "blank health window" (= groove cream)
const EXPBAR_PNG             = '/decomp/em/battle_interface/expbar.png';       // 9 tiles : exp bar levels 0..8 pixels filled
// (BALL_STATUS_BAR_PNG / BALL_DISPLAY_PNG: already declared in the party-summary section.)
const BALL_CAUGHT_INDICATOR_PNG = '/decomp/em/battle_interface/ball_caught_indicator.png';  // 1 tile = HEALTHBOX_GFX_STATUS_BALL_CAUGHT (idx 111)
const MISC_FRAMEEND_PNG      = '/decomp/em/battle_interface/misc_frameend.png';  // 1 tile = HEALTHBOX_GFX_65 "hp bar frame end"

// ─── VRAM byte offsets (= OBJ VRAM, allocations for healthbox tile data) ───
//
// #VRAM 1:1 (step 2c): ALLOCATED via the OBJ tile allocator (AllocSpriteTiles),
// exactly as the decomp does (LoadCompressedSpriteSheet → AllocTilesForSpriteSheet
// → AllocSpriteTiles). No more HARD-CODED offsets 0x0000-0x2200 (which forced a
// setReservedSpriteTileCount(272) on the battle-flow side and risked overlap
// if the battle reused the VRAM). These `let`s are (re)computed at EVERY battle
// in ensureHealthboxAssets (= byte offset of the 1st allocated tile). ALL the
// reader sites (tileId = VRAM/32, offsets VRAM+0xNN) work UNCHANGED because they read
// these variables at runtime (after the allocation).
//
// Sizes 1:1 decomp (battle_gfx_sfx_util.c:45-78, the `size` field of the sprite sheets):
//   - sSpriteSheet_SinglesPlayerHealthbox   = 0x1000 → 128 tiles
//   - sSpriteSheet_SinglesOpponentHealthbox = 0x1000 → 128 tiles (64 used, 1:1 reserves 128)
//   - sSpriteSheets_HealthBar[player]        = 0x100  → 8 tiles
//   - sSpriteSheets_HealthBar[opponent]      = 0x120  → 9 tiles (the 9th = frame-end, deferred)
const HEALTHBOX_PLAYER_TILE_COUNT   = 0x1000 / 32;  // 128
const HEALTHBOX_OPPONENT_TILE_COUNT = 0x1000 / 32;  // 128
const HPBAR_PLAYER_TILE_COUNT       = 0x100 / 32;   // 8
const HPBAR_OPP_TILE_COUNT          = 0x120 / 32;   // 9
// Allocator tags (= 1:1 decomp TAG_HEALTHBOX_*1_TILE / TAG_HEALTHBAR_*1_TILE).
const TAG_HB_PLAYER    = 'BATTLE_HB_PLAYER';
const TAG_HB_OPP       = 'BATTLE_HB_OPP';
const TAG_HPBAR_PLAYER = 'BATTLE_HPBAR_PLAYER';
const TAG_HPBAR_OPP    = 'BATTLE_HPBAR_OPP';
let HEALTHBOX_PLAYER_VRAM   = 0x0000;  // = AllocSpriteTiles(128) * 32  (recomputed per battle)
let HEALTHBOX_OPPONENT_VRAM = 0x1000;  // = AllocSpriteTiles(128) * 32
// 1:1 decomp: sSpriteSheets_HealthBar[player] allocates 0x100 = 8 tiles. The HP bar
// is ONE sprite with sub-sprites (tileOffset 0 & 4) → LEFT = base. *_RIGHT_VRAM (=
// LEFT+0x80, +4 tiles) kept for doc/safety (no longer read: the subsprite table
// indexes via tileOffset). The HP bar update copies 6 fill tiles to tileNum+2..+7 (1:1).
let HPBAR_PLAYER_LEFT_VRAM   = 0x2000;  // = AllocSpriteTiles(8) * 32
let HPBAR_PLAYER_RIGHT_VRAM  = 0x2080;  // = LEFT + 0x80
let HPBAR_OPP_LEFT_VRAM      = 0x2100;  // = AllocSpriteTiles(9) * 32
let HPBAR_OPP_RIGHT_VRAM     = 0x2180;  // = LEFT + 0x80

// ─── VRAM DOUBLE (step 3/4): 4 box regions of 0x800 (= 64 tiles) 1:1 decomp ────
// `sSpriteSheets_Doubles{Player,Opponent}Healthbox[2]` (battle_gfx_sfx_util.c:55-64,
// 0x800 each, tags PLAYER1/PLAYER2/OPPONENT1/OPPONENT2) + 4 bars (one per
// battler, like the 4 `sSpriteSheets_HealthBar[gBattlerPositions[i]]`). Position →
// region: PLAYER_LEFT(0)→PLAYER1, PLAYER_RIGHT(2)→PLAYER2, OPPONENT_LEFT(1)→OPP1,
// OPPONENT_RIGHT(3)→OPP2. Allocated by `ensureDoublesHealthboxAssets` (gated
// IsDoubleBattle) — 0 outside double (never read in single). The double box = 64×32
// (SMALL box, NOT the 64×64 single square) → 0x800 (2 sprites 64×32 = 32+32 tiles).
let HEALTHBOX_DBL_PLAYER1_VRAM = 0;   // battler position 0 (B_POSITION_PLAYER_LEFT)
let HEALTHBOX_DBL_PLAYER2_VRAM = 0;   // battler position 2 (B_POSITION_PLAYER_RIGHT)
let HEALTHBOX_DBL_OPP1_VRAM    = 0;   // battler position 1 (B_POSITION_OPPONENT_LEFT)
let HEALTHBOX_DBL_OPP2_VRAM    = 0;   // battler position 3 (B_POSITION_OPPONENT_RIGHT)
// 4 double bars (indexed by battler 0..3). Bar = 8 tiles (player) / 9 (opp).
const HPBAR_DBL_VRAM: number[] = [0, 0, 0, 0];
// Double allocator tags (1:1 decomp, distinct tags).
const TAG_HB_DBL_PLAYER1 = 'BATTLE_HB_DBL_P1';
const TAG_HB_DBL_PLAYER2 = 'BATTLE_HB_DBL_P2';
const TAG_HB_DBL_OPP1    = 'BATTLE_HB_DBL_O1';
const TAG_HB_DBL_OPP2    = 'BATTLE_HB_DBL_O2';
const TAG_HPBAR_DBL = ['BATTLE_HPBAR_DBL0', 'BATTLE_HPBAR_DBL1', 'BATTLE_HPBAR_DBL2', 'BATTLE_HPBAR_DBL3'];
const HEALTHBOX_DBL_TILE_COUNT = 0x800 / 32;  // 64 tiles
// Double PNGs (128×32 = 16×4 = 64 tiles = 0x800), 1:1 gHealthboxDoubles{Player,Opponent}Gfx.
const HEALTHBOX_DBL_PLAYER_PNG   = '/decomp/em/battle_interface/healthbox_doubles_player.png';
const HEALTHBOX_DBL_OPPONENT_PNG = '/decomp/em/battle_interface/healthbox_doubles_opponent.png';
// HEALTHBOX_GFX_FRAME_END / FRAME_END_BAR doubles (8×8 = 1 tile), consumed by
// UpdateHpTextInHealthboxInDoubles (FRAME_END) and _SwapHpBarsWithHpText (FRAME_END_BAR).
const HEALTHBOX_DBL_FRAMEEND_PNG     = '/decomp/em/battle_interface/healthbox_doubles_frameend.png';
const HEALTHBOX_DBL_FRAMEEND_BAR_PNG = '/decomp/em/battle_interface/healthbox_doubles_frameend_bar.png';
let _hbDblPlayerTiles: Uint8Array | null = null;
let _hbDblOppTiles: Uint8Array | null = null;
let _frameEndDblTile: Uint8Array | null = null;      // HEALTHBOX_GFX_FRAME_END
let _frameEndBarDblTile: Uint8Array | null = null;   // HEALTHBOX_GFX_FRAME_END_BAR

// ─── OBJ palette slots ──────────────────────────────────────────────────────

// 1:1 decomp `sSpritePalettes_HealthBoxHealthBar[]`:
//   - TAG_HEALTHBOX_PAL ← `gBattleInterface_BallStatusBarPal` (= ball_status_bar.png .gbapal)
//   - TAG_HEALTHBAR_PAL ← `gBattleInterface_BallDisplayPal`   (= ball_display.png .gbapal)
// 1:1 decomp tags (battle_interface.h:47-48): TAG_HEALTHBOX_PAL = TAG_HEALTHBOX_PLAYER1_TILE
// (0xD6FF), TAG_HEALTHBAR_PAL = TAG_HEALTHBAR_PLAYER1_TILE (0xD704).
const TAG_HEALTHBOX_PAL = 0xD6FF;
const TAG_HEALTHBAR_PAL = 0xD704;
// 1:1 decomp `sSpritePalettes_HealthBoxHealthBar` (battle_gfx_sfx_util.c:80) loaded via
// `LoadSpritePalette` (sprite.c:1591) → the OBJ allocator DYNAMICALLY allocates + TAGS a slot
// (sSpritePaletteTags) AND writes gPlttBufferFaded → live flush via TransferPlttBuffer (= the decomp's
// BUFFERED model; NO MORE live-direct LoadPaletteObj nor the MarkObjPaletteAllocated workaround).
// The slot is therefore dynamic (natively reserved by the tag → the ball palette no longer
// overwrites it, 1:1). Re-allocated each battle (FreeAllSpritePalettes clears the tags at init → realloc).
let HEALTHBOX_PALETTE_SLOT = -1;
let HEALTHBAR_PALETTE_SLOT = -1;

// ─── HP bar subsprite tables: 1:1 decomp sHealthBar_Subsprites_* (battle_interface.c:467-531) ─
// The decomp draws the HP bar as ONE sprite with a sub-sprite table:
// each piece becomes an OAM entry at `sprite.x + sub.x`, `sprite.y + sub.y`,
// WITHOUT center-to-corner (see AddSubspritesToOamBuffer: baseX = oam.x - ctcvX =
// sprite.x). Consequence: the TOP of the pieces is at sprite.y (=88), not
// sprite.y-4 as a normal 32×8 sprite via ctcv → that was the 4px
// "bar too high" residue. `tileOffset` indexes into the bar VRAM region (= the sprite's
// tileBase): piece 0 = tiles 0..3 (label "HP" + 2 fill), piece 1 = tiles 4..7.
const HEALTHBAR_SUBSPRITES_PLAYER: readonly NamingSubsprite[] = [
  { x: -16, y: 0, shape: 1, size: 1, tileOffset: 0, priority: 1 },  // 32×8; decomp .x=DISPLAY_WIDTH→s8 -16
  { x: 16, y: 0, shape: 1, size: 1, tileOffset: 4, priority: 1 },   // 32×8; decomp .x=16
];
// 1:1 decomp sHealthBar_Subsprites_Opponent (battle_interface.c:491-517) = 2×32×8
// + 1×8×8 at x = DISPLAY_WIDTH-16 → s8 = -32, tileOffset 8. The 3rd piece is the BALL "owned"
// SLOT: tile 8 of the HPBAR_OPP region, transparent (zeros) by default,
// written/cleared by TryAddPokeballIconToHealthbox → drawBallCaughtIndicator.
const HEALTHBAR_SUBSPRITES_OPPONENT: readonly NamingSubsprite[] = [
  { x: -16, y: 0, shape: 1, size: 1, tileOffset: 0, priority: 1 },
  { x: 16, y: 0, shape: 1, size: 1, tileOffset: 4, priority: 1 },
  { x: -32, y: 0, shape: 0, size: 0, tileOffset: 8, priority: 1 },  // ball slot (8×8)
];

// ─── Asset loading (idempotent) ─────────────────────────────────────────────

let _assetsLoaded = false;
// #VRAM 1:1: the healthbox base (box tiles + empty bar) must be (re)blitted
// ONCE per allocation cycle (= per battle / per reshow), NOT on every
// per-battler call. Otherwise creating the opposing healthbox re-blits the player's base
// OVER its content already drawn by UpdateHealthboxAttribute → player healthbox
// EMPTY after the reshow (the HP bar/name/HP only appear on the next move). 1:1 decomp:
// BattleLoadAllHealthBoxesGfx loads the gfx once; CreateBattlerHealthboxSprites
// does not reload it. Reset to false at the (re)allocation → fresh re-blit on that cycle.
let _hbBaseBlitted = false;

/** 1:1 decomp `BattleLoadAllHealthBoxesGfx` (battle_gfx_sfx_util.c) — (re)loads the
 *  healthbox sheets = (re)allocates the 4 OBJ VRAM regions + (re)uploads the tiles.
 *
 *  Called by the RESHOW (reshow_battle_screen.c case 6), BEFORE the (re)creation of the
 *  mon sprites (cases 7-14). This is essential: case 3 (ResetSpriteData) emptied the
 *  OBJ VRAM alloc bitmap (sSpriteTileAllocBitmap + sSpriteTileRanges + the TAGS).
 *  If we do NOT re-allocate the healthbox gfx here, the mon sprites take the low tiles
 *  (0..127) via AllocSpriteTiles → collision (= "orange blocks" after a switch /
 *  return from the party screen, root cause #8). By re-allocating the healthbox FIRST
 *  (as the decomp does), it takes the low tiles back and the mons allocate AFTER.
 *
 *  The re-allocation is automatic: case 3's ResetSpriteData purged
 *  sSpriteTileRangeTags → the ensure* sees the tag missing → re-allocates + re-blits the base
 *  (same criterion as a battle boot).
 *
 *  1:1 decomp: `BattleLoadAllHealthBoxesGfx` (bgsu.c:763-820) DISPATCHES single/double via
 *  IsDoubleBattle() — single (:774-798) = 2 large regions 0x1000, double (:800-820) =
 *  4 regions 0x800. We reproduce this dispatch: otherwise a double reshow would allocate
 *  NO region (ensureHealthboxAssets self-gates on IsDoubleBattle) → mons on low tiles. */
export async function BattleLoadAllHealthBoxesGfx(): Promise<void> {
  if (IsDoubleBattle()) await ensureDoublesHealthboxAssets();
  else await ensureHealthboxAssets();
}

// Cache of the 2 healthbox OBJ palettes (16-colour views). Re-applied at EVERY
// battle even on a cache hit (see ensureHealthboxAssets): in the real OW→battle flow,
// OBJ pal HEALTHBOX/HEALTHBAR are cleared (battle-init/transition) → black healthbox.
let _hbPalette: Uint16Array | null = null;
let _hbarPalette: Uint16Array | null = null;
// Cache of the healthbox box tiles (player/opp). Re-blitted at EVERY battle (see
// ensureHealthboxAssets cache-hit): battle-init wipes the VRAM and the OBJ allocator
// resets on the field restore between battles → the healthbox VRAM region is
// overwritten by the NPC tiles → healthbox CORRUPTED from the 2nd consecutive battle
// (user-flag 2026-05-29: "healthbox garbled battle 2+"). A cache hit re-applies
// the palette and re-blits these tiles to restore the region.
let _hbPlayerTiles: Uint8Array | null = null;
let _hbOppTiles: Uint8Array | null = null;

// 1:1 decomp `gHealthboxElementsGfxTable[]` (graphics.c:358-370) cache for the
// 3 HP bar colour tiers. Each tier = 9 tiles (= 0..8 pixels filled).
// Read by updateHealthboxHpBar to copy the right tile into OBJ VRAM dynamically.
// (TILE_BYTES: already declared in the party-summary section.)
let _hpBarTilesGreen:  Uint8Array | null = null;  // 9 tiles (= 288 bytes)
let _hpBarTilesYellow: Uint8Array | null = null;  // 9 tiles
let _hpBarTilesRed:    Uint8Array | null = null;  // 9 tiles
let _hpBarBaseTiles:   Uint8Array | null = null;  // 3 tiles = "blank/H/P" frame tiles 0..2 hpbar.png

// 1:1 decomp `numbers1.4bpp` (= player digits) + `numbers2.4bpp` (= opp digits).
// Tile layouts (= empirical inspection):
//   - numbers1.png : tile 0 = blank, tiles 1..10 = digits 0..9
//   - numbers2.png : tiles 0..9 = digits 0..9, tile 10 = blank, tile 11 = "Lv" prefix or slash
let _numbers1Tiles: Uint8Array | null = null;
let _numbers2Tiles: Uint8Array | null = null;

// 1:1 decomp `status.4bpp` (= player single status icons): 15 tiles arranged
// as 5 status types × 3 tiles each. Tile offsets in the PNG:
//   - PSN : tiles 0..2
//   - PRZ : tiles 3..5
//   - SLP : tiles 6..8
//   - FRZ : tiles 9..11
//   - BRN : tiles 12..14
// For opp single we also use status.png (= the tile data are identical,
// the palette used changes the display colour).
let _statusTiles: Uint8Array | null = null;

// 1:1 decomp `misc.4bpp` (= gHealthboxElementsGfxTable GFX_36..46). We cache the
// whole block; tile 3 (= HEALTHBOX_GFX_39 "blank health window") is the background
// of the groove (= every index 2 = cream) that UpdateStatusIconInHealthbox copies onto
// the status icon slot when there is NO status (= erases the previous icon
// WITHOUT leaving a transparent hole that would let the battle BG show through).
let _miscTiles: Uint8Array | null = null;

// 1:1 decomp `expbar.4bpp`: 9 tiles with 9 levels "0..8 pixels filled".
// Player single only (= opp single does not show an exp bar).
let _expBarTiles: Uint8Array | null = null;
let _ballCaughtTiles: Uint8Array | null = null;  // 1 tile (= pokéball "owned", HEALTHBOX_GFX_STATUS_BALL_CAUGHT)
let _frameEndTile: Uint8Array | null = null;     // 1 tile (= HEALTHBOX_GFX_65 "hp bar frame end")

/** Re-arranges row-major tile data into metatile order.
 *
 *  The decomp's `-mwidth W -mheight H` rearranges the PNG into WxH metatiles (each
 *  W*H tiles). Our `loadIndexedPng` returns the tile data in row-major
 *  pixel-order. For the PNGs where `metaW * cols_metatiles == widthTiles`,
 *  both orders coincide. Otherwise (e.g. opponent PNG 128×32 with metatile
 *  8×4 = 2 horizontal metatiles), it must be transposed.
 *
 *  PNG : row-major layout per tile, dim = widthTiles × heightTiles
 *  Out : sequential metatiles, each in internal row-major (= GBA OBJ VRAM
 *         layout expected by OAM with tileNum offset per metatile).
 */
function _rearrangeToMetatileOrder(
  charData: Uint8Array,
  widthTiles: number,
  heightTiles: number,
  metaW: number,
  metaH: number,
): Uint8Array {
  const TILE_BYTES = 32;
  if (widthTiles % metaW !== 0 || heightTiles % metaH !== 0) {
    throw new Error(`metatile dims mismatch: png ${widthTiles}×${heightTiles}, meta ${metaW}×${metaH}`);
  }
  // If metaW === widthTiles → metatile order == row-major order, no-op.
  if (metaW === widthTiles) return charData;
  const totalTiles = widthTiles * heightTiles;
  const out = new Uint8Array(totalTiles * TILE_BYTES);
  const metaCols = widthTiles / metaW;
  const metaRows = heightTiles / metaH;
  let outIdx = 0;
  for (let mr = 0; mr < metaRows; mr++) {
    for (let mc = 0; mc < metaCols; mc++) {
      for (let r = 0; r < metaH; r++) {
        for (let c = 0; c < metaW; c++) {
          const srcTileIdx = (mr * metaH + r) * widthTiles + (mc * metaW + c);
          out.set(
            charData.subarray(srcTileIdx * TILE_BYTES, (srcTileIdx + 1) * TILE_BYTES),
            outIdx * TILE_BYTES,
          );
          outIdx++;
        }
      }
    }
  }
  return out;
}

/** (A) SHARED single & double: fetch + conversion of the healthbox PNGs into module caches
 *  + loading of the 2 OBJ palettes (HEALTHBOX/HEALTHBAR). Idempotent (`_assetsLoaded`).
 *
 *  1:1: the sprite sheets AND the palettes are the SAME data in single and double;
 *  ONLY the OBJ VRAM ALLOCATION differs (2 large regions 0x1000 single vs 4 small
 *  0x800 doubles, see `BattleLoadAllHealthBoxesGfxAtOnce` if/else, battle_gfx_sfx_util.c:745).
 *  This function therefore does NOT touch the VRAM → reusable by `ensureDoublesHealthboxAssets`
 *  WITHOUT reserving the ~273 single tiles that are useless in double (= root cause of the saturated OBJ VRAM).
 *
 *  Cache hit: only re-applies the PALETTES (the OBJ banks may be cleared between
 *  scenes); it is the caller (single/double) that (re)blits ITS VRAM region according to its alloc. */
async function _ensureHealthboxSharedAssets(): Promise<void> {
  if (!getRuntime()) return;

  if (_assetsLoaded) {
    if (_hbPalette) HEALTHBOX_PALETTE_SLOT = LoadSpritePalette({ data: _hbPalette, tag: TAG_HEALTHBOX_PAL });
    if (_hbarPalette) HEALTHBAR_PALETTE_SLOT = LoadSpritePalette({ data: _hbarPalette, tag: TAG_HEALTHBAR_PAL });
    return;
  }

  // ─── Player healthbox tile data ─────────────────────────────────────────
  // PNG 64×128 = 8w × 16t tiles. `-mwidth 8 -mheight 8` → 2 metatiles 8×8.
  // As metaW (8) === widthTiles (8), row-major == metatile order, no-op.
  // CRITICAL: `loadIndexedPngStrict` reads the PNG PLTE (canonical palette shared
  // with ball_status_bar.png); `loadIndexedPng` would rebuild it via canvas → mismatch.
  const playerPng = await loadIndexedPngStrict(HEALTHBOX_PLAYER_PNG, 4);
  _hbPlayerTiles = _rearrangeToMetatileOrder(
    playerPng.charData, playerPng.widthTiles, playerPng.heightTiles, 8, 8,
  );

  // ─── Opponent healthbox tile data ───────────────────────────────────────
  // PNG 128×32 = 16w × 4t tiles. `-mwidth 8 -mheight 4` → 2 metatiles 8×4 (transpose).
  const oppPng = await loadIndexedPngStrict(HEALTHBOX_OPPONENT_PNG, 4);
  _hbOppTiles = _rearrangeToMetatileOrder(
    oppPng.charData, oppPng.widthTiles, oppPng.heightTiles, 8, 4,
  );

  // ─── HP bar widget tile data ────────────────────────────────────────────
  // 1:1 decomp `gHealthboxElementsGfxTable[]` (graphics.c:358): hidden sub-blocks:
  //   - hpbar.png tiles 0..2     = "black bg" + "H" + "P" labels (= 3 tiles)
  //   - hpbar.png tiles 3..11    = GREEN bar 0..8 pixels filled (= 9 tiles)
  //   - hpbar_anim.png tiles 0..8 = YELLOW bar 0..8 pixels (= 9 tiles)
  //   - hpbar_anim.png tiles 9..17 = RED bar 0..8 pixels (= 9 tiles)
  const hpbarPng = await loadIndexedPngStrict(HPBAR_PNG, 4);
  const hpbarAnimPng = await loadIndexedPngStrict(HPBAR_ANIM_PNG, 4);
  _hpBarBaseTiles  = hpbarPng.charData.subarray(0, 3 * TILE_BYTES);              // tiles 0..2
  _hpBarTilesGreen = hpbarPng.charData.subarray(3 * TILE_BYTES, 12 * TILE_BYTES); // tiles 3..11
  _hpBarTilesYellow = hpbarAnimPng.charData.subarray(0, 9 * TILE_BYTES);          // tiles 0..8
  _hpBarTilesRed    = hpbarAnimPng.charData.subarray(9 * TILE_BYTES, 18 * TILE_BYTES); // tiles 9..17

  // ─── Numbers tile sets (= digits 0..9 for Lv + HP display) ─────────────
  // 1:1 graphics_file_rules.mk:90-91: numbers1.4bpp (player) / numbers2.4bpp (opp).
  // PNG mode "L" (grayscale) without PLTE → `loadIndexedPng` (reconstructed from the pixels).
  const numbers1Png = await loadIndexedPng(NUMBERS1_PNG);
  const numbers2Png = await loadIndexedPng(NUMBERS2_PNG);
  _numbers1Tiles = numbers1Png.charData;  // 11 tiles
  _numbers2Tiles = numbers2Png.charData;  // 12 tiles

  // ─── Status icons tile data ─────────────────────────────────────────────
  // 1:1 `status.4bpp` (24×40 = 15 tiles: 5 status × 3). Multi-sub-palette (PLTE
  // 80-color, 5 sub-pal) → read with LOCAL indices `% 16` via _loadMultiSubPalTiles.
  _statusTiles = await _loadMultiSubPalTiles(STATUS_PNG);

  // ─── misc tile data (= GFX_36..46) ──────────────────────────────────────
  // 1:1 `misc.4bpp` (88×8 = 11 tiles). Tile 3 (= HEALTHBOX_GFX_39) = "no status" background
  // copied by UpdateStatusIconInHealthbox when there is no status.
  const miscPng = await loadIndexedPngStrict(MISC_PNG, 4);
  _miscTiles = miscPng.charData;

  // ─── EXP bar tile data ──────────────────────────────────────────────────
  // 1:1 `expbar.4bpp` 72×8 = 9 tiles with progressive fill 0..8 pixels.
  const expbarPng = await loadIndexedPngStrict(EXPBAR_PNG, 4);
  _expBarTiles = expbarPng.charData;

  // ─── Ball "caught" indicator + frame end ────────────────────────────────
  // 1:1 `HEALTHBOX_GFX_STATUS_BALL_CAUGHT` (1 tile) + HEALTHBOX_GFX_65 "hp bar frame end".
  const ballCaughtPng = await loadIndexedPngStrict(BALL_CAUGHT_INDICATOR_PNG, 4);
  _ballCaughtTiles = ballCaughtPng.charData;
  const frameEndPng = await loadIndexedPngStrict(MISC_FRAMEEND_PNG, 4);
  _frameEndTile = frameEndPng.charData;

  // ─── Palettes ───────────────────────────────────────────────────────────
  // CRITICAL: `extractPngPlte` reads the raw PNG PLTE (16 colors, canonical order),
  // like the decomp's `INCGFX_U16("ball_status_bar.png", ".gbapal")`.
  const ballStatusBarPlte = await extractPngPlte(BALL_STATUS_BAR_PNG);
  if (!ballStatusBarPlte) throw new Error(`PLTE missing: ${BALL_STATUS_BAR_PNG}`);
  _hbPalette = ballStatusBarPlte.subarray(0, 16);
  HEALTHBOX_PALETTE_SLOT = LoadSpritePalette({ data: _hbPalette, tag: TAG_HEALTHBOX_PAL });

  const ballDisplayPlte = await extractPngPlte(BALL_DISPLAY_PNG);
  if (!ballDisplayPlte) throw new Error(`PLTE missing: ${BALL_DISPLAY_PNG}`);
  _hbarPalette = ballDisplayPlte.subarray(0, 16);
  HEALTHBAR_PALETTE_SLOT = LoadSpritePalette({ data: _hbarPalette, tag: TAG_HEALTHBAR_PAL });

  _assetsLoaded = true;
}

/** Loads all the healthbox assets + allocates/blits the OBJ VRAM **SINGLE**. 1:1 decomp
 *  `BattleLoadAllHealthBoxesGfxAtOnce` (battle_gfx_sfx_util.c:738) branch `!IsDoubleBattle()`
 *  (:745-749): 2 large regions 0x1000 (player/opp box) + 2 bars. Idempotent, called
 *  per-battler in single (createBattlerHealthboxSprites) + single reshow.
 *
 *  Mappings 1:1 decomp:
 *    - sSpriteSheet_SinglesPlayerHealthbox = (…, 0x1000, TAG_HEALTHBOX_PLAYER1_TILE)
 *    - sSpriteSheet_SinglesOpponentHealthbox = (…, 0x1000, TAG_HEALTHBOX_OPPONENT1_TILE)
 *    - sSpriteSheets_HealthBar[0] = (…, 0x100, TAG_HEALTHBAR_PLAYER1_TILE)
 *    - sSpriteSheets_HealthBar[1] = (…, 0x120, TAG_HEALTHBAR_OPPONENT1_TILE)
 *    - sSpritePalettes_HealthBoxHealthBar = palettes HEALTHBOX + HEALTHBAR */
export async function ensureHealthboxAssets(): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;

  // (A) SHARED loading (tile caches + palettes), shared by single & double.
  await _ensureHealthboxSharedAssets();

  // (B) STRICT 1:1 GATE `BattleLoadAllHealthBoxesGfxAtOnce` (:745): the healthbox sheets
  //     SINGLE (0x1000×2 + 2 bars) are allocated/blitted ONLY outside double. In double
  //     it is the `else` branch (:751) — 4 regions 0x800 — via `ensureDoublesHealthboxAssets`.
  //     Without this gate we ALSO allocated the ~273 single tiles, unused in double →
  //     OBJ VRAM saturated, the 4 mon sprites (256 tiles) no longer found room → enemy mons
  //     not spawned (AllocSpriteTiles failed from _loadAndCreateBattlerMonSprite,
  //     bug launchTB(51)). In single, IsDoubleBattle()===false → everything that follows runs
  //     exactly as before (single behaviour UNCHANGED).
  if (IsDoubleBattle()) return;

  // ─── SINGLE healthbox VRAM allocation (1× PER BATTLE) ───────────────────
  // 1:1 decomp: LoadCompressedSpriteSheet → the OBJ tile allocator (AllocSpriteTiles).
  // Decomp order (battle_gfx_sfx_util.c:747-760): player box → opp box →
  // HealthBar[player] → HealthBar[opp].
  // "Already allocated this cycle" criterion, 1:1 decomp: the state of the ALLOCATOR PER TAG
  // (= GetSpriteTileStartByTag). ResetSpriteData (battle boot CB2_InitBattleInternal,
  // reshow case 3, scene swap) purges sSpriteTileRangeTags → the tag disappears →
  // we (re)allocate + re-blit, exactly as in the ROM where BattleLoadAllHealthBoxesGfx
  // reloads the sheets because their tag no longer exists. The per-battler call #2 of the
  // same cycle sees the tag present → reuses the same offsets. (A private flag
  // module-level would survive the scene swap → battle 2 never re-blitted = garbage.)
  if (GetSpriteTileStartByTag(TAG_HB_PLAYER) === 0xFFFF) {
    const hbPlayerStart = AllocSpriteTiles(HEALTHBOX_PLAYER_TILE_COUNT);
    AllocSpriteTileRange(TAG_HB_PLAYER, hbPlayerStart, HEALTHBOX_PLAYER_TILE_COUNT);
    HEALTHBOX_PLAYER_VRAM = hbPlayerStart * TILE_BYTES;

    const hbOppStart = AllocSpriteTiles(HEALTHBOX_OPPONENT_TILE_COUNT);
    AllocSpriteTileRange(TAG_HB_OPP, hbOppStart, HEALTHBOX_OPPONENT_TILE_COUNT);
    HEALTHBOX_OPPONENT_VRAM = hbOppStart * TILE_BYTES;

    const hpbarPlayerStart = AllocSpriteTiles(HPBAR_PLAYER_TILE_COUNT);
    AllocSpriteTileRange(TAG_HPBAR_PLAYER, hpbarPlayerStart, HPBAR_PLAYER_TILE_COUNT);
    HPBAR_PLAYER_LEFT_VRAM  = hpbarPlayerStart * TILE_BYTES;
    HPBAR_PLAYER_RIGHT_VRAM = HPBAR_PLAYER_LEFT_VRAM + 0x80;

    const hpbarOppStart = AllocSpriteTiles(HPBAR_OPP_TILE_COUNT);
    AllocSpriteTileRange(TAG_HPBAR_OPP, hpbarOppStart, HPBAR_OPP_TILE_COUNT);
    HPBAR_OPP_LEFT_VRAM  = hpbarOppStart * TILE_BYTES;
    HPBAR_OPP_RIGHT_VRAM = HPBAR_OPP_LEFT_VRAM + 0x80;

    _hbBaseBlitted = false;   // new alloc → the base must be (re)blitted this cycle
  }

  // ─── SINGLE base blit 1× per allocation cycle (from the shared caches) ──
  // The OBJ VRAM does NOT SURVIVE between battles (battle-init wipe + OBJ allocator reset)
  // → we re-blit at EVERY (re)allocation, BUT NOT at every per-battler call (otherwise the
  // player base overwrites the name/HP/bar content already drawn by UpdateHealthboxAttribute
  // of the previous battler → healthbox EMPTY after reshow). 1× per cycle via `_hbBaseBlitted`,
  // 1:1 decomp (BattleLoadAllHealthBoxesGfx once, not per created sprite). The tiles
  // come from the shared caches filled by _ensureHealthboxSharedAssets above.
  if (!_hbBaseBlitted) {
    if (_hbPlayerTiles) {
      rt.gba.objVram.set(_hbPlayerTiles, HEALTHBOX_PLAYER_VRAM);
      MarkObjTilesAllocated(HEALTHBOX_PLAYER_VRAM, _hbPlayerTiles.length);
    }
    if (_hbOppTiles) {
      rt.gba.objVram.set(_hbOppTiles, HEALTHBOX_OPPONENT_VRAM);
      MarkObjTilesAllocated(HEALTHBOX_OPPONENT_VRAM, _hbOppTiles.length);
    }
    if (_hpBarTilesGreen && _hpBarBaseTiles) {
      const fullGreen = _hpBarTilesGreen.subarray(8 * TILE_BYTES, 9 * TILE_BYTES);
      for (let i = 2; i < 8; i++) {
        rt.gba.objVram.set(fullGreen, HPBAR_PLAYER_LEFT_VRAM + i * TILE_BYTES);
        rt.gba.objVram.set(fullGreen, HPBAR_OPP_LEFT_VRAM + i * TILE_BYTES);
      }
      rt.gba.objVram.set(_hpBarBaseTiles.subarray(1 * TILE_BYTES, 3 * TILE_BYTES), HPBAR_PLAYER_LEFT_VRAM);
      rt.gba.objVram.set(_hpBarBaseTiles.subarray(1 * TILE_BYTES, 3 * TILE_BYTES), HPBAR_OPP_LEFT_VRAM);
      // Tile 8 opp = ball "owned" slot (3rd subsprite): RE-ZERO on every re-blit —
      // 1:1 decomp: the opp healthbar sheet (0x120 = 9 tiles) is reloaded WHOLE on
      // reshow, its 9th tile is transparent. Without it: the party screen (scene swap)
      // reuses this VRAM for the mon icons → on return, if the opposing mon is not
      // caught, TryAddPokeballIconToHealthbox early-returns WITHOUT writing → icon fragment
      // (orange triangle) rendered in the status slot (A/B user 2026-06-09).
      rt.gba.objVram.fill(0, HPBAR_OPP_LEFT_VRAM + 8 * TILE_BYTES, HPBAR_OPP_LEFT_VRAM + 9 * TILE_BYTES);
      MarkObjTilesAllocated(HPBAR_PLAYER_LEFT_VRAM, 8 * TILE_BYTES);
      MarkObjTilesAllocated(HPBAR_OPP_LEFT_VRAM, 9 * TILE_BYTES);
    }
    _hbBaseBlitted = true;
  }
}

/** For tests/devtools: resets the cache (= forces a reload). */
export function resetHealthboxAssetsCache(): void {
  _assetsLoaded = false;
}

// ─── Healthbox handle (= spriteIds of the 3 sprites) ────────────────────────

export interface HealthboxHandle {
  /** Sprite ID `healthboxLeftSpriteId` (= 64×64 SQUARE player, 64×32 WIDE opp). */
  leftSpriteId: number;
  /** Sprite ID `healthboxRightSpriteId` (= 64×64 SQUARE player, 64×32 WIDE opp). */
  rightSpriteId: number;
  /** Sprite ID of the `healthbarSprite` = ONE sprite with sub-sprites (1:1 decomp
   *  `sHealthBar_SubspriteTables`). The pieces (2 player / 2 opponent) are
   *  child OAMs managed by `SetSubspriteTables` (positioned without ctcv). */
  healthbarSpriteId: number;
  /** Which side: 'player' / 'opponent'. */
  side: 'player' | 'opponent';
  /** Center position of the left sprite (= UpdateSpritePos `sprite.x`, `sprite.y`).
   *  Player: (158, 88). Opp: (44, 30). */
  centerX: number;
  centerY: number;
  /** OBJ VRAM base (byte) of the LEFT box = 1:1 decomp `gSprites[healthboxSpriteId].oam.tileNum
   *  * TILE_SIZE_4BPP`. The update fns write at `baseVram + offset` (instead of a
   *  side-keyed constant) → VRAM PER POSITION (step 3). Single: player = HEALTHBOX_PLAYER_VRAM,
   *  opp = HEALTHBOX_OPPONENT_VRAM (proven unchanged); double: region PLAYER1/2 / OPP1/2. */
  baseVram: number;
  /** OBJ VRAM base (byte) of the BAR sprite = 1:1 `gSprites[healthBarSpriteId].oam.tileNum
   *  * TILE_SIZE_4BPP`. Single: HPBAR_PLAYER_LEFT_VRAM / HPBAR_OPP_LEFT_VRAM. */
  barBaseVram: number;
}

// ─── Sprite creation 1:1 decomp ─────────────────────────────────────────────

/** 1:1 decomp `CreateBattlerHealthboxSprites` (battle_interface.c:869-951)
 *  for single battle. Returns a handle with 3 spriteIds.
 *
 *  Default position = `InitBattlerHealthboxCoords` (battle_interface.c:1072-1103):
 *    - Player single: (158, 88)
 *    - Opponent single: (44, 30) */
export async function createBattlerHealthboxSprites(
  side: 'player' | 'opponent',
  battler?: number,
): Promise<HealthboxHandle | null> {
  // 1:1 decomp CreateBattlerHealthboxSprites (battle_interface.c:902-930): in DOUBLE,
  // the box is created with template[GetBattlerPosition/2] WITHOUT the SQUARE override (stays
  // 64×32 = the SMALL box) and right.tileNum += 32 (vs 64 single). Dedicated branch (gated
  // IsDoubleBattle → single UNCHANGED, dispatch no-op in single).
  if (battler !== undefined && IsDoubleBattle()) {
    return _createDoublesHealthboxSprites(side, battler);
  }
  await ensureHealthboxAssets();
  const rt = getRuntime();
  if (!rt) return null;

  // 1:1 decomp CreateBattlerHealthboxSprites (battle_interface.c:880-886): the
  // player healthbox is created with the WIDE template (`sOamData_64x32`), so
  // `CalcCenterToCornerVec` computes ctcv for 64×32 = (-32, -16). THEN the decomp
  // forces `gSprites[id].oam.shape = ST_OAM_SQUARE` (→ 64×64) WITHOUT recomputing the
  // ctcv (sprite.c does NOT recompute the ctcv on a direct set of oam.shape).
  // So the sprite displays as 64×64 but stays positioned with ctcvY = -16.
  // CRITICAL: creating directly as SQUARE would give ctcvY = -32 → box 16px too
  // high (= user bug 2026-05-29 "HP bars offset": the box sat 12px above
  // the bar). This helper reproduces the override 1:1.
  const forceSquareKeepWideCtcv = (h: { spriteId: number; oamIndex: number }): void => {
    const oam = rt.gba.oam[h.oamIndex];
    if (oam) oam.shape = 0;  // ST_OAM_SQUARE (64×64 render), size stays 3
    const sp = rt.gSprites[h.spriteId];
    if (sp) sp.shape = 0;    // keeps centerToCornerVec computed for WIDE
  };

  if (side === 'player') {
    // 1:1 decomp lines 880-887 player single:
    //   left  = CreateSprite(template WIDE sOamData_64x32, …, priority=1)
    //   right = CreateSpriteAtEnd(template WIDE, …, priority=1)
    //   left.oam.shape  = ST_OAM_SQUARE  (override without recalc ctcv)
    //   right.oam.shape = ST_OAM_SQUARE
    //   right.tileNum  += 64
    // Decomp position (240,160) then UpdateSpritePos → (158, 88); we create directly.
    const centerX = 158;
    const centerY = 88;
    const left = rt.CreateSpriteAtOam({
      tileId: HEALTHBOX_PLAYER_VRAM / 32,
      paletteBank: HEALTHBOX_PALETTE_SLOT,
      x: centerX, y: centerY,
      shape: 1,  // WIDE (= template sOamData_64x32) → ctcv (-32, -16)
      size: 3,   // 64×32
      priority: 1,
      subpriority: 1,   // 1:1 decomp box = CreateSprite(...,1) ; bar (subpri 0) goes IN FRONT
    });
    forceSquareKeepWideCtcv(left);  // → render 64×64, ctcvY kept at -16
    const right = rt.CreateSpriteAtOam({
      tileId: HEALTHBOX_PLAYER_VRAM / 32 + 64,  // tileNum += 64 (= second 64x64 metatile)
      paletteBank: HEALTHBOX_PALETTE_SLOT,
      // `SpriteCB_HealthBoxOther` → sprite.x = leftSprite.x + 64.
      x: centerX + 64, y: centerY,
      shape: 1, size: 3,  // WIDE → ctcv (-32, -16)
      priority: 1,
      subpriority: 1,
    });
    forceSquareKeepWideCtcv(right);
    // 1:1 decomp lines 932-947 + `sHealthBar_SubspriteTables[B_SIDE_PLAYER]`: the
    // HP bar = ONE sprite (`healthbarSprite`) with a sub-sprite table (2 pieces
    // 32×8). SpriteCB_HealthBar player (data6=0) → sprite.x = healthbox.x + 16.
    // The pieces are placed at sprite.x+sub.x, sprite.y+sub.y WITHOUT ctcv → top at
    // sprite.y=88 (not 84). `tileBase` = bar VRAM region; the pieces read
    // tileBase+tileOffset, and the fill (updateHealthboxHpBar) writes into this
    // same region (tiles 2..7).
    const bar = rt.CreateSpriteAtOam({
      tileId: HPBAR_PLAYER_LEFT_VRAM / 32,
      paletteBank: HEALTHBAR_PALETTE_SLOT,
      x: centerX + 16, y: centerY,
      shape: 1, size: 1,  // primary oam (hidden in subsprite mode)
      priority: 1,
      subpriority: 0,   // 1:1 decomp bar = CreateSpriteAtEnd(...,0) → IN FRONT of the box (subpri 1)
    });
    const barSp = rt.gSprites[bar.spriteId];
    if (barSp) barSp.tileBase = HPBAR_PLAYER_LEFT_VRAM / 32;
    SetSubspriteTables(bar.spriteId, HEALTHBAR_SUBSPRITES_PLAYER);
    return {
      leftSpriteId: left.spriteId,
      rightSpriteId: right.spriteId,
      healthbarSpriteId: bar.spriteId,
      side: 'player',
      centerX, centerY,
      // 1:1: the left box is created with tileId = HEALTHBOX_PLAYER_VRAM/32 → baseVram
      // == HEALTHBOX_PLAYER_VRAM (= the single side-keyed value BEFORE step 3, UNCHANGED).
      baseVram: HEALTHBOX_PLAYER_VRAM,
      barBaseVram: HPBAR_PLAYER_LEFT_VRAM,
    };
  } else {
    // 1:1 decomp lines 890-896 opponent single:
    //   left  = CreateSprite(template[0], 240, 160, 1)  // WIDE+size3 = 64×32
    //   right = CreateSpriteAtEnd(template[0], 240, 160, 1)
    //   right.tileNum += 32
    //   (no shape override → stays WIDE = 64×32)
    //   data6 = 2 (= used by SpriteCB_HealthBar.x = mainSprite.x + 8)
    const centerX = 44;
    const centerY = 30;
    const left = rt.CreateSpriteAtOam({
      tileId: HEALTHBOX_OPPONENT_VRAM / 32,
      paletteBank: HEALTHBOX_PALETTE_SLOT,
      x: centerX, y: centerY,
      shape: 1,  // = WIDE
      size: 3,   // = WIDE+size3 = 64×32
      priority: 1,
      subpriority: 1,   // 1:1 decomp box = CreateSprite(...,1); bar (subpri 0) goes IN FRONT
    });
    const right = rt.CreateSpriteAtOam({
      tileId: HEALTHBOX_OPPONENT_VRAM / 32 + 32,
      paletteBank: HEALTHBOX_PALETTE_SLOT,
      x: centerX + 64, y: centerY,
      shape: 1, size: 3,
      priority: 1,
      subpriority: 1,
    });
    // 1:1 decomp `sHealthBar_SubspriteTables[B_SIDE_OPPONENT]`: bar = ONE sprite
    // with sub-sprites. SpriteCB_HealthBar opp (data6=2) → sprite.x = healthbox.x + 8.
    const bar = rt.CreateSpriteAtOam({
      tileId: HPBAR_OPP_LEFT_VRAM / 32,
      paletteBank: HEALTHBAR_PALETTE_SLOT,
      x: centerX + 8, y: centerY,
      shape: 1, size: 1,
      priority: 1,
      subpriority: 0,   // 1:1 decomp bar = CreateSpriteAtEnd(...,0) → IN FRONT of the box (subpri 1)
    });
    const barSp = rt.gSprites[bar.spriteId];
    if (barSp) barSp.tileBase = HPBAR_OPP_LEFT_VRAM / 32;
    SetSubspriteTables(bar.spriteId, HEALTHBAR_SUBSPRITES_OPPONENT);
    return {
      leftSpriteId: left.spriteId,
      rightSpriteId: right.spriteId,
      healthbarSpriteId: bar.spriteId,
      side: 'opponent',
      centerX, centerY,
      baseVram: HEALTHBOX_OPPONENT_VRAM,   // 1:1: tileId = HEALTHBOX_OPPONENT_VRAM/32 → UNCHANGED.
      barBaseVram: HPBAR_OPP_LEFT_VRAM,
    };
  }
}

// ─── DOUBLE: assets + box creation 1:1 (step 4) ────────────────────────────

let _dblAssetsLoaded = false;
let _hbDblBaseBlitted = false;

/** 1:1 decomp `BattleLoadAllHealthBoxesGfx` DOUBLE branch (battle_gfx_sfx_util.c:800-820)
 *  + `sSpriteSheets_Doubles*Healthbox`. Allocates the 4 box regions (PLAYER1/2/OPP1/2, 0x800)
 *  + 4 bars (one per battler), loads/blits the double gfx + double frameend. Reuses
 *  the shared caches (status/numbers/misc/hpbar labels) + palettes loaded by
 *  `_ensureHealthboxSharedAssets` (PLTE identical to the singles). GATED: called only
 *  by the double branch of createBattlerHealthboxSprites → 0 impact on single.
 *  1:1 OBJ VRAM budget: the SHARED part goes through _ensureHealthboxSharedAssets (0 VRAM) → ONLY
 *  the 4 double regions (0x800×4 + 4 bars) are allocated here; the ~273 single tiles are
 *  NEVER allocated in double (OBJ VRAM saturation fix, launchTB(51)). */
async function ensureDoublesHealthboxAssets(): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  // Shared caches (status/numbers/misc/hpbar) + HEALTHBOX/HEALTHBAR palettes + slots —
  // SHARED only (0 single VRAM). The double alloc (4×0x800 + bars) follows below, 1:1
  // `BattleLoadAllHealthBoxesGfxAtOnce` `else` branch (battle_gfx_sfx_util.c:751-758).
  await _ensureHealthboxSharedAssets();
  // 1:1 decomp: UpdateHealthboxAttribute HEALTH_BAR calls LoadBattleBarGfx(0) → barFontGfx
  // (font of the double HP digits, consumed by UpdateHpTextInHealthboxInDoubles). We load it
  // here (at double boot) so it is ready for the 1st render. Via the global hook.
  const _mg = (globalThis as { __monSpritesGfx?: { LoadBattleBarGfx?: (u: number) => Promise<void> } }).__monSpritesGfx;
  await _mg?.LoadBattleBarGfx?.(0)?.catch?.((e: unknown) => console.error('[healthbox-dbl] LoadBattleBarGfx', e));

  // ─── Double VRAM allocation (1× per battle, criterion = tag absent, 1:1 single). ──
  if (GetSpriteTileStartByTag(TAG_HB_DBL_PLAYER1) === 0xFFFF) {
    const p1 = AllocSpriteTiles(HEALTHBOX_DBL_TILE_COUNT);
    AllocSpriteTileRange(TAG_HB_DBL_PLAYER1, p1, HEALTHBOX_DBL_TILE_COUNT);
    HEALTHBOX_DBL_PLAYER1_VRAM = p1 * TILE_BYTES;
    const p2 = AllocSpriteTiles(HEALTHBOX_DBL_TILE_COUNT);
    AllocSpriteTileRange(TAG_HB_DBL_PLAYER2, p2, HEALTHBOX_DBL_TILE_COUNT);
    HEALTHBOX_DBL_PLAYER2_VRAM = p2 * TILE_BYTES;
    const o1 = AllocSpriteTiles(HEALTHBOX_DBL_TILE_COUNT);
    AllocSpriteTileRange(TAG_HB_DBL_OPP1, o1, HEALTHBOX_DBL_TILE_COUNT);
    HEALTHBOX_DBL_OPP1_VRAM = o1 * TILE_BYTES;
    const o2 = AllocSpriteTiles(HEALTHBOX_DBL_TILE_COUNT);
    AllocSpriteTileRange(TAG_HB_DBL_OPP2, o2, HEALTHBOX_DBL_TILE_COUNT);
    HEALTHBOX_DBL_OPP2_VRAM = o2 * TILE_BYTES;
    // 4 double bars: 1:1 `sSpriteSheets_HealthBar[gBattlerPositions[i]]` (player 8, opp 9).
    for (let b = 0; b < 4; b++) {
      const cnt = (GetBattlerPosition(b) & 1) === 0 ? HPBAR_PLAYER_TILE_COUNT : HPBAR_OPP_TILE_COUNT;
      const s = AllocSpriteTiles(cnt);
      AllocSpriteTileRange(TAG_HPBAR_DBL[b], s, cnt);
      HPBAR_DBL_VRAM[b] = s * TILE_BYTES;
    }
    _hbDblBaseBlitted = false;
  }

  // ─── Loading double PNGs (128×32 = 16×4 tiles = 0x800; metatile 8×4 like opp single). ──
  if (!_dblAssetsLoaded) {
    const playerPng = await loadIndexedPngStrict(HEALTHBOX_DBL_PLAYER_PNG, 4);
    _hbDblPlayerTiles = _rearrangeToMetatileOrder(playerPng.charData, playerPng.widthTiles, playerPng.heightTiles, 8, 4);
    const oppPng = await loadIndexedPngStrict(HEALTHBOX_DBL_OPPONENT_PNG, 4);
    _hbDblOppTiles = _rearrangeToMetatileOrder(oppPng.charData, oppPng.widthTiles, oppPng.heightTiles, 8, 4);
    const feEnd = await loadIndexedPngStrict(HEALTHBOX_DBL_FRAMEEND_PNG, 4);
    _frameEndDblTile = feEnd.charData.subarray(0, TILE_BYTES);
    const feBar = await loadIndexedPngStrict(HEALTHBOX_DBL_FRAMEEND_BAR_PNG, 4);
    _frameEndBarDblTile = feBar.charData.subarray(0, TILE_BYTES);
    _dblAssetsLoaded = true;
  }

  // ─── Base blit (box + bars) 1× per allocation cycle (like ensureHealthboxAssets). ──
  if (!_hbDblBaseBlitted) {
    if (_hbDblPlayerTiles) {
      rt.gba.objVram.set(_hbDblPlayerTiles, HEALTHBOX_DBL_PLAYER1_VRAM);
      MarkObjTilesAllocated(HEALTHBOX_DBL_PLAYER1_VRAM, _hbDblPlayerTiles.length);
      rt.gba.objVram.set(_hbDblPlayerTiles, HEALTHBOX_DBL_PLAYER2_VRAM);
      MarkObjTilesAllocated(HEALTHBOX_DBL_PLAYER2_VRAM, _hbDblPlayerTiles.length);
    }
    if (_hbDblOppTiles) {
      rt.gba.objVram.set(_hbDblOppTiles, HEALTHBOX_DBL_OPP1_VRAM);
      MarkObjTilesAllocated(HEALTHBOX_DBL_OPP1_VRAM, _hbDblOppTiles.length);
      rt.gba.objVram.set(_hbDblOppTiles, HEALTHBOX_DBL_OPP2_VRAM);
      MarkObjTilesAllocated(HEALTHBOX_DBL_OPP2_VRAM, _hbDblOppTiles.length);
    }
    if (_hpBarTilesGreen && _hpBarBaseTiles) {
      const fullGreen = _hpBarTilesGreen.subarray(8 * TILE_BYTES, 9 * TILE_BYTES);
      for (let b = 0; b < 4; b++) {
        const base = HPBAR_DBL_VRAM[b] | 0;
        if (!base) continue;
        for (let i = 2; i < 8; i++) rt.gba.objVram.set(fullGreen, base + i * TILE_BYTES);
        rt.gba.objVram.set(_hpBarBaseTiles.subarray(1 * TILE_BYTES, 3 * TILE_BYTES), base);
        if ((GetBattlerPosition(b) & 1) !== 0)  // opp: 9th tile = ball slot, transparent.
          rt.gba.objVram.fill(0, base + 8 * TILE_BYTES, base + 9 * TILE_BYTES);
        MarkObjTilesAllocated(base, ((GetBattlerPosition(b) & 1) === 0 ? 8 : 9) * TILE_BYTES);
      }
    }
    _hbDblBaseBlitted = true;
  }
}

/** Position → double box region (1:1 tag map PLAYER1/2/OPP1/2, see template[pos/2]). */
function _doublesBoxVram(position: number): number {
  switch (position) {
    case 0: return HEALTHBOX_DBL_PLAYER1_VRAM;  // B_POSITION_PLAYER_LEFT
    case 2: return HEALTHBOX_DBL_PLAYER2_VRAM;  // B_POSITION_PLAYER_RIGHT
    case 1: return HEALTHBOX_DBL_OPP1_VRAM;     // B_POSITION_OPPONENT_LEFT
    case 3: return HEALTHBOX_DBL_OPP2_VRAM;     // B_POSITION_OPPONENT_RIGHT
    default: return HEALTHBOX_DBL_PLAYER1_VRAM;
  }
}

/** 1:1 decomp `CreateBattlerHealthboxSprites` DOUBLE (battle_interface.c:902-930).
 *  Box = template[GetBattlerPosition/2], SMALL box 64×32 (NO ST_OAM_SQUARE override
 *  → stays WIDE), right.tileNum += 32 (vs 64 single). The home position is then set
 *  by InitBattlerHealthboxCoords (double branch already 1:1) → we create at a provisional one. */
async function _createDoublesHealthboxSprites(
  side: 'player' | 'opponent',
  battler: number,
): Promise<HealthboxHandle | null> {
  await ensureDoublesHealthboxAssets();
  const rt = getRuntime();
  if (!rt) return null;
  const position = GetBattlerPosition(battler);
  const boxVram = _doublesBoxVram(position);
  const barVram = HPBAR_DBL_VRAM[battler] | 0;
  const isPlayer = side === 'player';
  const centerX = isPlayer ? 159 : 44;   // provisional (overwritten by InitBattlerHealthboxCoords).
  const centerY = isPlayer ? 76 : 19;
  // 1:1 lines 906-907/919-920: left = CreateSprite(template[pos/2]) — WIDE 64×32, NO
  // forceSquareKeepWideCtcv (= the SMALL double box, NOT the 64×64 single square).
  const left = rt.CreateSpriteAtOam({
    tileId: boxVram / 32,
    paletteBank: HEALTHBOX_PALETTE_SLOT,
    x: centerX, y: centerY,
    shape: 1, size: 3,   // WIDE 64×32
    priority: 1, subpriority: 1,
  });
  // 1:1 lines 912/925: right.tileNum += 32 (double) — vs += 64 (single).
  const right = rt.CreateSpriteAtOam({
    tileId: boxVram / 32 + 32,
    paletteBank: HEALTHBOX_PALETTE_SLOT,
    x: centerX + 64, y: centerY,
    shape: 1, size: 3,
    priority: 1, subpriority: 1,
  });
  // Bar 1:1: SpriteCB_HealthBar repositions it via data6 (player double=1 → +16 ; opp=2 → +8).
  const bar = rt.CreateSpriteAtOam({
    tileId: barVram / 32,
    paletteBank: HEALTHBAR_PALETTE_SLOT,
    x: centerX + (isPlayer ? 16 : 8), y: centerY,
    shape: 1, size: 1,
    priority: 1, subpriority: 0,
  });
  const barSp = rt.gSprites[bar.spriteId];
  if (barSp) barSp.tileBase = barVram / 32;
  SetSubspriteTables(bar.spriteId, isPlayer ? HEALTHBAR_SUBSPRITES_PLAYER : HEALTHBAR_SUBSPRITES_OPPONENT);
  return {
    leftSpriteId: left.spriteId,
    rightSpriteId: right.spriteId,
    healthbarSpriteId: bar.spriteId,
    side,
    centerX, centerY,
    baseVram: boxVram,
    barBaseVram: barVram,
  };
}

/** Reset of the double assets (= re-alloc/re-blit at the next double battle). */
export function resetDoublesHealthboxAssets(): void {
  _dblAssetsLoaded = false;
  _hbDblBaseBlitted = false;
}

/** Sprite IDs of a healthbox handle (3 gSprites = box left/right + bar). The
 *  pieces of the bar are child OAMs (not gSprites) managed separately. */
function _allSpriteIds(handle: HealthboxHandle): number[] {
  return [handle.leftSpriteId, handle.rightSpriteId, handle.healthbarSpriteId];
}

/** 1:1 decomp `SetHealthboxSpriteVisible/Invisible` (lines 1024-1036):
 *  toggles the visibility of all the healthbox sprites (left/right + bar L/R) together. */
export function setHealthboxVisible(handle: HealthboxHandle, visible: boolean): void {
  const rt = getRuntime();
  if (!rt) return;
  for (const spriteId of _allSpriteIds(handle)) {
    const sprite = rt.gSprites[spriteId];
    if (sprite) {
      sprite.invisible = !visible;
      const oam = rt.gba.oam[sprite.oamIndex];
      if (oam) oam.visible = visible;
    }
  }
}

// ─── Healthbox slide-in (1:1 StartHealthboxSlideIn pokeball.c:1241) ─────────
// The box (left/right = normal sprites) follows its x2 via syncSpritesToOam; the
// HP bar (subsprite) follows the parent's x2 via syncSubspriteOam (oam.x = x+x2+sub.x,
// already wired for the y2 bounce). So setting x2 on the 3 sprites + decrementing
// down to 0 slides the whole healthbox as one block.
interface _HbSlideState { handle: HealthboxHandle; speedX: number; }
const _hbSlides: _HbSlideState[] = [];
let _hbSlideLastFc = -1;

/** 1:1 StartHealthboxSlideIn(battler): x2 = 0x73 (115), sSpeedX = 5; on the
 *  OPPONENT (non-player) side both are negated (x2 = -115, sSpeedX = -5 → enters from the left).
 *  Makes the healthbox visible + starts the slide (tickHealthboxSlideIn does x2 -= sSpeedX). */
export function startHealthboxSlideIn(handle: HealthboxHandle): void {
  const rt = getRuntime();
  if (!rt) return;
  const isPlayer = handle.side === 'player';
  const startX2 = isPlayer ? 0x73 : -0x73;   // 1:1: x2 = 0x73, negated on the opp side
  const speedX = isPlayer ? 5 : -5;          // 1:1: sSpeedX = 5, negated on the opp side
  for (const spriteId of _allSpriteIds(handle)) {
    const sprite = rt.gSprites[spriteId];
    if (!sprite) continue;
    sprite.x2 = startX2;
    sprite.y2 = 0;
    sprite.invisible = false;
    const oam = rt.gba.oam[sprite.oamIndex];
    if (oam) oam.visible = true;
  }
  // Replaces any slide in progress on the same handle.
  const i = _hbSlides.findIndex(s => s.handle === handle);
  if (i >= 0) _hbSlides.splice(i, 1);
  _hbSlides.push({ handle, speedX });
}

/** Per-frame tick (gated ~60fps). 1:1 SpriteCB_HealthboxSlideIn: x2 -= sSpeedX
 *  until x2 == 0 (= ~23 frames at 5px). No-op if no slide is active. */
export function tickHealthboxSlideIn(): void {
  if (_hbSlides.length === 0) return;
  const rt = getRuntime();
  if (!rt) { _hbSlides.length = 0; return; }
  // 1:1 timing: advances ≤1 step / LOGIC FRAME (gIntroFrameCounter, 60Hz tickFixed),
  // not on the wall clock — lockstep with the logic + deterministic under frame-step.
  const fc = rt.gIntroFrameCounter;
  if (fc === _hbSlideLastFc) return;
  _hbSlideLastFc = fc;
  for (let s = _hbSlides.length - 1; s >= 0; s--) {
    const { handle, speedX } = _hbSlides[s];
    let done = false;
    for (const spriteId of _allSpriteIds(handle)) {
      const sprite = rt.gSprites[spriteId];
      if (!sprite) continue;
      let x2 = (sprite.x2 ?? 0) - speedX;   // 1:1 : x2 -= sSpeedX
      // clamp when crossing 0 (avoids overshoot with a step of 5).
      if ((speedX > 0 && x2 <= 0) || (speedX < 0 && x2 >= 0)) { x2 = 0; done = true; }
      sprite.x2 = x2;
    }
    if (done) _hbSlides.splice(s, 1);
  }
}

/** Cancels all slides in progress (= battle teardown). */
export function stopHealthboxSlideIn(): void { _hbSlides.length = 0; _hbSlideLastFc = -1; }

/** 1:1 decomp `DestoryHealthboxSprite` (lines 1044-1049): destroys all the sprites. */
export function destroyHealthboxSprite(handle: HealthboxHandle): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1: first frees the child OAMs of the bar's sub-sprites (otherwise they
  // leak = orphaned visible OAMs in the next battle).
  clearSubspriteTable(handle.healthbarSpriteId);
  for (const spriteId of _allSpriteIds(handle)) DestroySprite(spriteId);
}

/** 1:1 decomp `UpdateOamPriorityInAllHealthboxes` (lines 1056-1070): updates the
 *  sprite priority for a battler. */
export function setHealthboxPriority(handle: HealthboxHandle, priority: number): void {
  const rt = getRuntime();
  if (!rt) return;
  for (const spriteId of _allSpriteIds(handle)) {
    const sprite = rt.gSprites[spriteId];
    if (!sprite) continue;
    const oam = rt.gba.oam[sprite.oamIndex];
    if (oam) oam.priority = priority;
  }
}

// ─── HP bar widget: 1:1 decomp MoveBattleBarGraphically (D2) ───────────────

/** 1:1 decomp `CalcBarFilledPixels` (battle_interface.c:2413-2459).
 *
 *  Computes the split of the current HP into `scale` tiles of 8 pixels
 *  each. Returns:
 *    - `filledPixels` (0..scale*8): total filled pixels
 *    - `pixelsArray[i]` (0..8): filled pixels in tile i
 *
 *  Special: if HP > 0 and filledPixels == 0 → forces 1 pixel (= "almost dead"
 *  display tier "≥1 pixel").
 *
 *  NB (2026-06-09): local INSTANT DISPLAY helper, distinct from the
 *  `CalcBarFilledPixels` of battle-hp-bar.ts (= ANIMATION path, fed by the
 *  `battleBars` struct via MoveBattleBar). An attempt to de-duplicate via a direct import
 *  regressed the rendering (healthbox VRAM corruption) → restored. The proper 1:1 way to
 *  de-duplicate = route the instant via SetBattleBarStruct+MoveBattleBar (debt). */
function _calcBarFilledPixels(currHp: number, maxHp: number, scale: number): { filled: number; array: number[] } {
  const array = new Array<number>(scale).fill(0);
  if (maxHp <= 0) return { filled: 0, array };
  const totalPixels = scale * 8;
  let pixels = Math.floor(currHp * totalPixels / maxHp);
  let filledPixels = pixels;
  if (filledPixels === 0 && currHp > 0) {
    array[0] = 1;
    filledPixels = 1;
  } else {
    for (let i = 0; i < scale; i++) {
      if (pixels >= 8) {
        array[i] = 8;
      } else {
        array[i] = pixels;
        break;
      }
      pixels -= 8;
    }
  }
  return { filled: filledPixels, array };
}

/** 1:1 decomp `MoveBattleBarGraphically` HEALTH_BAR case (battle_interface.c:2275-2308).
 *
 *  Updates the 6 fill tiles of the HP bar widget in OBJ VRAM. Picks the tier
 *  GREEN/YELLOW/RED according to `filledPixels`:
 *    - > 50% (= > 24 pixels) → GREEN
 *    - > 20% (= > 9.6 pixels) → YELLOW
 *    - else → RED
 *
 *  For each i from 0..5, copies `tiers[barTier][array[i]]` (= 32 bytes tile)
 *  to VRAM tile offset `barTileNumStart + 2 + i` (= the 6 fill tiles in the middle
 *  of the bar widget, after the 2 "H/P" label tiles at the start). */
export function updateHealthboxHpBar(handle: HealthboxHandle, currHp: number, maxHp: number): void {
  const rt = getRuntime();
  if (!rt) return;
  if (!_hpBarTilesGreen || !_hpBarTilesYellow || !_hpBarTilesRed) {
    // Assets not yet loaded — silent skip (= will be retried next update).
    return;
  }

  // 1:1 decomp `B_HEALTHBAR_PIXELS = 48`, scale = 6 tiles.
  const { filled, array } = _calcBarFilledPixels(currHp, maxHp, 6);

  // 1:1 decomp lines 2291-2296: colour tier selection.
  let tiles: Uint8Array;
  if (filled > 48 * 50 / 100) tiles = _hpBarTilesGreen;
  else if (filled > 48 * 20 / 100) tiles = _hpBarTilesYellow;
  else tiles = _hpBarTilesRed;

  // 1:1 decomp lines 2298-2307: copy 6 fill tiles to OBJ VRAM at offset
  // `barTileNumStart + 2 + i`. tileNumStart = OBJ VRAM byte / 32.
  // For our 2-sprite bar layout, tiles 0..3 are in HPBAR_*_LEFT_VRAM,
  // tiles 4..7 are in HPBAR_*_RIGHT_VRAM (which is contiguous from LEFT + 4 tiles).
  // So we just write to (barBaseVram + (2 + i) * 32) for all i=0..5. barBaseVram =
  // handle.barBaseVram (step 3, per position); single = HPBAR_{PLAYER,OPP}_LEFT_VRAM.
  const baseVram = handle.barBaseVram;
  for (let i = 0; i < 6; i++) {
    const pixels = array[i];
    const srcOffset = pixels * TILE_BYTES;
    const destOffset = baseVram + (2 + i) * TILE_BYTES;
    rt.gba.objVram.set(tiles.subarray(srcOffset, srcOffset + TILE_BYTES), destOffset);
  }
}

// ─── Digits (Lv / HP): D3 1:1 decomp UpdateLvlInHealthbox / UpdateHpTextInHealthbox ─

/** Converts a number into an array of tile indices `numbers1.png`.
 *  - numbers1.png tile 0 = blank
 *  - numbers1.png tiles 1..10 = digits 0..9 (= digit+1 mapping)
 *
 *  Right-align: for `num=42` with `len=3` → `[blank, '4', '2']` = `[0, 5, 3]`. */
function _digitsToNumbers1Tiles(num: number, len: number): number[] {
  const str = String(Math.max(0, Math.min(num, 999))).padStart(len, ' ');
  return str.split('').map(c => c === ' ' ? 0 : Number(c) + 1);
}

/** Converts a number into an array of tile indices `numbers2.png`.
 *  - numbers2.png tiles 0..9 = digits 0..9 (= direct digit)
 *  - numbers2.png tile 10 = blank
 *  - numbers2.png tile 11 = "Lv" prefix / special slash */
function _digitsToNumbers2Tiles(num: number, len: number): number[] {
  const str = String(Math.max(0, Math.min(num, 999))).padStart(len, ' ');
  return str.split('').map(c => c === ' ' ? 10 : Number(c));
}

/** Writes N tiles to OBJ VRAM starting from a source tile array. */
function _writeTilesToVram(vramByteOffset: number, tileIndices: number[], tileSource: Uint8Array): void {
  const rt = getRuntime();
  if (!rt) return;
  for (let i = 0; i < tileIndices.length; i++) {
    const tileIdx = tileIndices[i];
    rt.gba.objVram.set(
      tileSource.subarray(tileIdx * TILE_BYTES, (tileIdx + 1) * TILE_BYTES),
      vramByteOffset + i * TILE_BYTES,
    );
  }
}

// ─── Text → healthbox OBJ pipeline: 1:1 decomp (battle_interface.c:2551-2604) ─
//
// The decomp does NOT draw the healthbox text (nickname / "N." level / "cur/max"
// HP) with pre-baked tiles: it renders the text via the FONT system in a temporary
// window (FONT_SMALL), then copies the resulting glyph tiles into the OBJ
// VRAM of the healthbox sprite. This is the port of this pipeline ("D6b text-to-tiles renderer",
// historically deferred). Unlocks nickname + "N." level prefix + HP slash.

/** 1:1 decomp `sHealthboxWindowTemplate` (battle_interface.c:760-768): temp window
 *  8×2 tiles (= 64×16 px) serving as the glyph canvas. */
const sHealthboxWindowTemplate = {
  bg: 0, tilemapLeft: 0, tilemapTop: 0, width: 8, height: 2, paletteNum: 0, baseBlock: 0,
} as const;

/** 1:1 decomp `AddTextPrinterAndCreateWindowOnHealthbox` (battle_interface.c:2551).
 *  Creates the temp window, background = PIXEL_FILL(bgColor), renders `str` in FONT_SMALL with
 *  color = [bgColor, 1, 3]. TEXT_SKIP_DRAW = synchronous render into the pixelBuffer. */
function _addTextPrinterAndCreateWindowOnHealthbox(str: string, x: number, y: number, bgColor: number): number {
  const winId = AddWindow(sHealthboxWindowTemplate);
  FillWindowPixelBuffer(winId, (bgColor << 4) | bgColor);  // = PIXEL_FILL(bgColor)
  AddTextPrinterParameterized4(winId, FONT_SMALL, x, y, 0, 0, [bgColor, 1, 3], TEXT_SKIP_DRAW, str);
  return winId;
}

/** Converts the linear pixelBuffer (1 byte/pixel idx 0-15) of the window into
 *  GBA 4bpp tile-packed tile data — i.e. the equivalent of what the decomp returns via
 *  `GetWindowAttribute(winId, WINDOW_TILE_DATA)`. Layout: tiles row-major, 32
 *  bytes/tile, 4 bytes/row, low nibble = left pixel. Window 8×2 → 512 bytes.
 *  Lets the `CpuCopy32` of the decomp (offsets +256 / +20) be applied identically
 *  to the OBJ VRAM (which is also 4bpp tile-packed). */
function _windowTextDataTo4bpp(winId: number): Uint8Array {
  const widthTiles = sHealthboxWindowTemplate.width;
  const heightTiles = sHealthboxWindowTemplate.height;
  const widthPx = widthTiles * 8;
  const out = new Uint8Array(widthTiles * heightTiles * TILE_BYTES);
  const pb = GetWindowPixelBuffer(winId);
  if (!pb) return out;
  for (let ty = 0; ty < heightTiles; ty++) {
    for (let tx = 0; tx < widthTiles; tx++) {
      const tileBase = (ty * widthTiles + tx) * TILE_BYTES;
      for (let row = 0; row < 8; row++) {
        const srcRow = (ty * 8 + row) * widthPx + tx * 8;
        for (let pc = 0; pc < 4; pc++) {
          const px1 = pb[srcRow + pc * 2] & 0xF;
          const px2 = pb[srcRow + pc * 2 + 1] & 0xF;
          out[tileBase + row * 4 + pc] = px1 | (px2 << 4);
        }
      }
    }
  }
  return out;
}

/** 1:1 decomp `TextIntoHealthboxObject` (battle_interface.c:2585-2598).
 *  Copies the bottom tile-row (windowData @ src+256) → dest+256 (windowWidth tiles),
 *  then for each tile of the top-row, 12 bytes @ +20 → dest+20 (de-interleave that
 *  avoids copying the 4 empty pixel rows at the top of sHealthboxWindowTemplate). */
function _textIntoHealthboxObject(destOff: number, windowData: Uint8Array, srcOff: number, windowWidth: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const vram = rt.gba.objVram;
  vram.set(windowData.subarray(srcOff + 256, srcOff + 256 + windowWidth * TILE_BYTES), destOff + 256);
  for (let i = 0; i < windowWidth; i++) {
    vram.set(windowData.subarray(srcOff + i * 32 + 20, srcOff + i * 32 + 32), destOff + i * 32 + 20);
  }
}

/** 1:1 decomp `HpTextIntoHealthboxObject` (battle_interface.c:2580-2583).
 *  Copies ONLY the bottom tile-row (windowData @ src+256) → dest (no +256). */
function _hpTextIntoHealthboxObject(destOff: number, windowData: Uint8Array, srcOff: number, windowWidth: number): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.gba.objVram.set(windowData.subarray(srcOff + 256, srcOff + 256 + windowWidth * TILE_BYTES), destOff);
}

/** 1:1 decomp `ConvertIntToDecimalStringN(buf, n, STR_CONV_MODE_RIGHT_ALIGN, width)`
 *  on the string side: number right-aligned, padded with spaces to `width`. */
function _convIntRightAlign(num: number, width: number): string {
  return String(Math.max(0, Math.min(num, 999))).padStart(width, ' ');
}

/** 1:1 decomp `UpdateLvlInHealthbox` (battle_interface.c:1105-1137).
 *
 *  Renders "{LV_2}NN" (= the "N." level glyph of the FR decomp + left-aligned digits) via the font,
 *  then copies 3 tiles into the healthbox OAM sprite.
 *
 *  Decomp offsets (relative to spriteTileNum): player += 0x820, opp += 0x400 (single).
 *  Our layout: spriteTileNum = HEALTHBOX_*_VRAM (tileNum * 32). */
export function UpdateLvlInHealthbox(handle: HealthboxHandle, level: number): void {
  // 1:1 decomp lines 1113-1117: text = CHAR_EXTRA_SYMBOL + CHAR_LV_2 + left-align(lvl,3).
  // {LV_2} encodes CHAR_EXTRA_SYMBOL(0xF9)+0x05 = the "N." level glyph of the FR decomp.
  const lvStr = String(Math.max(0, Math.min(level, 999)));
  const text = `{LV_2}${lvStr}`;
  const xPos = 5 * (3 - lvStr.length);  // 1:1 decomp line 1117.
  const winId = _addTextPrinterAndCreateWindowOnHealthbox(text, xPos, 3, 2);
  const windowData = _windowTextDataTo4bpp(winId);
  // 1:1 decomp lines 1122-1134: base = spriteTileNum (= handle.baseVram, step 3 per position);
  // player single += 0x820, player DOUBLE += 0x420, opp (single AND double) += 0x400.
  const destOff = handle.side === 'player'
    ? handle.baseVram + (IsDoubleBattle() ? 0x420 : 0x820)
    : handle.baseVram + 0x400;
  _textIntoHealthboxObject(destOff, windowData, 0, 3);
  RemoveWindow(winId);
}

/** 1:1 decomp `UpdateHpTextInHealthbox` (battle_interface.c:1139-1172) player single.
 *
 *  Displays "currHp/maxHp" (= 7 chars max: "999/999") in the healthbox OAM sprite.
 *  Opp single does NOT display HP digits (= just the bar + status).
 *
 *  Decomp offsets player single:
 *    - HP current (3 digits): split
 *      · 1 tile at spriteTileNum + 0x3E0 (= byte 0x3E0)
 *      · 2 tiles at spriteTileNum + 0xB00 (= byte 0xB00 + 0x20)
 *    - HP max (3 digits): 2 tiles at spriteTileNum + 0xB40 */
// ─── Status icons: D4 1:1 decomp UpdateStatusIconInHealthbox ───────────────

/** 1:1 decomp `UpdateStatusIconInHealthbox` (battle_interface.c:1993-2072).
 *
 *  Displays the status icon (= 3 horizontal 8×8 tiles) on the healthbox OAM
 *  sprite. Tile data from status.png arranged in 5 types × 3 tiles each:
 *    - PSN: tiles 0..2
 *    - PRZ: tiles 3..5
 *    - SLP: tiles 6..8
 *    - FRZ: tiles 9..11
 *    - BRN: tiles 12..14
 *
 *  Tile offsets in the OAM sprite (= 1:1 decomp lines 2007-2015):
 *    - Player single: tileNumAdder = 0x1A (= tile 26 = byte 0x340 from healthbox left)
 *    - Opp single   : tileNumAdder = 0x11 (= tile 17 = byte 0x220 from healthbox left)
 *
 *  If status null/none: copy `HEALTHBOX_GFX_39` (= blank tile) to the same position
 *  to erase the previous icon. */
export function UpdateStatusIconInHealthbox(handle: HealthboxHandle, status: string | null | undefined): void {
  const rt = getRuntime();
  if (!rt || !_statusTiles) return;

  // battler = 1:1 `gSprites[healthboxSpriteId].hMain_Battler` (data[6]) — for hpNumbersNoBars.
  const leftSp = rt.gSprites[handle.leftSpriteId];
  const battler = leftSp?.data ? (leftSp.data[6] | 0) : 0;
  // 1:1 decomp lines 2004-2015: base = handle.baseVram (step 3, per position); tileNumAdder
  // player single = 0x1A, player DOUBLE = 0x12, opp (single/double) = 0x11.
  const baseVram = handle.baseVram;
  const tileNumAdder = handle.side === 'player' ? (IsDoubleBattle() ? 0x12 : 0x1A) : 0x11;
  const destVram = baseVram + tileNumAdder * TILE_BYTES;

  // 1:1 decomp lines 2018-2055: status → tile offset in status.png.
  // Our PokemonInstance.status format: 'PSN' | 'PAR' | 'BRN' | 'SLP' | 'FRZ' | 'TOX'
  // (TOX = STATUS1_PSN_ANY = same icon PSN).
  let statusTileStart: number;
  // 1:1 decomp `sStatusIconColors[]` (battle_interface.c:751-757): RGB555 colour
  // applied to the status icon's palette entry via FillPalette (see below).
  let statusPalColor: number;
  switch (status) {
    case 'PSN': case 'TOX': statusTileStart = 0;  statusPalColor = _rgb555(24, 12, 24); break; // PSN
    case 'PAR':             statusTileStart = 3;  statusPalColor = _rgb555(23, 23, 3);  break; // PRZ
    case 'SLP':             statusTileStart = 6;  statusPalColor = _rgb555(20, 20, 17); break; // SLP
    case 'FRZ':             statusTileStart = 9;  statusPalColor = _rgb555(17, 22, 28); break; // FRZ
    case 'BRN':             statusTileStart = 12; statusPalColor = _rgb555(28, 14, 10); break; // BRN
    default: {
      // 1:1 decomp lines 2043-2048: no status → copies HEALTHBOX_GFX_39 (= misc.4bpp
      // tile 3) onto the 3 tiles of the status icon slot. GFX_39 =
      // "blank health window" = all index 2 = the groove BACKGROUND (cream), NOT a
      // transparent tile. The status slot (tileNumAdder 0x11 on the opp side) overlaps the
      // groove row of the box (tile-row 2, tiles 17..19 of the box-left sprite): with
      // zeros (old bug), these tiles became transparent → at the transparent
      // top/bottom rows of the HP bar we saw the battle BG (green) instead of the
      // cream of the groove (user-flag 2026-05-30 "green instead of cream, very subtle").
      if (!_miscTiles) return;
      const blankWindowTile = _miscTiles.subarray(3 * TILE_BYTES, 4 * TILE_BYTES); // = HEALTHBOX_GFX_39
      for (let i = 0; i < 3; i++) {
        rt.gba.objVram.set(blankWindowTile, destVram + i * TILE_BYTES);
      }
      // 1:1 decomp lines 2050-2051: no-status → restores the "HP" label (HEALTHBOX_GFX_1,
      // 2 tiles, CpuCopy32 64B) onto tiles 0-1 of the BAR (handle.barBaseVram, step 3),
      // GATED `!hpNumbersNoBars` (in double, if the digits are displayed, NO label).
      // hpNumbersNoBars=0 in single → restore ALWAYS = single path UNCHANGED.
      if (!isHpNumbersNoBars(battler) && _hpBarBaseTiles) {
        rt.gba.objVram.set(_hpBarBaseTiles.subarray(1 * TILE_BYTES, 3 * TILE_BYTES), handle.barBaseVram);
      }
      return;
    }
  }

  // 1:1 decomp lines 2057-2062: the status icon's colour is applied via
  // FillPalette to the OBJ palette slot 5 entry index (12 + battler). The gfx
  // status.4bpp uses the LOCAL index 12 (see _loadMultiSubPalTiles: raw {2,3,12}).
  // Without this fill, the icon renders with index 12 = the BLUE placeholder of the
  // healthbox palette → "BRN blue" (user 2026-05-30). Decomp = pltAdder = paletteNum*16 +
  // battler + 12 → index 12 (player) / 13 (opponent), SEPARATE so that 2
  // simultaneous statuses of different colours are possible. On the opponent side we therefore remap the gfx
  // 12→13 to match entry 13 (otherwise it would read entry 12 = player colour).
  // 1:1 decomp line 2058: pltAdder += battler + 12 → LOCAL index (12 + battler). Single:
  // player battler=0 → 12, opp battler=1 → 13 (= the old side-keyed value, UNCHANGED). Double:
  // 12..15 (1 colour entry per battler → 4 simultaneous statuses possible).
  const palColorIndex = 12 + battler;

  let tileData: Uint8Array = _statusTiles.subarray(
    statusTileStart * TILE_BYTES, (statusTileStart + 3) * TILE_BYTES,
  );
  if (palColorIndex !== 12) {
    const remapped = new Uint8Array(tileData);
    for (let i = 0; i < remapped.length; i++) {
      let lo = remapped[i] & 0xF;
      let hi = (remapped[i] >> 4) & 0xF;
      if (lo === 12) lo = palColorIndex;
      if (hi === 12) hi = palColorIndex;
      remapped[i] = lo | (hi << 4);
    }
    tileData = remapped;
  }
  // Copy 3 consecutive tiles (= 96 bytes = 3 × 32) to OBJ VRAM.
  rt.gba.objVram.set(tileData, destVram);

  // 1:1 decomp lines 2063-2070: `IsDoubleBattle() || side == OPPONENT` (= opponent single/double
  // OR any battler in double) AND `!hpNumbersNoBars` → the icon covers the "HP" label area of
  // the bar → GFX_0 (black section) + GFX_65 (frame end) on handle.barBaseVram (step 3).
  // Single player: condition FALSE (IsDoubleBattle=0, side=player) → UNCHANGED.
  if ((IsDoubleBattle() || handle.side !== 'player') && !isHpNumbersNoBars(battler) && _hpBarBaseTiles && _frameEndTile) {
    rt.gba.objVram.set(_hpBarBaseTiles.subarray(0, TILE_BYTES), handle.barBaseVram);             // GFX_0
    rt.gba.objVram.set(_frameEndTile.subarray(0, TILE_BYTES), handle.barBaseVram + TILE_BYTES);  // GFX_65
  }

  // FillPalette (= 1:1 decomp FillPalette + CpuCopy16 on OBJ_PLTT): 1 colour.
  // 1:1 decomp FillPalette: writes the FADED buffer (→ TransferPlttBuffer) at the OBJ index of the
  // healthbox slot + palColorIndex. Faded (not live-direct), otherwise the flush of the buffered model
  // would overwrite the status colour with the base palette.
  const _statusIdx = 0x100 + HEALTHBOX_PALETTE_SLOT * 16 + palColorIndex;
  rt.gPlttBufferFaded.set(_statusIdx, statusPalColor);
  rt.gPlttBufferUnfaded.set(_statusIdx, statusPalColor);
}

/** 1:1 decomp `TryAddPokeballIconToHealthbox` — RENDER (battle_interface.c:1987-1990).
 *  Shows (show=true) or erases (show=false) the "owned" poké ball tile on the OPPONENT
 *  healthbar (1:1 `gSprites[healthBarSpriteId].oam.tileNum + 8`, opp-only). The CONDITION
 *  (wild battle + mon already caught) is ported 1:1 into `TryAddPokeballIconToHealthbox`
 *  (battle-healthbox-l.ts), which calls this render primitive (asset/condition split). */
export function drawBallCaughtIndicator(show: boolean): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 decomp: OBJ_VRAM0 + (healthBar.tileNum + 8) * TILE_SIZE_4BPP. opponent healthbar
  // = HPBAR_OPP_LEFT_VRAM; +8 tiles.
  const dest = HPBAR_OPP_LEFT_VRAM + 8 * TILE_BYTES;
  if (show) {
    if (!_ballCaughtTiles) return;
    // 1:1 CpuCopy32(GetHealthboxElementGfxPtr(HEALTHBOX_GFX_STATUS_BALL_CAUGHT), dest, 32).
    rt.gba.objVram.set(_ballCaughtTiles.subarray(0, TILE_BYTES), dest);
  } else {
    // 1:1 CpuFill32(0, dest, 32): erases (the status icon takes the place).
    rt.gba.objVram.fill(0, dest, dest + TILE_BYTES);
  }
}

// ─── EXP bar: D5 1:1 decomp MoveBattleBarGraphically EXP_BAR ───────────────

/** 1:1 decomp `MoveBattleBarGraphically` EXP_BAR case (battle_interface.c:2309-2330).
 *
 *  Updates the 8 fill tiles of the EXP bar widget in OBJ VRAM. Player single only.
 *
 *  Decomp tile offsets:
 *    - i=0..3: tile slots [tileNum+0x24..tileNum+0x27] (= bytes 0x480..0x500)
 *    - i=4..7: tile slots [tileNum+0x60..tileNum+0x63] (= bytes 0xC00..0xC80)
 *
 *  If `level == MAX_LEVEL` (= 100), all array[i] are set to 0 (= empty bar).
 *
 *  `B_EXPBAR_PIXELS = 64` (= 8 tiles × 8 pixels), scale = 8 tiles. */
export function updateHealthboxExpBar(
  handle: HealthboxHandle,
  currExp: number,
  nextLevelExp: number,
  level: number,
): void {
  if (handle.side !== 'player') return;  // Opp single doesn't have EXP bar
  if (!_expBarTiles) return;
  const rt = getRuntime();
  if (!rt) return;

  // 1:1 decomp lines 2316-2320: if MAX_LEVEL, all zeros (= empty bar).
  let array: number[];
  if (level >= 100) {
    array = new Array(8).fill(0);
  } else {
    // 1:1 decomp lines 2310-2314: CalcBarFilledPixels with scale=8 (B_EXPBAR_PIXELS/8).
    const { array: arr } = _calcBarFilledPixels(currExp, Math.max(1, nextLevelExp), 8);
    array = arr;
  }

  // 1:1 decomp lines 2321-2329: write 8 fill tiles to OBJ VRAM.
  // Tile slots player healthbox left sprite (tileNum=0):
  //   - i=0..3: (0 + 0x24 + i) * 32 = bytes 0x480, 0x4A0, 0x4C0, 0x4E0
  //   - i=4..7: 0xB80 + (i + 0) * 32 = bytes 0xC80, 0xCA0, 0xCC0, 0xCE0
  //     WAIT recalc: 0xB80 + i * 32 for i=4..7 = 0xC00, 0xC20, 0xC40, 0xC60
  // Recalc: i=4 → OBJ_VRAM0 + 0xB80 + (4 + 0) * 32 = 0xB80 + 0x80 = 0xC00
  //         i=5 → 0xB80 + 5*32 = 0xC20
  //         i=6 → 0xC40
  //         i=7 → 0xC60
  const baseVram = handle.baseVram;  // step 3: single player = HEALTHBOX_PLAYER_VRAM (UNCHANGED).
  for (let i = 0; i < 8; i++) {
    const pixels = array[i];
    const srcOffset = pixels * TILE_BYTES;
    const destOffset = i < 4
      ? baseVram + (0x24 + i) * TILE_BYTES
      : baseVram + 0xB80 + i * TILE_BYTES;
    rt.gba.objVram.set(
      _expBarTiles.subarray(srcOffset, srcOffset + TILE_BYTES),
      destOffset,
    );
  }
}

/** 1:1 decomp `UpdateHpTextInHealthbox` (battle_interface.c:1139-1172) player single.
 *  Renders "cur/max" via the font (RIGHT_ALIGN 3 + CHAR_SLASH), then copies it into the OBJ
 *  VRAM. Opp single does NOT display the numeric HP (= just bar + status). */
export function updateHealthboxHpDigits(handle: HealthboxHandle, currHp: number, maxHp: number): void {
  // 1:1 decomp line 1146: `side == PLAYER && !IsDoubleBattle()` (= HP digits in the box).
  // In DOUBLE, the player HP goes through UpdateHpTextInHealthboxInDoubles (hpNumbersNoBars path,
  // nothing by default) → this box-digits primitive is a no-op. Single player: UNCHANGED.
  if (handle.side !== 'player' || IsDoubleBattle()) return;
  const baseVram = handle.baseVram;  // step 3: single player = HEALTHBOX_PLAYER_VRAM (UNCHANGED).
  // ── HP current: 1:1 decomp lines 1158-1170 (RIGHT_ALIGN 3 + CHAR_SLASH, x=4). ──
  {
    const text = `${_convIntRightAlign(currHp, 3)}/`;
    const winId = _addTextPrinterAndCreateWindowOnHealthbox(text, 4, 5, 2);
    const windowData = _windowTextDataTo4bpp(winId);
    _hpTextIntoHealthboxObject(baseVram + 0x3E0, windowData, 0, 1);     // 1 tile @ 0x3E0
    _hpTextIntoHealthboxObject(baseVram + 0xB00, windowData, 0x20, 2);  // 2 tiles @ 0xB00 (windowData+0x20)
    RemoveWindow(winId);
  }
  // ── HP max: 1:1 decomp lines 1149-1156 (RIGHT_ALIGN 3, x=0). ──
  {
    const text = _convIntRightAlign(maxHp, 3);
    const winId = _addTextPrinterAndCreateWindowOnHealthbox(text, 0, 5, 2);
    const windowData = _windowTextDataTo4bpp(winId);
    _hpTextIntoHealthboxObject(baseVram + 0xB40, windowData, 0, 2);     // 2 tiles @ 0xB40
    RemoveWindow(winId);
  }
}

/** 1:1 decomp `UpdateHealthboxAttribute` nickname branch (battle_interface.c:1910-1968).
 *  Renders "{HIGHLIGHT 2}<nick><gender>" via the font, then copies it into the OBJ VRAM.
 *  - gender 0 (MON_MALE) → "{COLOR 11}♂" (blue) ; 254 (MON_FEMALE) → "{COLOR 10}♀"
 *    (pink) ; otherwise (genderless / ambiguous Nidoran = 100) → "{COLOR 11}" with no symbol.
 *  - player single: 6 tiles @ 0x40 + 1 tile @ 0x800 (windowData+0xC0).
 *  - opponent single: 7 tiles @ 0x20. */
export function UpdateNickInHealthbox(handle: HealthboxHandle, nickname: string, gender: number): void {
  let genderSuffix: string;
  if (gender === 0) genderSuffix = '{COLOR DYNAMIC_COLOR_2}♂';        // MON_MALE → idx 11 (blue)
  else if (gender === 254) genderSuffix = '{COLOR DYNAMIC_COLOR_1}♀'; // MON_FEMALE → idx 10 (pink)
  else genderSuffix = '{COLOR DYNAMIC_COLOR_2}';                      // None / genderless
  const str = `{HIGHLIGHT DARK_GRAY}${nickname}${genderSuffix}`;
  const winId = _addTextPrinterAndCreateWindowOnHealthbox(str, 0, 3, 2);
  const windowData = _windowTextDataTo4bpp(winId);
  if (handle.side === 'player') {
    // 1:1 decomp lines 1952-1960: player 6 tiles @ base+0x40; then 1 tile @ base + (single
    // 0x800 / DOUBLE 0x400), windowData+0xC0. base = handle.baseVram (step 3, per position).
    _textIntoHealthboxObject(handle.baseVram + 0x40, windowData, 0, 6);
    _textIntoHealthboxObject(handle.baseVram + (IsDoubleBattle() ? 0x400 : 0x800), windowData, 0xC0, 1);
  } else {
    // 1:1 decomp line 1964: opponent (single/double) 7 tiles @ base+0x20.
    _textIntoHealthboxObject(handle.baseVram + 0x20, windowData, 0, 7);
  }
  RemoveWindow(winId);
}

/** 1:1 decomp `UpdateHpTextInHealthboxInDoubles` (battle_interface.c:1216-1309).
 *  Renders the HP DIGITS in DOUBLE battle (only when the battler's `hpNumbersNoBars` is
 *  set = after the START toggle). Two branches:
 *   - PLAYER: renders via the window pipeline (AddTextPrinter → HpTextIntoHealthboxObject) into
 *     the BAR region (handle.barBaseVram, 1:1 `gSprites[data[5]].oam.tileNum`) + double FRAME_END
 *     in the box (baseVram + 0x680).
 *   - OPPONENT: renders via `barFontGfx` + `RenderTextHandleBold(FONT_BOLD)`, then copies the
 *     BOTTOM tiles of the glyphs into the bar region (1:1 lines 1275-1306).
 *  Takes the healthboxSpriteId (1:1 decomp signature) → rebuilds the handle. No-op if
 *  hpNumbersNoBars=0 (= NEVER in single: SwapHpBars does not toggle single battlers). */
export function UpdateHpTextInHealthboxInDoubles(healthboxSpriteId: number, value: number, maxOrCurrent: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const handle = _handleFromSpriteId(healthboxSpriteId);
  if (!handle) return;
  const left = rt.gSprites[healthboxSpriteId];
  const battler = left?.data ? (left.data[6] | 0) : 0;
  const boxBase = handle.baseVram;        // 1:1 gSprites[healthboxSpriteId].oam.tileNum * 32
  const barBase = handle.barBaseVram;     // 1:1 gSprites[data[5]].oam.tileNum * 32 (= BAR sprite)

  if (handle.side === 'player') {
    // 1:1 lines 1223-1250: gated by the battler's hpNumbersNoBars (data[6]).
    if (!isHpNumbersNoBars(battler)) return;
    if (maxOrCurrent !== HP_CURRENT) {  // max HP
      const text = _convIntRightAlign(value, 3);
      const winId = _addTextPrinterAndCreateWindowOnHealthbox(text, 0, 5, 0);
      const windowData = _windowTextDataTo4bpp(winId);
      _hpTextIntoHealthboxObject(barBase + 0xC0, windowData, 0, 2);  // 1:1 line 1234
      RemoveWindow(winId);
      // 1:1 lines 1236-1238: CpuCopy32(GFX_FRAME_END, box tileNum*32 + 0x680, 0x20).
      if (_frameEndDblTile) rt.gba.objVram.set(_frameEndDblTile, boxBase + 0x680);
    } else {  // current HP ("cur/")
      const text = `${_convIntRightAlign(value, 3)}/`;  // 1:1: digits + CHAR_SLASH
      const winId = _addTextPrinterAndCreateWindowOnHealthbox(text, 4, 5, 0);
      const windowData = _windowTextDataTo4bpp(winId);
      rt.gba.objVram.fill(0, barBase, barBase + 3 * TILE_BYTES);  // 1:1 line 1246 FillHealthboxObject(barBase,0,3)
      _hpTextIntoHealthboxObject(barBase + 0x60, windowData, 0, 3);  // 1:1 line 1247
      RemoveWindow(winId);
    }
    return;
  }

  // ── OPPONENT (1:1 lines 1252-1307): rendered via barFontGfx + RenderTextHandleBold ──
  if (!isHpNumbersNoBars(battler)) return;
  const mg = (globalThis as { __monSpritesGfx?: { getBarFontGfx?: () => Uint8Array | null } }).__monSpritesGfx;
  const barFontGfx = mg?.getBarFontGfx?.() ?? null;
  if (!barFontGfx) return;  // barFontGfx not loaded yet (LoadBattleBarGfx) → retry at the next update.
  // 1:1 lines 1256/1270-1272: text = sEmptyWhiteText_TransparentHighlight + digits. The slash is
  // added when `!maxOrCurrent` (HP_CURRENT==0 → true: slash; HP_MAX==1 → false: no slash).
  const digits = _convIntRightAlign(value, 3);
  const withSlash = maxOrCurrent === HP_CURRENT ? `${digits}/` : digits;
  const encoded = encodeStringForFont(`{COLOR WHITE}{HIGHLIGHT TRANSPARENT}${withSlash}`, getOwCharmap() ?? {});
  RenderTextHandleBold(barFontGfx, FONT_BOLD, encoded);
  const barTileNum = (barBase / TILE_BYTES) | 0;   // 1:1 gSprites[r7].oam.tileNum
  const varOff = maxOrCurrent === HP_CURRENT ? 0 : 4;  // 1:1 line 1261/1266-1267
  for (let i = varOff; i < varOff + 3; i++) {
    // 1:1 lines 1275-1288: copies the BOTTOM tile (offset +32) of glyph (i-var) into the bar.
    const src = ((i - varOff) * 64) + 32;
    const dstTile = i < 3 ? (1 + barTileNum + i) : (i + barTileNum);
    const dstByte = (i < 3 ? 0 : 0x20) + 32 * dstTile;
    rt.gba.objVram.set(barFontGfx.subarray(src, src + TILE_BYTES), dstByte);
  }
  if (maxOrCurrent === HP_CURRENT) {
    // 1:1 lines 1291-1297: slash (barFontGfx[224] = bottom tile of the 4th glyph) @ tileNum+4; fill @ tileNum.
    rt.gba.objVram.set(barFontGfx.subarray(224, 224 + TILE_BYTES), (barTileNum + 4) * TILE_BYTES);
    rt.gba.objVram.fill(0, barTileNum * TILE_BYTES, barTileNum * TILE_BYTES + TILE_BYTES);
  }
  // 1:1 lines 1298-1306: the other branch (side==PLAYER) is UNREACHABLE here (opponent battler).
}
