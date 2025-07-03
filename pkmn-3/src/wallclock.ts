// #100% done — full mirror of wallclock.c (25/25 functions). Async exemption
// (like save/RTC/sound): asset loading is an ASYNC fetch → a loader
// port CB2_InitWallClock orchestrates LoadWallClockGraphics+tilemap+CB2_Start/View
// WallClock+WallClockInit (the ROM does everything synchronously). AM/PM masking = priority
// OBJ 3 (1:1, behind the dial), not an invisible.
/**
 * wallclock.ts — Port 1:1 of the decomp `src/wallclock.c` (1101 lines).
 *
 * Reference pattern: `trainer-card-screen.ts` (= CB2 swap + BG layers via
 * decomp runtime + affine sprite via SetOamMatrix + state machine tasks).
 *
 * Source of truth (decomp):
 *   - `refs/pokeemeraude/src/wallclock.c` (FR locale)
 *   - `refs/pokeemeraude/graphics/wallclock/` (PNG/PAL/BIN assets)
 *   - `refs/pokeemeraude/src/trig.c` (Sin2/Cos2 Q4.12)
 *
 * Modes (= entry points 1:1 decomp):
 *   - SET  : `StartWallClock` (= player chooses initial time at game start)
 *   - VIEW : `Special_ViewWallClock` (= player checks current clock on 2F wall)
 *
 * State machine (= 10 tasks, 1:1 decomp):
 *   SET  : WaitFadeIn → HandleInput → AskConfirm → HandleConfirmInput
 *                 → Confirmed (= `RtcInitLocalTimeOffset`) → Exit
 *   VIEW : WaitFadeIn → HandleInput (= read RTC + wait A/B) → FadeOut → Exit
 *
 * Affine sprite 1:1:
 *   - MinuteHand 64×64 (matrixNum=0)
 *   - HourHand 64×64 (matrixNum=1)
 *   - AM indicator 16×16
 *   - PM indicator 16×16
 *   - Rotation via `SetOamMatrix(rt.gba, matrixNum, cos, sin, -sin, cos)` every
 *     frame with sin/cos = Sin2/Cos2(angle) / 16 (= Q4.12 → Q8.8 scaling).
 *   - Pivot offset via `sClockHandCoords[angle]` (= 360 entries precomputed).
 *
 * Wiring (= replaces the `wallclock-flow.ts` HTML overlay):
 *   - `script-opcodes.ts:special StartWallClock` → `OpenWallClock('SET')`
 *   - `script-opcodes.ts:special Special_ViewWallClock` → `OpenWallClock('VIEW')`
 *   - `OpenWallClock` saves `gMain.callback2` → `gMain.savedCallback`, then
 *     `SetMainCallback2(CB2_InitWallClock)`.
 *   - `Task_*_Exit` restores `gMain.savedCallback` → back to OW.
 */

import { ResetSpriteData } from './sprite';
import {
  ShowBg, HideBg, ResetVramOamAndBgCntRegs,
  InitWindows, RemoveWindow, FillWindowPixelBuffer, PutWindowTilemap,
  CopyWindowToVram, ClearWindowTilemap,
  type WindowTemplate,
} from './window';
import {
  PlaySE, LoadPalette, getRuntime, OBJ_PLTT_ID,
  ResetPaletteFade, ResetTasks, RunTasks, gMain, BG_PLTT_ID,
} from '../harness/runtime/decomp-globals';

import { GetOverworldTextboxPalettePtr } from './text_window';
import { LoadUserWindowBorderGfx, preloadTextWindowFrames } from './text_window';
import { loadIndexedPngStrict } from '../harness/gba/png-loader';
import { AddTextPrinterParameterized3 } from './menu';
import { CreateYesNoMenu, Menu_ProcessInputNoWrapClearOnChoose } from './menu';
import { DrawStdFrameWithCustomTileAndPalette, ClearStdWindowAndFrame } from './window';
import { getString } from '../harness/runtime/decomp-strings';
// gSaveBlock2Ptr removed (= replaced by VAR_0x8004 1:1 strict decomp).
import { FEMALE } from '../harness/runtime/decomp-globals';
import { LoadSpriteSheet, LoadSpritePalette } from './sprite';
import { FlagSet, VarGet } from './engine/script/script-vars';
import { RtcCalcLocalTime, gLocalTime, RtcInitLocalTimeOffset } from './rtc';
import { loadGbaPal, loadTilemapBin, loadTileBin } from '../harness/gba/png-loader';
import { SetOamMatrix } from '../harness/runtime/decomp-helpers';
import { CB2_ReturnToFieldLocal_Manual } from './overworld';
import type { DecompTask, DecompSprite, DecompRuntime } from '../harness/runtime/decomp-runtime';
import { MAX_SPRITES } from '../harness/runtime/decomp-runtime';

// ─── Constants 1:1 decomp (= wallclock.c:54-72, wallclock-data.ts) ─────────

/** Period (= wallclock.c:58-61). */
const PERIOD_AM = 0;
const PERIOD_PM = 1;
/** Move direction (= wallclock.c:63-67). */
const MOVE_NONE = 0;
const MOVE_BACKWARD = 1;
const MOVE_FORWARD = 2;
/** Window IDs (= wallclock.c:69-72). */
const WIN_MSG = 0;
const WIN_BUTTON_LABEL = 1;
/** Joy keys (= 1:1 gba/io_reg.h). Imported from decomp-data (= A8 audit). */
import {
  A_BUTTON, B_BUTTON, DPAD_LEFT, DPAD_RIGHT,
} from '../include/gba/io_reg';
/** Font / text colors. */
const FONT_NORMAL = 1;
const STD_FRAME_TILE = 0x250;
const STD_FRAME_PAL = 13;

/** BG layer config 1:1 decomp `sBgTemplates` (wallclock.c:111-131):
 *    BG0 charBase=2 mapBase=31 priority=0  → text windows
 *    BG2 charBase=1 mapBase=8  priority=1  → secondary tilemap (= label window bg)
 *    BG3 charBase=0 mapBase=7  priority=2  → wallclock background (= clock face) */
const BG_TEXT_CHAR = 2;        // BG0 char base (= text windows tiles)
const BG_TEXT_MAP = 31;        // BG0 map base
const BG_LABEL_CHAR = 1;       // BG2 char base (= label window bg tiles)
const BG_LABEL_MAP = 8;        // BG2 map base
const BG_CLOCK_CHAR = 0;       // BG3 char base (= clock face tiles from clock.png)
const BG_CLOCK_MAP = 7;        // BG3 map base (= clock_start.bin or clock_view.bin)

/** 1:1 STRICT decomp `LoadCompressedSpriteSheet(GFXTAG_WALL_CLOCK_HAND=0x1000)` +
 *  `LoadSpritePalette(PALTAG_WALL_CLOCK_HAND)`. Tag system honors
 *  gReservedSpriteTileCount → allocated STRICTLY after the player tiles. */
const TAG_WALL_CLOCK_HAND_GFX = 'WALL_CLOCK_HAND_GFX';
const TAG_WALL_CLOCK_HAND_PAL = 'WALL_CLOCK_HAND_PAL';
/** Module-level vars: tileStart + palSlot dynamically allocated by LoadSpriteSheet/
 *  LoadSpritePalette. Before: hardcoded offset 0 → overwrote the player tiles. */
let _wallClockHandTileStart = -1;
let _wallClockHandPalSlot = -1;

/** Hand sprite frame layout (= hand.png 64×144 4bpp):
 *  - Tiles 0..63   = minute hand (64×64 = 8×8 tiles)
 *  - Tiles 64..127 = hour hand (64×64)
 *  - Tiles 128..131, 136..139 = AM indicator (16×16 = 2×2 tiles, row-major)
 *  - Tiles 132..135, 140..143 = PM indicator (16×16) */
const TILE_MINUTE_HAND_START = 0;
const TILE_HOUR_HAND_START = 64;
const TILE_AM_INDICATOR_START = 128;
const TILE_PM_INDICATOR_START = 132;

// ─── sClockHandCoords table 1:1 decomp (wallclock.c:257-619) ───────────────
// 360 entries (= 1 per degree). Mapping angle → sprite pivot offset [s8, s8].
// Extracted via scripts/extract one-time from decomp source.
const sClockHandCoords: ReadonlyArray<readonly [number, number]> = [
  [0, -24], [1, -25], [1, -25], [2, -25], [2, -25], [2, -25], [3, -24], [3, -25],
  [4, -25], [4, -25], [4, -25], [5, -25], [5, -25], [6, -24], [6, -24], [6, -24],
  [7, -24], [7, -24], [7, -24], [8, -24], [8, -24], [9, -24], [9, -24], [10, -23],
  [10, -23], [11, -22], [11, -22], [11, -22], [12, -22], [12, -21], [13, -21], [13, -21],
  [13, -21], [14, -21], [14, -21], [14, -20], [14, -20], [15, -20], [15, -19], [16, -19],
  [16, -19], [16, -19], [16, -18], [16, -18], [17, -18], [17, -17], [17, -17], [18, -17],
  [18, -17], [18, -16], [18, -16], [19, -16], [19, -15], [19, -15], [20, -15], [20, -14],
  [20, -14], [20, -13], [20, -13], [21, -13], [21, -13], [21, -12], [22, -12], [22, -12],
  [22, -11], [22, -11], [22, -10], [23, -10], [23, -9], [23, -9], [23, -9], [23, -9],
  [23, -8], [23, -8], [23, -7], [23, -7], [23, -6], [24, -6], [24, -6], [25, -5],
  [25, -5], [24, -4], [25, -4], [24, -3], [25, -3], [25, -3], [25, -2], [25, -2],
  [24, -1], [25, -1], [24, 0], [24, 0], [24, 0], [24, 1], [24, 1], [25, 2],
  [24, 2], [25, 2], [24, 3], [24, 3], [25, 4], [24, 4], [24, 5], [24, 5],
  [24, 5], [24, 6], [23, 6], [23, 6], [23, 7], [23, 8], [23, 8], [23, 8],
  [23, 9], [23, 9], [23, 10], [22, 10], [22, 10], [22, 11], [22, 11], [22, 11],
  [22, 12], [21, 12], [21, 12], [21, 13], [20, 13], [20, 13], [19, 13], [19, 13],
  [19, 14], [19, 14], [19, 15], [19, 15], [18, 15], [18, 16], [17, 16], [17, 16],
  [17, 17], [17, 17], [16, 17], [16, 18], [16, 18], [15, 18], [14, 18], [15, 19],
  [14, 19], [14, 19], [13, 19], [13, 20], [13, 20], [13, 20], [12, 20], [12, 20],
  [12, 21], [11, 21], [11, 21], [11, 21], [10, 21], [10, 22], [10, 22], [9, 22],
  [9, 22], [8, 22], [7, 22], [7, 23], [7, 23], [6, 23], [6, 23], [5, 23],
  [5, 23], [5, 24], [4, 24], [4, 24], [4, 24], [3, 24], [2, 24], [2, 24],
  [1, 24], [1, 24], [0, 24], [0, 24], [-1, 23], [0, 24], [0, 24], [-1, 24],
  [-1, 24], [-2, 24], [-2, 24], [-3, 24], [-3, 24], [-4, 24], [-4, 24], [-5, 24],
  [-5, 23], [-5, 23], [-6, 23], [-6, 23], [-7, 23], [-7, 23], [-7, 23], [-8, 23],
  [-8, 22], [-9, 22], [-9, 22], [-10, 22], [-10, 22], [-10, 21], [-11, 21], [-11, 21],
  [-11, 21], [-11, 20], [-12, 20], [-12, 20], [-13, 20], [-13, 20], [-13, 19], [-14, 19],
  [-14, 19], [-14, 19], [-14, 18], [-15, 18], [-15, 18], [-15, 17], [-16, 17], [-16, 17],
  [-17, 17], [-17, 16], [-17, 16], [-18, 16], [-17, 15], [-18, 15], [-18, 15], [-19, 15],
  [-19, 14], [-19, 14], [-19, 13], [-19, 13], [-20, 13], [-20, 12], [-20, 12], [-21, 12],
  [-21, 12], [-21, 11], [-21, 11], [-21, 10], [-21, 10], [-21, 9], [-22, 9], [-22, 9],
  [-22, 8], [-22, 8], [-22, 7], [-23, 7], [-23, 7], [-23, 6], [-23, 6], [-23, 5],
  [-24, 5], [-23, 4], [-23, 4], [-24, 4], [-24, 4], [-24, 3], [-24, 3], [-24, 2],
  [-24, 2], [-24, 1], [-24, 1], [-24, 1], [-24, 0], [-25, 0], [-24, -1], [-25, -1],
  [-24, -1], [-24, -2], [-24, -2], [-24, -3], [-24, -3], [-24, -4], [-24, -4], [-24, -4],
  [-24, -5], [-24, -5], [-24, -6], [-24, -6], [-23, -6], [-23, -7], [-23, -7], [-23, -8],
  [-23, -8], [-23, -9], [-23, -9], [-22, -9], [-22, -9], [-22, -10], [-22, -10], [-21, -10],
  [-21, -11], [-22, -11], [-22, -12], [-21, -12], [-21, -13], [-21, -13], [-20, -13], [-21, -14],
  [-20, -14], [-20, -14], [-19, -14], [-19, -15], [-19, -15], [-18, -16], [-18, -16], [-18, -16],
  [-18, -17], [-18, -17], [-17, -17], [-17, -18], [-17, -18], [-16, -18], [-16, -18], [-16, -19],
  [-16, -19], [-15, -19], [-15, -19], [-15, -20], [-14, -20], [-14, -20], [-14, -21], [-13, -21],
  [-13, -21], [-13, -21], [-12, -21], [-12, -22], [-11, -22], [-11, -22], [-11, -22], [-10, -22],
  [-10, -22], [-9, -22], [-9, -23], [-9, -23], [-8, -23], [-8, -23], [-7, -23], [-7, -23],
  [-7, -24], [-6, -24], [-6, -24], [-5, -24], [-5, -24], [-4, -24], [-4, -24], [-4, -24],
  [-4, -25], [-3, -25], [-2, -25], [-2, -24], [-2, -24], [-1, -25], [-1, -25], [0, -25],
];

// ─── Trig helpers Sin2/Cos2 → 1:1 mirror `src/game/trig.ts` (= trig.c) ───────
// The old local code used `Math.round(Math.sin/cos)` = NOT 1:1 (the decomp's
// gSineDegreeTable TRUNCATES, diverges at 4 angles; and Cos2 = Sin2(+90)).
// Consolidated on the mirror (dup Sin2/Cos2 flagged by check-duplicate-helpers).
import { Sin2, Cos2 } from '../include/trig';

// ─── State module-level (= encapsulates gTasks[taskId].data fields) ─────────

type Mode = 'SET' | 'VIEW';

interface WallClockAssets {
  clockTiles: Uint8Array;        // clock.png raw 4bpp tiles (= BG3 tile data)
  startTilemap: Uint16Array;     // clock_start.bin (= mode SET BG3 layout)
  viewTilemap: Uint16Array;      // clock_view.bin (= mode VIEW BG3 layout)
  handTiles: Uint8Array;         // hand.png raw 4bpp (= OBJ VRAM)
  malePalette: Uint16Array;      // male.pal 16c (= BG palette 0)
  femalePalette: Uint16Array;    // female.pal 16c
  textPromptPal: Uint16Array;    // text_prompt.pal 4c (= BG palette 12 for "Confirm"/"Cancel")
  messageBoxPalette: Uint16Array; // gMessageBox_Pal 16c (= BG palette 14 for WIN_MSG)
}

/** Module-level state. Reset on each OpenWallClock call.
 *  data fields map to wallclock.c task->data[N] :
 *    tMinuteHandAngle = data[0]   tHourHandAngle = data[1]
 *    tHours = data[2]             tMinutes = data[3]
 *    tMoveDir = data[4]           tPeriod = data[5]
 *    tMoveSpeed = data[6] */
interface WallClockState {
  mode: Mode;
  taskId: number;
  spriteIds: { minute: number; hour: number; am: number; pm: number };
  assets: WallClockAssets | null;
  // Task data fields (= gTasks[taskId].data[*])
  minuteHandAngle: number;
  hourHandAngle: number;
  hours: number;
  minutes: number;
  moveDir: number;
  period: number;
  moveSpeed: number;
  // Sprite data fields (= gSprites[id].data[1] for AM/PM indicators)
  amAngle: number;
  pmAngle: number;
  // Phase tracking
  phase: 'idle' | 'init' | 'open' | 'closing';
  initState: number;
  graphicsLoaded: boolean;
  graphicsLoading: boolean;
  // C5 fix: gSprites size snapshot BEFORE open, to destroy at close ALL
  // the sprites created by the WallClock UI (= not just the 4 tracked in
  // spriteIds, but also all sprites created indirectly via task
  // anim handlers etc.).
  preOpenSpriteIds: number[];
}

const _state: WallClockState = {
  mode: 'VIEW',
  taskId: -1,
  spriteIds: { minute: -1, hour: -1, am: -1, pm: -1 },
  assets: null,
  minuteHandAngle: 0,
  hourHandAngle: 0,
  hours: 10,
  minutes: 0,
  moveDir: MOVE_NONE,
  period: PERIOD_AM,
  moveSpeed: 0,
  amAngle: 0,
  pmAngle: 0,
  phase: 'idle',
  initState: 0,
  graphicsLoaded: false,
  graphicsLoading: false,
  preOpenSpriteIds: [],
};

let _assetsCache: WallClockAssets | null = null;
let _assetsLoading: Promise<WallClockAssets> | null = null;
let _msgWid = -1;
let _labelWid = -1;

// ─── Helpers 1:1 decomp (wallclock.c:902-1019) ──────────────────────────────

/** 1:1 decomp `static u8 CalcMinHandDelta(u16 speed)` (wallclock.c:902-912). */
function CalcMinHandDelta(speed: number): number {
  if (speed > 60) return 6;
  if (speed > 30) return 3;
  if (speed > 10) return 2;
  return 1;
}

/** 1:1 decomp `static u16 CalcNewMinHandAngle(u16 angle, u8 direction, u8 speed)`
 *  (wallclock.c:914-933). */
function CalcNewMinHandAngle(angle: number, direction: number, speed: number): number {
  const delta = CalcMinHandDelta(speed);
  switch (direction) {
    case MOVE_BACKWARD:
      if (angle) angle -= delta;
      else angle = 360 - delta;
      break;
    case MOVE_FORWARD:
      if (angle < 360 - delta) angle += delta;
      else angle = 0;
      break;
  }
  return angle;
}

/** 1:1 decomp `static bool32 AdvanceClock(u8 taskId, u8 direction)`
 *  (wallclock.c:935-975). Advance hours/minutes + update period on hour wrap. */
function AdvanceClock(direction: number): boolean {
  switch (direction) {
    case MOVE_BACKWARD:
      if (_state.minutes > 0) {
        _state.minutes--;
      } else {
        _state.minutes = 59;
        if (_state.hours > 0) _state.hours--;
        else _state.hours = 23;
        UpdateClockPeriod(direction);
      }
      break;
    case MOVE_FORWARD:
      if (_state.minutes < 59) {
        _state.minutes++;
      } else {
        _state.minutes = 0;
        if (_state.hours < 23) _state.hours++;
        else _state.hours = 0;
        UpdateClockPeriod(direction);
      }
      break;
  }
  return false;
}

/** 1:1 decomp `static void UpdateClockPeriod(u8 taskId, u8 direction)`
 *  (wallclock.c:977-1005). Switch AM/PM at hour 0/12 boundaries. */
function UpdateClockPeriod(direction: number): void {
  const hours = _state.hours;
  switch (direction) {
    case MOVE_BACKWARD:
      switch (hours) {
        case 11: _state.period = PERIOD_AM; break;
        case 23: _state.period = PERIOD_PM; break;
      }
      break;
    case MOVE_FORWARD:
      switch (hours) {
        case 0:  _state.period = PERIOD_AM; break;
        case 12: _state.period = PERIOD_PM; break;
      }
      break;
  }
}

/** 1:1 decomp `static void InitClockWithRtc(u8 taskId)` (wallclock.c:1007-1019).
 *  Init hours/minutes/angles/period from current RTC local time. */
function InitClockWithRtc(): void {
  RtcCalcLocalTime();
  _state.hours = gLocalTime.hours;
  _state.minutes = gLocalTime.minutes;
  _state.minuteHandAngle = _state.minutes * 6;
  _state.hourHandAngle = (_state.hours % 12) * 30 + Math.floor(_state.minutes / 10) * 5;
  _state.period = gLocalTime.hours < 12 ? PERIOD_AM : PERIOD_PM;
}

// ─── Asset loader ───────────────────────────────────────────────────────────

/** Async fetch of all the necessary assets. Cache via `_assetsCache` singleton.
 *
 *  1:1 decomp pattern: `loadTileBin` loads the `.4bpp.bin` pre-extracted by
 *  `scripts/extract-all-tile-bins.mjs` (= 1:1 reproduction of the gbagfx pipeline
 *  which inverts the pixel values for grayscale PNGs colorType=0 → white bg
 *  becomes idx 0 transparent). Cf. extract-png-indexed-tiles.mjs:84:
 *    if (colorType === 0) invertColors = true; → idx = 15 - rawValue;
 *
 *  For hand.png (= 4-bit grayscale without PLTE), the .4bpp.bin already has the
 *  indices correctly inverted. For clock.png (= 4-bit indexed with PLTE),
 *  the indices are preserved via raw IDAT parse. */
async function _loadAssets(): Promise<WallClockAssets> {
  if (_assetsCache) return _assetsCache;
  if (_assetsLoading) return _assetsLoading;
  _assetsLoading = (async () => {
    const [clockTiles, handTiles, startTmap, viewTmap, malePal, femalePal, textPromptPal, messageBoxPng] = await Promise.all([
      loadTileBin('/decomp/em/wallclock/clock.png', 4),
      loadTileBin('/decomp/em/wallclock/hand.png', 4),
      loadTilemapBin('/decomp/em/wallclock/clock_start.bin'),
      loadTilemapBin('/decomp/em/wallclock/clock_view.bin'),
      loadGbaPal('/decomp/em/wallclock/male.pal'),
      loadGbaPal('/decomp/em/wallclock/female.pal'),
      loadGbaPal('/decomp/em/wallclock/text_prompt.pal'),
      // gMessageBox_Pal direct load (= palette 14 textbox for WIN_MSG text
      // rendering). We load the palette PNG directly to bypass
      // `GetOverworldTextboxPalettePtr()` which depends on the `assetCache` module
      // state (= HMR-fragile: multiple instances depending on dynamic vs
      // static import). More robust = load it ourselves.
      loadIndexedPngStrict('/decomp/em/text_window/message_box.png', 4),
      // Side-effect: prefill assetCache for `LoadUserWindowBorderGfx` (= it
      // reads `gMessageBox_Gfx` from assetCache to draw the std frame border
      // tiles). We keep the preload for compat.
      preloadTextWindowFrames(),
    ]);
    _assetsCache = {
      clockTiles,
      handTiles,
      startTilemap: startTmap,
      viewTilemap: viewTmap,
      malePalette: malePal,
      femalePalette: femalePal,
      textPromptPal: textPromptPal,
      messageBoxPalette: messageBoxPng.palette,
    };
    return _assetsCache;
  })();
  return _assetsLoading;
}

// ─── BG layers init 1:1 decomp `InitBgsFromTemplates` + `LoadWallClockGraphics` ─

/** 1:1 decomp `LoadWallClockGraphics` (wallclock.c:628-669):
 *    - Clear DISPCNT/BGnCNT/PLTT/OAM/VRAM
 *    - LZ77UnCompVram(gWallClock_Gfx, VRAM) → load BG tiles into VRAM
 *    - LoadPalette(male/female_Pal, BG_PLTT_ID(0))
 *    - LoadPalette(text_prompt_Pal, BG_PLTT_ID(12))
 *    - InitBgsFromTemplates + InitWindows
 *    - LoadCompressedSpriteSheet(sSpriteSheet_ClockHand) → OBJ VRAM
 *    - LoadSpritePalettes(sSpritePalettes_Clock) → OBJ palette */
function LoadWallClockGraphics(rt: DecompRuntime): void {
  // ⚠️ PRE-EXISTING DEVIATION (band-aid), NOT strict 1:1: wall_clock.c
  // (:645-657) does `DmaClear OAM + DmaClear PLTT + ResetBgsAndClearDma3 +
  // InitBgsFromTemplates`, WITHOUT clearing VRAM. Our port adds a full clear
  // (DISPCNT/BGCNT + VRAM); we reuse the shared fn for dedup. Fidelity debt
  // traced (the extra VRAM clear is the deviation to examine).
  ResetVramOamAndBgCntRegs();

  if (!_assetsCache) {
    console.warn('[wallclock] LoadWallClockGraphics: assets not loaded');
    return;
  }
  const assets = _assetsCache;

  // 1:1 decomp `LZ77UnCompVram(gWallClock_Gfx, VRAM)`:
  // Load clock.png tiles in BG3 char base (= VRAM offset 0x0000).
  const clockCharOff = BG_CLOCK_CHAR * 0x4000;
  rt.gba.vram.set(assets.clockTiles, clockCharOff);

  // 1:1 STRICT decomp wallclock.c:649-652:
  //   if (gSpecialVar_0x8004 == MALE)
  //       LoadPalette(gWallClockMale_Pal, BG_PLTT_ID(0), PLTT_SIZE_4BPP);
  //   else
  //       LoadPalette(gWallClockFemale_Pal, BG_PLTT_ID(0), PLTT_SIZE_4BPP);
  //
  // VAR_0x8004 is set by the SCRIPT caller BEFORE special StartWallClock /
  // Special_ViewWallClock:
  //   LittlerootTown_BrendansHouse_2F_EventScript_WallClock : setvar VAR_0x8004, MALE
  //   LittlerootTown_MaysHouse_2F_EventScript_WallClock : setvar VAR_0x8004, FEMALE
  // So the clock at Brendan's = male palette, at May's = female palette,
  // INDEPENDENTLY of the player's gender (= user-flag: at May's we see
  // May's clock, not ours).
  const var8004 = VarGet('VAR_0x8004');
  const isFemale = var8004 === FEMALE;
  const bgPal = isFemale ? assets.femalePalette : assets.malePalette;
  LoadPalette(bgPal, BG_PLTT_ID(0), 32);  // 16 colors × 2 bytes = 32

  // 1:1 decomp `LoadPalette(sTextPrompt_Pal, BG_PLTT_ID(12), PLTT_SIZEOF(4))`:
  // 4 colors (= small palette for label window).
  LoadPalette(assets.textPromptPal, BG_PLTT_ID(12), 32);

  // 1:1 decomp `LoadPalette(GetOverworldTextboxPalettePtr(), BG_PLTT_ID(14), PLTT_SIZE_4BPP)`:
  // palette for text rendering in WIN_MSG (= "Is this the correct time?" in SET mode).
  // We use assets.messageBoxPalette directly (= loaded via loadIndexedPngStrict)
  // instead of GetOverworldTextboxPalettePtr(), which depends on the assetCache module state.
  LoadPalette(assets.messageBoxPalette, BG_PLTT_ID(14), 32);

  // Setup BG templates (= sBgTemplates 1:1 decomp wallclock.c:111-131).
  // BG0 char=2 map=31 priority=0  → text windows
  // BG2 char=1 map=8  priority=1  → label window bg
  // BG3 char=0 map=7  priority=2  → wallclock background
  const bg0c = rt.gba.bg(0).config;
  bg0c.charBaseIndex = BG_TEXT_CHAR; bg0c.mapBaseIndex = BG_TEXT_MAP;
  bg0c.screenSize = 0; bg0c.paletteMode = 0; bg0c.priority = 0; bg0c.visible = true;
  bg0c.hofs = 0; bg0c.vofs = 0;
  const bg2c = rt.gba.bg(2).config;
  bg2c.charBaseIndex = BG_LABEL_CHAR; bg2c.mapBaseIndex = BG_LABEL_MAP;
  bg2c.screenSize = 0; bg2c.paletteMode = 0; bg2c.priority = 1; bg2c.visible = true;
  bg2c.hofs = 0; bg2c.vofs = 0;
  const bg3c = rt.gba.bg(3).config;
  bg3c.charBaseIndex = BG_CLOCK_CHAR; bg3c.mapBaseIndex = BG_CLOCK_MAP;
  bg3c.screenSize = 0; bg3c.paletteMode = 0; bg3c.priority = 2; bg3c.visible = true;
  bg3c.hofs = 0; bg3c.vofs = 0;
  rt.gba.bg(1).config.visible = false;

  // 1:1 STRICT decomp `LoadCompressedSpriteSheet(GFXTAG_WALL_CLOCK_HAND)` +
  // `LoadSpritePalette(PALTAG_WALL_CLOCK_HAND)`. Tag system honors
  // gReservedSpriteTileCount → allocated STRICTLY after the player tiles.
  _wallClockHandTileStart = LoadSpriteSheet({
    data: assets.handTiles,
    size: assets.handTiles.length,
    tag: TAG_WALL_CLOCK_HAND_GFX,
  });
  _wallClockHandPalSlot = LoadSpritePalette({ data: bgPal, tag: TAG_WALL_CLOCK_HAND_PAL });

  // Init windows (= sWindowTemplates wallclock-data.ts).
  const wins: WindowTemplate[] = [
    { bg: 0, tilemapLeft: 3, tilemapTop: 17, width: 24, height: 2, paletteNum: 14, baseBlock: 512 },
    { bg: 2, tilemapLeft: 24, tilemapTop: 16, width: 6, height: 2, paletteNum: 12, baseBlock: 560 },
  ];
  const ids = InitWindows(wins);
  _msgWid = ids[0];
  _labelWid = ids[1];

  // 1:1 decomp `LoadUserWindowBorderGfx(0, 0x250, BG_PLTT_ID(13))` (wallclock.c:660):
  // loads the std frame border tiles at tile 0x250 on BG0 char base + palette 13.
  // Used by `DrawStdFrameWithCustomTileAndPalette` in Task_SetClock_AskConfirm.
  LoadUserWindowBorderGfx(0, STD_FRAME_TILE, STD_FRAME_PAL * 16);

  // DISPCNT: OBJ_ON | OBJ_1D_MAP | BG0/2/3.
  rt.SetGpuReg(0x00, 0x1000 | 0x40 | 0x100 | 0x400 | 0x800);
  rt.SetGpuReg(0x50, 0);  // BLDCNT = 0
  rt.SetGpuReg(0x52, 0);  // BLDALPHA = 0
  rt.SetGpuReg(0x54, 0);  // BLDY = 0
  ShowBg(0); ShowBg(2); ShowBg(3); HideBg(1);

  ResetPaletteFade();
  ResetTasks();
  ResetSpriteData();
}

/** Load tilemap clock_start.bin (mode SET) or clock_view.bin (mode VIEW) into BG3 map. */
function _loadClockTilemap(rt: DecompRuntime, mode: Mode): void {
  if (!_assetsCache) return;
  const src = mode === 'SET' ? _assetsCache.startTilemap : _assetsCache.viewTilemap;
  // BG3 map base 7 = VRAM offset 7 * 0x800 = 0x3800.
  const mapOff = BG_CLOCK_MAP * 0x800;
  // Decomp tilemap is 32×20 = 640 u16 entries (= 1280 bytes).
  // Map dest 32×32 (= 1024 u16). Copy 32×20 directly, leave last 12 rows = 0.
  const dst = new Uint16Array(rt.gba.vram.buffer, mapOff, 32 * 32);
  for (let i = 0; i < src.length && i < dst.length; i++) {
    dst[i] = src[i];
  }
}

// ─── Sprite spawn (= CB2_StartWallClock / CB2_ViewWallClock body) ──────────

/** Create 4 sprites at center (120, 80):
 *   - MinuteHand 64×64 affineMode=ST_OAM_AFFINE_NORMAL matrixNum=0 priority=1
 *   - HourHand 64×64 affineMode=ST_OAM_AFFINE_NORMAL matrixNum=1 priority=0
 *   - PMIndicator 16×16 priority=3 (behind the dial) sAngle=45 (SET) or angle1 (VIEW)
 *   - AMIndicator 16×16 priority=3 (behind the dial) sAngle=90 (SET) or angle2 (VIEW) */
function _spawnHandSprites(rt: DecompRuntime, amInitAngle: number, pmInitAngle: number): void {
  // Minute hand (64×64 = shape 0 size 3).
  const minuteSpr = rt.CreateSpriteAtOam({
    x: 120, y: 80, shape: 0, size: 3,
    tileId: _wallClockHandTileStart + TILE_MINUTE_HAND_START,
    paletteBank: _wallClockHandPalSlot, priority: 1,
    affineMode: 1,  // ST_OAM_AFFINE_NORMAL
  });
  _state.spriteIds.minute = minuteSpr.spriteId;
  const minuteSprObj = rt.gSprites[minuteSpr.spriteId];
  if (minuteSprObj) {
    minuteSprObj.matrixNum = 0;
    minuteSprObj.affineMode = 1;
  }

  // Hour hand (64×64).
  const hourSpr = rt.CreateSpriteAtOam({
    x: 120, y: 80, shape: 0, size: 3,
    tileId: _wallClockHandTileStart + TILE_HOUR_HAND_START,
    paletteBank: _wallClockHandPalSlot, priority: 0,
    affineMode: 1,
  });
  _state.spriteIds.hour = hourSpr.spriteId;
  const hourSprObj = rt.gSprites[hourSpr.spriteId];
  if (hourSprObj) {
    hourSprObj.matrixNum = 1;
    hourSprObj.affineMode = 1;
  }

  // PM indicator (16×16 = shape 0 size 1). 1:1 decomp `sOam_PeriodIndicator.priority = 3`
  // (wallclock.c:210) = OBJ BEHIND BG 0/1/2 (including the dial BG3 priority 2) → the INACTIVE
  // indicator (on the opaque dial) is masked by the compositor; the ACTIVE one slides to the
  // transparent window at the bottom (AM/PM box) → visible. THIS is the 1:1 masking mechanism (not an invisible).
  const pmSpr = rt.CreateSpriteAtOam({
    x: 120, y: 80, shape: 0, size: 1,
    tileId: _wallClockHandTileStart + TILE_PM_INDICATOR_START,
    paletteBank: _wallClockHandPalSlot, priority: 3,
    affineMode: 0,
  });
  _state.spriteIds.pm = pmSpr.spriteId;
  _state.pmAngle = pmInitAngle;

  // AM indicator (16×16). priority 3 = same (behind the dial).
  const amSpr = rt.CreateSpriteAtOam({
    x: 120, y: 80, shape: 0, size: 1,
    tileId: _wallClockHandTileStart + TILE_AM_INDICATOR_START,
    paletteBank: _wallClockHandPalSlot, priority: 3,
    affineMode: 0,
  });
  _state.spriteIds.am = amSpr.spriteId;
  _state.amAngle = amInitAngle;
}

// ─── Sprite callbacks (= 1:1 decomp wallclock.c:1021-1101) ──────────────────

/** 1:1 decomp `SpriteCB_MinuteHand` (wallclock.c:1021-1039).
 *  Apply rotation matrix matrixNum=0 + offset sprite.x2/y2 from sClockHandCoords. */
function SpriteCB_MinuteHand(rt: DecompRuntime): void {
  const sprId = _state.spriteIds.minute;
  if (sprId < 0) return;
  const sprite = rt.gSprites[sprId];
  if (!sprite) return;
  const angle = _state.minuteHandAngle & 0x1FF;  // mask to 0..511 just in case
  const safeAngle = angle % 360;
  const sin = Math.trunc(Sin2(safeAngle) / 16);
  const cos = Math.trunc(Cos2(safeAngle) / 16);
  SetOamMatrix(rt.gba, 0, cos, sin, -sin, cos);
  const coord = sClockHandCoords[safeAngle];
  sprite.x2 = coord[0];
  sprite.y2 = coord[1];
}

/** 1:1 decomp `SpriteCB_HourHand` (wallclock.c:1041-1059). matrixNum=1. */
function SpriteCB_HourHand(rt: DecompRuntime): void {
  const sprId = _state.spriteIds.hour;
  if (sprId < 0) return;
  const sprite = rt.gSprites[sprId];
  if (!sprite) return;
  const safeAngle = _state.hourHandAngle % 360;
  const sin = Math.trunc(Sin2(safeAngle) / 16);
  const cos = Math.trunc(Cos2(safeAngle) / 16);
  SetOamMatrix(rt.gba, 1, cos, sin, -sin, cos);
  const coord = sClockHandCoords[safeAngle];
  sprite.x2 = coord[0];
  sprite.y2 = coord[1];
}

/** 1:1 STRICT decomp `SpriteCB_PMIndicator` (wallclock.c:1063-1081).
 *  BOTH AM/PM indicators ALWAYS stay visible and slide to target angles
 *  depending on the period (the active one is highlighted). (Deviation "hide the
 *  unused one" removed 2026-06-27 — user: "back then we saw both".) */
function SpriteCB_PMIndicator(rt: DecompRuntime): void {
  const sprId = _state.spriteIds.pm;
  if (sprId < 0) return;
  const sprite = rt.gSprites[sprId];
  if (!sprite) return;
  if (_state.period !== PERIOD_AM) {
    if (_state.pmAngle >= 60 && _state.pmAngle < 90) _state.pmAngle += 5;
    if (_state.pmAngle < 60) _state.pmAngle++;
  } else {
    if (_state.pmAngle >= 46 && _state.pmAngle < 76) _state.pmAngle -= 5;
    if (_state.pmAngle > 75) _state.pmAngle--;
  }
  sprite.x2 = Math.trunc(Cos2(_state.pmAngle) * 30 / 0x1000);
  sprite.y2 = Math.trunc(Sin2(_state.pmAngle) * 30 / 0x1000);
}

/** 1:1 STRICT decomp `SpriteCB_AMIndicator` (wallclock.c:1083-1101).
 *  Always visible (deviation "hide the unused one" removed 2026-06-27). */
function SpriteCB_AMIndicator(rt: DecompRuntime): void {
  const sprId = _state.spriteIds.am;
  if (sprId < 0) return;
  const sprite = rt.gSprites[sprId];
  if (!sprite) return;
  if (_state.period !== PERIOD_AM) {
    if (_state.amAngle >= 105 && _state.amAngle < 135) _state.amAngle += 5;
    if (_state.amAngle < 105) _state.amAngle++;
  } else {
    if (_state.amAngle >= 91 && _state.amAngle < 121) _state.amAngle -= 5;
    if (_state.amAngle > 120) _state.amAngle--;
  }
  sprite.x2 = Math.trunc(Cos2(_state.amAngle) * 30 / 0x1000);
  sprite.y2 = Math.trunc(Sin2(_state.amAngle) * 30 / 0x1000);
}

// ─── State machine tasks 1:1 decomp ─────────────────────────────────────────

/** Anti-cycle bridge to `scrcmd.SignalWaitState` (set on globalThis by scrcmd.ts).
 *  `StartWallClock` / `Special_ViewWallClock` are `def_special … waitstate=1` (specials.inc:173-174)
 *  → the compiled `special` emits an IMPLICIT `waitstate` opcode right after (asm/macros/event.inc:284).
 *  Like ALL the waitstate=1 overlays of the port (region-map.ts:282, player_pc.ts:2044), closing
 *  the clock MUST release this waitstate by emitting SignalWaitState — otherwise the script stays frozen
 *  on the `waitstate` opcode (the overlayPoll of special_flows only waits for the close, not
 *  to release the waitstate). Historically the clock relied on a STALE `_waitStateSignaled=true`
 *  left by an earlier flow; the purge of the latch at `ScrCmd_dofieldeffect` (commit 1682a5844,
 *  scrcmd.ts:1274, the Cut/Strength CS fix) removed this residue → FREEZE at the clock on new game.
 *  Static import of scrcmd forbidden (pulls the whole byte-VM into the eval subtree → TDZ boot,
 *  cf. region-map.ts:43-45). */
function SignalWaitState(): void {
  ((globalThis as Record<string, unknown>).__SignalWaitState as (() => void) | undefined)?.();
}

/** 1:1 decomp `Task_SetClock_WaitFadeIn` (wallclock.c:785-791). */
function Task_SetClock_WaitFadeIn(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  task.func = Task_SetClock_HandleInput;
}

/** 1:1 decomp `Task_SetClock_HandleInput` (wallclock.c:793-831).
 *  Wait until the minute hand angle is aligned %6, then poll keys. A button →
 *  transition to AskConfirm dialog. */
function Task_SetClock_HandleInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (_state.minuteHandAngle % 6) {
    _state.minuteHandAngle = CalcNewMinHandAngle(_state.minuteHandAngle, _state.moveDir, _state.moveSpeed);
  } else {
    _state.minuteHandAngle = _state.minutes * 6;
    _state.hourHandAngle = (_state.hours % 12) * 30 + Math.floor(_state.minutes / 10) * 5;
    const newKeys = rt.gMain.newKeys;
    const heldKeys = rt.gMain.heldKeys;
    if (newKeys & A_BUTTON) {
      // 1:1 decomp wallclock.c:803-806:
      //   if (JOY_NEW(A_BUTTON)) gTasks[taskId].func = Task_SetClock_AskConfirm;
      task.func = Task_SetClock_AskConfirm;
    } else {
      _state.moveDir = MOVE_NONE;
      if (heldKeys & DPAD_LEFT) _state.moveDir = MOVE_BACKWARD;
      if (heldKeys & DPAD_RIGHT) _state.moveDir = MOVE_FORWARD;
      if (_state.moveDir !== MOVE_NONE) {
        if (_state.moveSpeed < 0xFF) _state.moveSpeed++;
        _state.minuteHandAngle = CalcNewMinHandAngle(_state.minuteHandAngle, _state.moveDir, _state.moveSpeed);
        AdvanceClock(_state.moveDir);
      } else {
        _state.moveSpeed = 0;
      }
    }
  }
}

/** 1:1 decomp `Task_SetClock_AskConfirm` (wallclock.c:833-841).
 *  Draw std frame + "Is this the correct time?" + create YesNo menu. */
function Task_SetClock_AskConfirm(task: DecompTask): void {
  // 1:1 decomp:
  //   DrawStdFrameWithCustomTileAndPalette(WIN_MSG, FALSE, 0x250, 0x0d);
  //   AddTextPrinterParameterized(WIN_MSG, FONT_NORMAL, gText_IsThisTheCorrectTime, 0, 1, 0, NULL);
  //   PutWindowTilemap(WIN_MSG);
  //   ScheduleBgCopyTilemapToVram(0);
  //   CreateYesNoMenu(&sWindowTemplate_ConfirmYesNo, 0x250, 0x0d, 1);
  //   gTasks[taskId].func = Task_SetClock_HandleConfirmInput;
  if (_msgWid < 0) return;
  DrawStdFrameWithCustomTileAndPalette(_msgWid, false, STD_FRAME_TILE, STD_FRAME_PAL);
  const msgStr = getString('gText_IsThisTheCorrectTime') || "Is this the correct time?";
  AddTextPrinterParameterized3(
    _msgWid, FONT_NORMAL, 0, 1,
    [1, 2, 3],  // [bgColor=1 fill, fgColor=2 white, shadowColor=3 gray]
    255,  // TEXT_SKIP_DRAW = sync
    msgStr,
  );
  PutWindowTilemap(_msgWid);
  CopyWindowToVram(_msgWid, 3);
  // CreateYesNoMenu: sWindowTemplate_ConfirmYesNo = bg=0 (24,9) 5×4
  // paletteNum=14 baseBlock=572. initialCursorPos=1 (= "NO" default).
  const yesNoTemplate: WindowTemplate = {
    bg: 0, tilemapLeft: 24, tilemapTop: 9, width: 5, height: 4,
    paletteNum: 14, baseBlock: 572,
  };
  CreateYesNoMenu(yesNoTemplate, STD_FRAME_TILE, STD_FRAME_PAL, 1);
  task.func = Task_SetClock_HandleConfirmInput;
}

/** 1:1 decomp `Task_SetClock_HandleConfirmInput` (wallclock.c:843-859).
 *  Process YesNo input: YES → Confirmed; NO/B → back to HandleInput. */
function Task_SetClock_HandleConfirmInput(task: DecompTask): void {
  const result = Menu_ProcessInputNoWrapClearOnChoose();
  switch (result) {
    case 0:  // YES
      PlaySE(5);  // SE_SELECT
      task.func = Task_SetClock_Confirmed;
      break;
    case 1:  // NO
    case -1:  // MENU_B_PRESSED
      PlaySE(5);  // SE_SELECT
      // 1:1 decomp:
      //   ClearStdWindowAndFrameToTransparent(WIN_MSG, FALSE);
      //   ClearWindowTilemap(WIN_MSG);
      //   gTasks[taskId].func = Task_SetClock_HandleInput;
      if (_msgWid >= 0) {
        ClearStdWindowAndFrame(_msgWid, false);
        ClearWindowTilemap(_msgWid);
      }
      task.func = Task_SetClock_HandleInput;
      break;
  }
}

/** 1:1 decomp `Task_SetClock_Confirmed` (wallclock.c:861-866). */
function Task_SetClock_Confirmed(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 decomp:
  //   RtcInitLocalTimeOffset(gTasks[taskId].tHours, gTasks[taskId].tMinutes);
  //   BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_BLACK);
  //   gTasks[taskId].func = Task_SetClock_Exit;
  RtcInitLocalTimeOffset(_state.hours, _state.minutes);
  FlagSet('FLAG_SYS_CLOCK_SET');
  // 1:1 decomp wallclock.c:861-866 Task_SetClock_Confirmed: no save here.
  // The decomp does ONLY RtcInitLocalTimeOffset + BeginNormalPaletteFade +
  // setMainCallback2. The SRAM save happens ONLY via START → SAVE
  // explicit by the player. (Before: `gameState.save()` here → random save
  // user-flag 2026-05-21).
  rt.BeginNormalPaletteFade('PALETTES_ALL', 0, 0, 16, 'RGB_BLACK');
  task.func = Task_SetClock_Exit;
}

/** 1:1 decomp `Task_SetClock_Exit` (wallclock.c:868-875).
 *  Wait fade complete then restore savedCallback. */
function Task_SetClock_Exit(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  _freeWallClock();
  const exitCb = rt.gMain.savedCallback;
  if (exitCb) rt.SetMainCallback2(exitCb);
  else rt.SetMainCallback2(null);
  rt.DestroyTask(task.taskId);
  // Releases the implicit `waitstate` that follows `special StartWallClock` (waitstate=1) — otherwise the
  // script stays frozen (cf. helper SignalWaitState above). Emitted AFTER restoring the callback field.
  SignalWaitState();
}

/** 1:1 decomp `Task_ViewClock_WaitFadeIn` (wallclock.c:877-881). */
function Task_ViewClock_WaitFadeIn(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  task.func = Task_ViewClock_HandleInput;
}

/** 1:1 decomp `Task_ViewClock_HandleInput` (wallclock.c:883-888).
 *  Re-init clock with RTC each frame (= live update), wait A/B press. */
function Task_ViewClock_HandleInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  InitClockWithRtc();
  if (rt.gMain.newKeys & (A_BUTTON | B_BUTTON)) {
    task.func = Task_ViewClock_FadeOut;
  }
}

/** 1:1 decomp `Task_ViewClock_FadeOut` (wallclock.c:890-894). */
function Task_ViewClock_FadeOut(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.BeginNormalPaletteFade('PALETTES_ALL', 0, 0, 16, 'RGB_BLACK');
  task.func = Task_ViewClock_Exit;
}

/** 1:1 decomp `Task_ViewClock_Exit` (wallclock.c:896-900). */
function Task_ViewClock_Exit(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  _freeWallClock();
  const exitCb = rt.gMain.savedCallback;
  if (exitCb) rt.SetMainCallback2(exitCb);
  else rt.SetMainCallback2(null);
  rt.DestroyTask(task.taskId);
  // Releases the implicit `waitstate` that follows `special Special_ViewWallClock` (waitstate=1) — same
  // mechanism as SET mode (CheckWallClock: `special … ; releaseall` stays blocked otherwise).
  SignalWaitState();
}

// ─── CB2 entry points (= 1:1 decomp CB2_StartWallClock + CB2_ViewWallClock) ─

/** 1:1 decomp `CB2_WallClock` (wallclock.c:776-783) main callback: run tasks,
 *  animate sprites, update palette fade. Our version: the runtime auto-ticks the
 *  task loop. But we must call the sprite callbacks manually each
 *  frame (= AnimateSprites in decomp call sprite.callback). */
export function CB2_WallClock(): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 decomp `RunTasks()` (wallclock.c:778). WITHOUT it the task state machine
  // (Task_*_WaitFadeIn → HandleInput → … → Exit) NEVER runs → we stay stuck
  // on WaitFadeIn, A/B never read, EXIT impossible. (The runtime does NOT auto-tick the
  // tasks; each CB2 calls RunTasks — cf. battle_main / main_menu / bag.)
  RunTasks();
  // Tick sprite callbacks (= 1:1 decomp AnimateSprites). Our runtime does not
  // dispatch callbacks by name automatically → manual tick here.
  SpriteCB_MinuteHand(rt);
  SpriteCB_HourHand(rt);
  SpriteCB_PMIndicator(rt);
  SpriteCB_AMIndicator(rt);
}

/** Draws the button label (WIN_BUTTON_LABEL) — helper shared by
 *  CB2_StartWallClock/CB2_ViewWallClock (1:1 decomp `AddTextPrinterParameterized`
 *  wallclock.c:723/771). */
function _drawButtonLabel(rt: DecompRuntime, labelStr: string): void {
  void rt;
  FillWindowPixelBuffer(_labelWid, 0x00);
  AddTextPrinterParameterized3(
    _labelWid, FONT_NORMAL, 0, 1,
    [0, 2, 3],   // [bgColor=0 transparent, fgColor=2, shadowColor=3]
    255,         // TEXT_SKIP_DRAW = render sync
    labelStr,
  );
  PutWindowTilemap(_labelWid);
  CopyWindowToVram(_labelWid, 3);  // COPYWIN_FULL = 3
}

/** 1:1 decomp `void CB2_StartWallClock(void)` (wallclock.c:686-726) — SET mode
 *  (initial time setting). NB: `LoadWallClockGraphics` + the tilemap are
 *  done by the async loader `CB2_InitWallClock` (cases 2-3 — port adaptation:
 *  assets loaded by async fetch, not synchronous like the ROM). */
function CB2_StartWallClock(rt: DecompRuntime): void {
  _state.taskId = rt.CreateTask(Task_SetClock_WaitFadeIn, 0);
  _state.hours = 10;
  _state.minutes = 0;
  _state.moveDir = 0;
  _state.period = PERIOD_AM;
  _state.moveSpeed = 0;
  _state.minuteHandAngle = 0;
  _state.hourHandAngle = 300;
  _spawnHandSprites(rt, /*amInit*/ 90, /*pmInit*/ 45);
  _drawButtonLabel(rt, getString('gText_Confirm3') || 'CONFIRM');
}

/** 1:1 decomp `void CB2_ViewWallClock(void)` (wallclock.c:728-774) — VIEW mode
 *  (the player checks the current time). AM/PM angles derived from the RTC period. */
function CB2_ViewWallClock(rt: DecompRuntime): void {
  _state.taskId = rt.CreateTask(Task_ViewClock_WaitFadeIn, 0);
  InitClockWithRtc();
  const angle1 = _state.period === PERIOD_AM ? 45 : 90;
  const angle2 = _state.period === PERIOD_AM ? 90 : 135;
  _spawnHandSprites(rt, /*amInit*/ angle2, /*pmInit*/ angle1);
  _drawButtonLabel(rt, getString('gText_Cancel4') || 'CANCEL');
}

/** 1:1 decomp `void WallClockInit(void)` (wallclock.c:671-684): starts the fade
 *  in + arms the VBlank. (ShowBg/DISPCNT done in LoadWallClockGraphics;
 *  SetMainCallback2(CB2_WallClock) at the end of the loader — port adaptation async.) */
function WallClockInit(rt: DecompRuntime): void {
  rt.BeginNormalPaletteFade('PALETTES_ALL', 0, 16, 0, 'RGB_BLACK');
  rt.gPaletteFade.bufferTransferDisabled = false;
  rt.SetVBlankCallback(VBlankCB_WallClock);
}

/** Async loader port (= orchestrates LoadWallClockGraphics + tilemap + CB2_Start/
 *  ViewWallClock + WallClockInit). Does not exist as such in the decomp (where everything
 *  is synchronous) — required by the port: the assets load by async fetch. */
export function CB2_InitWallClock(): void {
  const rt = getRuntime();
  if (!rt) return;

  switch (rt.gMain.state) {
    case 0:
      rt.SetVBlankCallback(null);
      rt.gPaletteFade.bufferTransferDisabled = true;
      rt.gMain.state++;
      break;
    case 1:
      // Load assets async.
      if (_state.graphicsLoaded) { rt.gMain.state++; break; }
      if (_state.graphicsLoading) break;
      _state.graphicsLoading = true;
      void _loadAssets().then(() => {
        _state.graphicsLoaded = true;
        _state.graphicsLoading = false;
      }).catch((e) => {
        console.error('[wallclock] asset load failed:', e);
        _state.graphicsLoading = false;
      });
      break;
    case 2:
      // 1:1 decomp `LoadWallClockGraphics` setup BG + palettes + OBJ tiles.
      LoadWallClockGraphics(rt);
      rt.gMain.state++;
      break;
    case 3:
      // Load tilemap (clock_start or clock_view) into BG3 map.
      _loadClockTilemap(rt, _state.mode);
      rt.gMain.state++;
      break;
    case 4:
      // Mode-specific setup = 1:1 decomp CB2_StartWallClock / CB2_ViewWallClock
      // (task + sprites + label). LoadWallClockGraphics + tilemap already done by
      // the async cases 2-3 above (port adaptation: assets by fetch).
      if (_state.mode === 'SET') CB2_StartWallClock(rt);
      else CB2_ViewWallClock(rt);
      rt.gMain.state++;
      break;
    case 5:
      WallClockInit(rt);
      rt.gMain.state++;
      break;
    default:
      // Setup done, swap to main loop.
      rt.SetMainCallback2(CB2_WallClock);
      _state.phase = 'open';
      return;
  }
}

export function VBlankCB_WallClock(): void { /* runtime auto-transfers */ }

// ─── Cleanup ───────────────────────────────────────────────────────────────

function _freeWallClock(): void {
  const rt = getRuntime();
  if (!rt) return;
  // C5 fix: destroy ALL the sprites created by the WallClock UI (= not just the
  // 4 tracked). Sweep gSprites and destroy those that were NOT active before
  // OpenWallClock (= preOpenSpriteIds snapshot).
  // Without this full sweep, 60+ zombie OAM at (-8,-8) saturate gba.oam[] and
  // overwrite the NPC OAM → ItemBall + Rival invisible visually post-close.
  const preOpenSet = new Set(_state.preOpenSpriteIds);
  const toDestroy: number[] = [];
  for (let k = 0; k < MAX_SPRITES; k++) {
    const s = rt.gSprites[k];
    if (s === undefined) continue;
    if (!s.inUse) continue;
    if (preOpenSet.has(k)) continue;  // was active before → preserve
    toDestroy.push(k);
  }
  for (const k of toDestroy) {
    const spr = rt.gSprites[k];
    if (spr) {
      spr.inUse = false;
      spr.invisible = true;
      const oam = rt.gba.oam[spr.oamIndex];
      if (oam) oam.visible = false;
    }
    rt.gSprites[k] = undefined;
  }
  console.log(`[wallclock] _freeWallClock destroyed ${toDestroy.length} sprites (preOpen=${_state.preOpenSpriteIds.length})`);
  // Reset tracked sprite ids.
  for (const key of ['minute', 'hour', 'am', 'pm'] as const) {
    _state.spriteIds[key] = -1;
  }
  _state.preOpenSpriteIds = [];
  if (_msgWid >= 0) { RemoveWindow(_msgWid); _msgWid = -1; }
  if (_labelWid >= 0) { RemoveWindow(_labelWid); _labelWid = -1; }
  // Clear BG3 (= wallclock tilemap + tiles) before return-to-field. Without it,
  // CB2_ReturnToFieldLocal_Manual re-inits BG0/1/2 (= overworld layers) BUT
  // BG3 keeps the wallclock tiles → visible residue (= clock face
  // partial rendering in a screen corner after close).
  // 1:1 decomp `CB2_ReturnToField` resets DISPCNT then re-inits all the BGs via
  // ResetBgsAndClearDma3BusyFlags + InitBgsFromTemplates of the overworld.
  // Our simplification: clear BG3 char/map VRAM + disable the BG.
  const bg3Char = BG_CLOCK_CHAR * 0x4000;
  const bg3Map = BG_CLOCK_MAP * 0x800;
  rt.gba.vram.fill(0, bg3Char, bg3Char + 0x4000);
  rt.gba.vram.fill(0, bg3Map, bg3Map + 0x800);
  rt.gba.bg(3).config.visible = false;
  // Restore BG1 visible so that `CB2_ReturnToFieldLocal_Manual` can
  // re-init the overworld correctly. Without it the OW stays partial (= BG1 hidden).
  rt.gba.bg(1).config.visible = true;
  // Reset DISPCNT so that CB2_ReturnToField re-configures the BG layers from
  // scratch (= without inheriting our wallclock layout BG0/2/3 only).
  rt.SetGpuReg(0x00, 0);  // DISPCNT = 0 (= all BG/OBJ disabled, ReturnToField re-set)
  _state.phase = 'idle';
  _state.graphicsLoaded = false;
  _state.graphicsLoading = false;
  _assetsCache = null;  // force re-load if user re-opens (= fresh palette/tiles)
  _assetsLoading = null;
}

// ─── Public API ─────────────────────────────────────────────────────────────

/** Entry point called by `script-opcodes.ts` when a script runs
 *  `special StartWallClock` or `special Special_ViewWallClock`.
 *
 *  CB2 swap pattern (= 1:1 decomp `SetMainCallback2(CB2_StartWallClock)`):
 *    - Save current main CB2 → gMain.savedCallback
 *    - Set CB2_InitWallClock as new main → runtime calls it every frame until
 *      it hands over to CB2_WallClock.
 *    - At the end (= Task_*_Exit), restore gMain.savedCallback. */
export function OpenWallClock(mode: Mode): void {
  const rt = getRuntime();
  if (!rt) {
    console.warn('[wallclock] OpenWallClock: no runtime');
    return;
  }
  if (_state.phase !== 'idle') {
    console.warn('[wallclock] OpenWallClock: already open');
    return;
  }
  _state.mode = mode;
  _state.phase = 'init';
  _state.initState = 0;
  _state.graphicsLoaded = false;
  _state.graphicsLoading = false;
  // C5 fix: snapshot of the active sprites BEFORE WallClock open. At close,
  // all sprites created since are destroyed (= cleanup of the OAM zombie leak).
  _state.preOpenSpriteIds = [];
  for (let k = 0; k < MAX_SPRITES; k++) {
    const s = rt.gSprites[k];
    if (s !== undefined && s.inUse) _state.preOpenSpriteIds.push(k);
  }
  // 1:1 decomp `SetMainCallback2(CB2_StartWallClock)` pattern: savedCallback
  // points to the return-to-field handler which re-inits the BG/palettes/sprites
  // of the OW (= CB2_ReturnToFieldLocal_Manual, equivalent of the decomp
  // CB2_ReturnToField + ReturnToFieldLocal which restore _all_ field state).
  // Without it, a simple restore to MainCB2_Overworld2 leaves the screen black because
  // the BG/palettes were reset by LoadWallClockGraphics.
  rt.gMain.savedCallback = CB2_ReturnToFieldLocal_Manual;
  rt.gMain.state = 0;
  rt.SetMainCallback2(CB2_InitWallClock);
}

/** Returns TRUE if the wallclock is open. Used by `tick()` polling. */
export function IsWallClockOpen(): boolean {
  return _state.phase === 'init' || _state.phase === 'open';
}

// Suppress unused warnings.
void STD_FRAME_TILE;
void STD_FRAME_PAL;
void FONT_NORMAL;
void FillWindowPixelBuffer;
void PutWindowTilemap;
void CopyWindowToVram;
void gMain;
void HideBg;
