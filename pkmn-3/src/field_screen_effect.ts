/**
 * field_screen_effect.ts — 1:1 mirror of `src/field_screen_effect.c` (1266 lines).
 *
 * PORTED HERE (1:1):
 *  - Data: sFlashLevelToRadius, gMaxFlashLevel, sFlashEffectParams.
 *  - Fades: FillPalBufferWhite/Black (re-export decomp-globals), FadeInFromBlack,
 *    FadeInFromWhite.
 *  - Cave FLASH (core feature): SetFlashScanlineEffectWindowBoundary(ies),
 *    WriteFlashScanlineEffectBuffer, WriteBattlePyramidViewScanlineEffectBuffer,
 *    UpdateFlashLevelEffect, Task_WaitForFlashUpdate, StartWaitForFlashUpdate,
 *    StartUpdateFlashLevelEffect, AnimateFlash, GetFlashLevel.
 *  - ORB (Groudon/Kyogre — CLIMAX DEBT): SetOrbFlashScanlineEffectWindowBoundary(ies),
 *    UpdateOrbFlashEffect, StartUpdateOrbFlashEffect, LoadOrbEffectPalette,
 *    UpdateOrbEffectBlend, Task_OrbEffect, DoOrbEffect, FadeOutOrbEffect.
 *  - Script/continuation: WaitForWeatherFadeIn, Task_WaitForFadeAndEnableScriptCtx,
 *    FieldCB_ContinueScript(HandleMusic), PaletteFadeActive, getExitTaskKindFor.
 *
 * === FLASH path 1:1 (replaces the former harness/gba/flash-mask.ts patch) ===
 * The decomp makes the cave darkness with a per-scanline WIN0 window: on each HBlank,
 * a DMA writes `gScanlineEffectRegBuffers[buf][y]` into REG_WIN0H → the left/right edge
 * of the vision circle for line y. INSIDE WIN0 = all visible BGs (map),
 * OUTSIDE = WINOUT = BG0 only (empty in a cave → black). The port's compositor renders
 * WIN0 per scanline (`hblankCallback(y)` compositor.ts:268 → win0.x1/x2) and the runtime
 * routes WIN0H→win0.x1/x2, WININ→win0Inside, WINOUT→winOut, DISPCNT_WIN0_ON→win0.enabled.
 * The full setup (WININ/WINOUT/DISPCNT_WIN0_ON) is set at map load by
 * `InitOverworldGraphicsRegisters` (overworld.ts:1124, 1:1 overworld.c:2096); the scanline
 * itself is armed by `InitCurrentFlashLevelScanlineEffect` (overworld.ts, 1:1
 * overworld.c:1794), which calls `WriteFlashScanlineEffectBuffer` + ScanlineEffect_SetParams
 * (via globalThis bridges against cycles, see the bottom of the file).
 *
 * === Engine adaptations (// HW-emu — 1:1 logic) ===
 *  - `ScanlineEffectParams.dmaControl` = the `SCANLINE_EFFECT_DMACNT_16BIT` marker
 *    (scanline_effect.ts) instead of the raw C DMA control. The flash IS 16-bit (the C
 *    `sFlashEffectParams.dmaControl` does NOT have the DMA_16BIT/32BIT flag — DMA_16BIT=0 —
 *    so == SCANLINE_EFFECT_DMACNT_16BIT on the decomp side).
 *  - `dmaDest` = REG_OFFSET_WIN0H (0x40) instead of `&REG_WIN0H`.
 *  - Tasks: the runtime passes the task OBJECT to the funcs → wrapper `(t)=>fn(t.taskId)` +
 *    `funcRef` tag so that FuncIsActiveTask/FindTaskIdByFunc (decomp-globals, funcRef
 *    fallback) find the original func (pattern evolution_scene.ts:167-176).
 *
 * Source of truth: refs/pokeemeraude/src/field_screen_effect.c
 */

import { FadeScreen, FADE_FROM_BLACK, FADE_FROM_WHITE, IsWeatherNotFadingIn } from './field_weather';
import {
  FillPalBufferBlack, FillPalBufferWhite, CpuFastSet, LoadPalette,
  FuncIsActiveTask, FindTaskIdByFunc, BgDmaFill, PlaySE,
} from '../harness/runtime/decomp-globals';
import { CreateTask, DestroyTask, gTasks } from './task';
import { LockPlayerFieldControls, UnlockPlayerFieldControls, ScriptContext_Enable } from './script';
import { SE_WARP_OUT, SE_ESCALATOR, SE_M_EXPLOSION, SE_M_DIG, SE_LAVARIDGE_FALL_WARP } from '../include/constants/songs';
import { Cos, Sin } from './trig';
import { MB_UP_ESCALATOR, MB_DOWN_ESCALATOR } from '../include/constants/metatile_behaviors';
import { FLDEFF_ASH_LAUNCH, FLDEFF_ASH_PUFF } from '../include/constants/field_effects';
import { MetatileBehavior_IsDoor, MetatileBehavior_IsNonAnimDoor } from './metatile_behavior';
import { MapGridGetMetatileBehaviorAt, MAP_OFFSET } from './fieldmap';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
// ── ANTI-TDZ: the STATIC import of './overworld' closed an ESM cycle (pokemon_storage_system
// → field_screen_effect → overworld → … → TDZ PLAYER_AVATAR_FLAG_ON_FOOT at the top level of
// overworld.ts:1397 → the whole boot dead). DEFERRED import (precedents: pokenav.ts:120,
// region_map.ts anti-TDZ) — Overworld_PlaySpecialMapMusic is only called at runtime (:555).
let _owPlaySpecialMapMusic: (() => void) | null = null;
// DoFallWarp (field_screen_effect.c:522) reuses the DoDiveWarp mechanism (hosted
// in overworld.ts via the pending-warp channel) + the pending-warp API — captured by the
// same deferred import (anti-TDZ) to avoid the static edge field_screen_effect→overworld.
let _owDoDiveWarp: (() => void) | null = null;
let _owGetPendingWarp: (() => { warp: unknown; kind: string } | null) | null = null;
let _owSetPendingWarp: ((warp: unknown, kind: string) => void) | null = null;
import('./overworld').then((m) => {
  _owPlaySpecialMapMusic = m.Overworld_PlaySpecialMapMusic;
  _owDoDiveWarp = m.DoDiveWarp;
  _owGetPendingWarp = m.getPendingWarp as unknown as (() => { warp: unknown; kind: string } | null);
  _owSetPendingWarp = m.setPendingWarp as unknown as ((warp: unknown, kind: string) => void);
})
  .catch((e) => console.error('[field_screen_effect] import overworld (anti-TDZ) failed', e));
function Overworld_PlaySpecialMapMusic(): void {
  if (!_owPlaySpecialMapMusic) { console.error('[field_screen_effect] Overworld_PlaySpecialMapMusic called before the overworld import was resolved'); return; }
  _owPlaySpecialMapMusic();
}
// ── ANTI-TDZ: DoPlayerSpinEntrance/IsPlayerSpinEntranceActive (field_player_avatar) +
// FreezeObjectEvents/UnfreezeObjectEvents (event_object_movement) for Task_SpinEnterWarp
// (teleport arrival / Aqua Hideout). The STATIC import of field_player_avatar pulls its
// eval subtree early (TDZ, see the SignalWaitState:88 comment) → DEFERRED capture.
let _DoPlayerSpinEntrance: (() => void) | null = null;
let _IsPlayerSpinEntranceActive: (() => boolean) | null = null;
let _FreezeObjectEvents: (() => void) | null = null;
let _UnfreezeObjectEvents: (() => void) | null = null;
import('./field_player_avatar').then((m) => {
  _DoPlayerSpinEntrance = m.DoPlayerSpinEntrance;
  _IsPlayerSpinEntranceActive = m.IsPlayerSpinEntranceActive;
}).catch((e) => console.error('[field_screen_effect] import field_player_avatar (spin) failed', e));
import('./event_object_movement').then((m) => {
  _FreezeObjectEvents = m.FreezeObjectEvents;
  _UnfreezeObjectEvents = m.UnfreezeObjectEvents;
}).catch((e) => console.error('[field_screen_effect] import event_object_movement (freeze) failed', e));
import { SetGpuReg, GetGpuReg } from './gpu_regs';
import { SetGpuRegBits, ClearGpuRegBits } from '../harness/runtime/decomp-helpers';
import { ScheduleBgCopyTilemapToVram } from './window';
import {
  gScanlineEffect, gScanlineEffectRegBuffers,
  ScanlineEffect_SetParams, ScanlineEffect_Stop, ScanlineEffect_Clear,
  SCANLINE_EFFECT_DMACNT_16BIT, type ScanlineEffectParams,
} from './scanline_effect';
import { SetCameraPanning, SetCameraPanningCallback, InstallCameraPanAheadCallback } from './field_camera';
import { VarGet } from './engine/script/script-vars';

// SignalWaitState: globalThis bridge against cycles (set by scrcmd.ts) — the static import
// pulled the whole byte-VM into the eval subtree of field_player_avatar (TDZ).
function SignalWaitState(): void {
  ((globalThis as Record<string, unknown>).__SignalWaitState as (() => void) | undefined)?.();
}

// ─── GBA io_reg.h constants (registers + window/blend bits) ────────────────
// Absolute REG_OFFSET values (io_reg.h). The runtime SetGpuReg/GetGpuReg routes by offset.
const REG_OFFSET_DISPCNT = 0x000;
const REG_OFFSET_BLDCNT = 0x050;
const REG_OFFSET_BLDALPHA = 0x052;
const REG_OFFSET_WIN0H = 0x040;
const REG_OFFSET_WININ = 0x048;
const REG_OFFSET_WINOUT = 0x04A;
// Window/display bits (io_reg.h) — used by Task_OrbEffect.
const DISPCNT_WIN1_ON = 0x4000;
const WININ_WIN0_BG_ALL = 0x0F;   // BG0|BG1|BG2|BG3
const WININ_WIN0_OBJ = 0x10;
const WININ_WIN0_CLR = 0x20;
const WINOUT_WIN01_BG1 = 0x02;
const WINOUT_WIN01_BG2 = 0x04;
const WINOUT_WIN01_BG3 = 0x08;
const WINOUT_WIN01_OBJ = 0x10;
/** 1:1 `gOrbEffectBackgroundLayerFlags[]` (io_reg.c:31) = { BLDCNT_TGT1_BG0..BG3 }. */
const gOrbEffectBackgroundLayerFlags: readonly number[] = [0x01, 0x02, 0x04, 0x08];
/** 1:1 `BLDALPHA_BLEND(a, b)` (gba/io_reg.h) = a | (b << 8). */
const BLDALPHA_BLEND = (a: number, b: number): number => (a & 0x1F) | ((b & 0x1F) << 8);
/** 1:1 `PIXEL_FILL(n)` (gba/defines.h) — fills a 4bpp byte with 2 pixels of colour n. */
const PIXEL_FILL = (n: number): number => (n) | (n << 4);
const DISPLAY_WIDTH = 240;
const DISPLAY_HEIGHT = 160;
const DISPLAY_TILE_WIDTH = 30;
const DISPLAY_TILE_HEIGHT = 20;
/** 1:1 constants/rgb.h (BGR555). */
const RGB_RED = 0x001F;
const RGB_BLUE = 0x7C00;

// ─── Helper task (wrapper (t)=>fn(t.taskId) + funcRef tag) ────────────────────
// The runtime passes the task object; our 1:1 funcs take the taskId. The funcRef tag
// lets FuncIsActiveTask/FindTaskIdByFunc (decomp-globals, funcRef fallback) find the
// original func (pattern evolution_scene.ts:172-176).
type TaskById = (taskId: number) => void;
function _createTask(fn: TaskById, priority: number): number {
  const id = CreateTask((t: { taskId: number }) => fn(t.taskId), priority);
  (gTasks[id] as unknown as { funcRef?: unknown }).funcRef = fn;
  return id;
}

// ─── SetBgTilemapPalette: lazy access (dep. bg.c hosted outside 1:1 —
// pokemon_summary_screen.ts, a heavy/forbidden module → globalThis bridge to avoid
// the ESM cycle). LOUD no-op if absent (the Orb stays functional without the tint). ─
function _setBgTilemapPalette(bg: number, x: number, y: number, w: number, h: number, pal: number): void {
  const fn = (globalThis as Record<string, unknown>).__SetBgTilemapPalette as
    ((bg: number, x: number, y: number, w: number, h: number, pal: number) => void) | undefined;
  if (fn) fn(bg, x, y, w, h, pal);
  else console.error('[field_screen_effect] __SetBgTilemapPalette missing — Orb tint skipped (to expose from bg.c)');
}

// data[0] = the universal state of this file's tasks (1:1 `#define tState data[0]`).

/** 1:1 decomp `sFlashLevelToRadius[]` (field_screen_effect.c:53) — radius (px) of the vision
 *  circle per flash level (index 0 = full view, 8 = total black). */
export const sFlashLevelToRadius: readonly number[] = [200, 72, 64, 56, 48, 40, 32, 24, 0];

/** 1:1 decomp `const s32 gMaxFlashLevel = ARRAY_COUNT(sFlashLevelToRadius) - 1` (:54). */
export const gMaxFlashLevel = sFlashLevelToRadius.length - 1;  // = 8

/** 1:1 decomp `static const struct ScanlineEffectParams sFlashEffectParams` (:56).
 *  HW-emu: dmaDest = REG_OFFSET_WIN0H (0x40); dmaControl = 16-bit marker
 *  (the C `((DMA_ENABLE|DMA_START_HBLANK|DMA_REPEAT|DMA_DEST_RELOAD)<<16)|1` does NOT have
 *  the DMA_16BIT flag — DMA_16BIT=0 — so == SCANLINE_EFFECT_DMACNT_16BIT). initState=1. */
const sFlashEffectParams: ScanlineEffectParams = {
  dmaDest: REG_OFFSET_WIN0H,
  dmaControl: SCANLINE_EFFECT_DMACNT_16BIT,
  initState: 1,
  unused9: 0,
};

// ─── Fades (1:1 field_screen_effect.c:64-99) ─────────────────────────────────
// FillPalBufferWhite/Black: 1:1 (:64/:69), hosted in decomp-globals — re-exported here
// (1:1 home). CpuFastFill16(RGB_WHITE/BLACK, gPlttBufferFaded, PLTT_SIZE).
export { FillPalBufferWhite, FillPalBufferBlack };

/** 1:1 decomp `void FadeInFromWhite(void)` (field_screen_effect.c:89). */
export function FadeInFromWhite(): void {
  FillPalBufferWhite();
  FadeScreen(FADE_FROM_WHITE, 8);
}

/** 1:1 decomp `void FadeInFromBlack(void)` (field_screen_effect.c:95). */
export function FadeInFromBlack(): void {
  FillPalBufferBlack();
  FadeScreen(FADE_FROM_BLACK, 0);
}

// ─── GetFlashLevel (1:1 overworld.c:988) ─────────────────────────────────────
// Hosted in overworld.c but read by the whole flash subsystem → defined here
// (source of truth = gSaveBlock1Ptr->flashLevel, set by SetFlashLevel/
// SetDefaultFlashLevel). Exposed as globalThis.GetFlashLevel (battle_setup FLASH transition).
/** 1:1 decomp `u8 GetFlashLevel(void)` (overworld.c:988): `return gSaveBlock1Ptr->flashLevel`. */
export function GetFlashLevel(): number {
  return gSaveBlock1Ptr.flashLevel & 0xF;
}

// ─── Scanline windows of the FLASH (1:1 field_screen_effect.c:766-838) ───────────

/** 1:1 decomp `SetFlashScanlineEffectWindowBoundary` (:766) — sets the WIN0H (left|right,
 *  clamped 0..255) of scanline y in `dest[y]` (= (left<<8)|right). */
function SetFlashScanlineEffectWindowBoundary(dest: Uint16Array, y: number, left: number, right: number): void {
  if (y <= 160) {
    if (left < 0) left = 0;
    if (left > 255) left = 255;
    if (right < 0) right = 0;
    if (right > 255) right = 255;
    dest[y] = ((left << 8) | right) & 0xFFFF;
  }
}

/** 1:1 decomp `SetFlashScanlineEffectWindowBoundaries` (:782) — traces a circle (Bresenham /
 *  midpoint algorithm) with centre (centerX, centerY) and radius `radius`, writing the
 *  WIN0H edges of each scanline into `dest`. */
function SetFlashScanlineEffectWindowBoundaries(dest: Uint16Array, centerX: number, centerY: number, radius: number): void {
  let r = radius;
  let v2 = radius;
  let v3 = 0;
  while (r >= v3) {
    SetFlashScanlineEffectWindowBoundary(dest, centerY - v3, centerX - r, centerX + r);
    SetFlashScanlineEffectWindowBoundary(dest, centerY + v3, centerX - r, centerX + r);
    SetFlashScanlineEffectWindowBoundary(dest, centerY - r, centerX - v3, centerX + v3);
    SetFlashScanlineEffectWindowBoundary(dest, centerY + r, centerX - v3, centerX + v3);
    v2 -= (v3 * 2) - 1;
    v3++;
    if (v2 < 0) {
      v2 += 2 * (r - 1);
      r--;
    }
  }
}

/** 1:1 decomp `SetOrbFlashScanlineEffectWindowBoundary` (:803) — Orb variant (clamp
 *  0..240 instead of 0..255). */
function SetOrbFlashScanlineEffectWindowBoundary(dest: Uint16Array, y: number, left: number, right: number): void {
  if (y <= 160) {
    if (left < 0) left = 0;
    if (left > 240) left = 240;
    if (right < 0) right = 0;
    if (right > 240) right = 240;
    dest[y] = ((left << 8) | right) & 0xFFFF;
  }
}

/** 1:1 decomp `SetOrbFlashScanlineEffectWindowBoundaries` (:819). */
function SetOrbFlashScanlineEffectWindowBoundaries(dest: Uint16Array, centerX: number, centerY: number, radius: number): void {
  let r = radius;
  let v2 = radius;
  let v3 = 0;
  while (r >= v3) {
    SetOrbFlashScanlineEffectWindowBoundary(dest, centerY - v3, centerX - r, centerX + r);
    SetOrbFlashScanlineEffectWindowBoundary(dest, centerY + v3, centerX - r, centerX + r);
    SetOrbFlashScanlineEffectWindowBoundary(dest, centerY - r, centerX - v3, centerX + v3);
    SetOrbFlashScanlineEffectWindowBoundary(dest, centerY + r, centerX - v3, centerX + v3);
    v2 -= (v3 * 2) - 1;
    v3++;
    if (v2 < 0) {
      v2 += 2 * (r - 1);
      r--;
    }
  }
}

// ─── Task UpdateFlashLevelEffect (1:1 field_screen_effect.c:840-879) ──────────
// data fields (1:1 #define :840-845).
const tFlashCenterX = 1, tFlashCenterY = 2, tCurFlashRadius = 3;
const tDestFlashRadius = 4, tFlashRadiusDelta = 5, tClearScanlineEffect = 6;

/** 1:1 decomp `static void UpdateFlashLevelEffect(u8 taskId)` (:847). Animates the radius
 *  (2 passes/frame: state 0→1 rewrites the buffer, state 1 increments the radius). */
function UpdateFlashLevelEffect(taskId: number): void {
  const data = gTasks[taskId].data;
  switch (data[0]) {
    case 0:
      SetFlashScanlineEffectWindowBoundaries(
        gScanlineEffectRegBuffers[gScanlineEffect.srcBuffer], data[tFlashCenterX], data[tFlashCenterY], data[tCurFlashRadius]);
      data[0] = 1;
      break;
    case 1:
      SetFlashScanlineEffectWindowBoundaries(
        gScanlineEffectRegBuffers[gScanlineEffect.srcBuffer], data[tFlashCenterX], data[tFlashCenterY], data[tCurFlashRadius]);
      data[0] = 0;
      data[tCurFlashRadius] += data[tFlashRadiusDelta];
      if (data[tCurFlashRadius] > data[tDestFlashRadius]) {
        if (data[tClearScanlineEffect] === 1) {
          ScanlineEffect_Stop();
          data[0] = 2;
        } else {
          DestroyTask(taskId);
        }
      }
      break;
    case 2:
      ScanlineEffect_Clear();
      DestroyTask(taskId);
      break;
  }
}

/** 1:1 decomp `static void UpdateOrbFlashEffect(u8 taskId)` (:881). Same, but with Orb boundaries. */
function UpdateOrbFlashEffect(taskId: number): void {
  const data = gTasks[taskId].data;
  switch (data[0]) {
    case 0:
      SetOrbFlashScanlineEffectWindowBoundaries(
        gScanlineEffectRegBuffers[gScanlineEffect.srcBuffer], data[tFlashCenterX], data[tFlashCenterY], data[tCurFlashRadius]);
      data[0] = 1;
      break;
    case 1:
      SetOrbFlashScanlineEffectWindowBoundaries(
        gScanlineEffectRegBuffers[gScanlineEffect.srcBuffer], data[tFlashCenterX], data[tFlashCenterY], data[tCurFlashRadius]);
      data[0] = 0;
      data[tCurFlashRadius] += data[tFlashRadiusDelta];
      if (data[tCurFlashRadius] > data[tDestFlashRadius]) {
        if (data[tClearScanlineEffect] === 1) {
          ScanlineEffect_Stop();
          data[0] = 2;
        } else {
          DestroyTask(taskId);
        }
      }
      break;
    case 2:
      ScanlineEffect_Clear();
      DestroyTask(taskId);
      break;
  }
}

/** 1:1 decomp `static void Task_WaitForFlashUpdate(u8 taskId)` (:915) — re-enables the
 *  script context when UpdateFlashLevelEffect has finished. */
function Task_WaitForFlashUpdate(taskId: number): void {
  if (!FuncIsActiveTask(UpdateFlashLevelEffect)) {
    ScriptContext_Enable();
    SignalWaitState();   // the port's waitstate bridge (byte-VM resume), in addition to the RUNNING status.
    DestroyTask(taskId);
  }
}

/** 1:1 decomp `static void StartWaitForFlashUpdate(void)` (:924). */
function StartWaitForFlashUpdate(): void {
  if (!FuncIsActiveTask(Task_WaitForFlashUpdate))
    _createTask(Task_WaitForFlashUpdate, 80);
}

/** 1:1 decomp `static u8 StartUpdateFlashLevelEffect(...)` (:930). */
function StartUpdateFlashLevelEffect(
  centerX: number, centerY: number, initialFlashRadius: number, destFlashRadius: number,
  clearScanlineEffect: number, delta: number,
): number {
  const taskId = _createTask(UpdateFlashLevelEffect, 80);
  const data = gTasks[taskId].data;
  data[tCurFlashRadius] = initialFlashRadius;
  data[tDestFlashRadius] = destFlashRadius;
  data[tFlashCenterX] = centerX;
  data[tFlashCenterY] = centerY;
  data[tClearScanlineEffect] = clearScanlineEffect;
  if (initialFlashRadius < destFlashRadius) data[tFlashRadiusDelta] = delta;
  else data[tFlashRadiusDelta] = -delta;
  return taskId;
}

/** 1:1 decomp `static u8 StartUpdateOrbFlashEffect(...)` (:949). */
function StartUpdateOrbFlashEffect(
  centerX: number, centerY: number, initialFlashRadius: number, destFlashRadius: number,
  clearScanlineEffect: number, delta: number,
): number {
  const taskId = _createTask(UpdateOrbFlashEffect, 80);
  const data = gTasks[taskId].data;
  data[tCurFlashRadius] = initialFlashRadius;
  data[tDestFlashRadius] = destFlashRadius;
  data[tFlashCenterX] = centerX;
  data[tFlashCenterY] = centerY;
  data[tClearScanlineEffect] = clearScanlineEffect;
  if (initialFlashRadius < destFlashRadius) data[tFlashRadiusDelta] = delta;
  else data[tFlashRadiusDelta] = -delta;
  return taskId;
}

/** 1:1 decomp `void AnimateFlash(u8 newFlashLevel)` (:974). Animates the vision radius from the
 *  current level (GetFlashLevel) to newFlashLevel. Assumes the scanline effect is ALREADY
 *  armed (InitCurrentFlashLevelScanlineEffect at map load). */
export function AnimateFlash(newFlashLevel: number): void {
  const curFlashLevel = GetFlashLevel();
  let fullBrightness = false;
  if (newFlashLevel === 0) fullBrightness = true;
  StartUpdateFlashLevelEffect(
    DISPLAY_WIDTH / 2, DISPLAY_HEIGHT / 2,
    sFlashLevelToRadius[curFlashLevel], sFlashLevelToRadius[newFlashLevel],
    fullBrightness ? 1 : 0, 1);
  StartWaitForFlashUpdate();
  LockPlayerFieldControls();
}

/** true while the flash anim (UpdateFlashLevelEffect) runs — for ScrCmd_animateflash
 *  (the port's native poll bridge; the decomp does ScriptContext_Stop + Task_WaitForFlashUpdate). */
export function IsAnimateFlashActive(): boolean {
  return FuncIsActiveTask(UpdateFlashLevelEffect);
}

/** 1:1 decomp `void WriteFlashScanlineEffectBuffer(u8 flashLevel)` (:985) — fills the
 *  WIN0H buffer of the circle for level `flashLevel` (buffer [0] → copied to [1]). Called
 *  at map load by InitCurrentFlashLevelScanlineEffect (overworld.c). */
export function WriteFlashScanlineEffectBuffer(flashLevel: number): void {
  if (flashLevel) {
    SetFlashScanlineEffectWindowBoundaries(
      gScanlineEffectRegBuffers[0], DISPLAY_WIDTH / 2, DISPLAY_HEIGHT / 2, sFlashLevelToRadius[flashLevel]);
    // CpuFastSet(&buf[0], &buf[1], 480) — copies 480 words = the whole buffer (C double-buffer).
    CpuFastSet(gScanlineEffectRegBuffers[0], gScanlineEffectRegBuffers[1], 480);
  }
}

/** 1:1 decomp `void WriteBattlePyramidViewScanlineEffectBuffer(void)` (:994). Radius =
 *  gSaveBlock2Ptr->frontier.pyramidLightRadius (lazy access; 0 if absent = solo). */
export function WriteBattlePyramidViewScanlineEffectBuffer(): void {
  const sb2 = (globalThis as { gSaveBlock2Ptr?: { frontier?: { pyramidLightRadius?: number } } }).gSaveBlock2Ptr;
  const radius = sb2?.frontier?.pyramidLightRadius ?? 0;
  SetFlashScanlineEffectWindowBoundaries(
    gScanlineEffectRegBuffers[0], DISPLAY_WIDTH / 2, DISPLAY_HEIGHT / 2, radius);
  CpuFastSet(gScanlineEffectRegBuffers[0], gScanlineEffectRegBuffers[1], 480);
}

// ─── ORB Red/Blue — Groudon/Kyogre awakening (1:1 :1071-1251) ────────────────
// CLIMAX DEBT. Orb data fields (1:1 #define :1109-1118).
const tBlueOrb = 1, tCenterX = 2, tCenterY = 3, tShakeDelay = 4, tShakeDir = 5;
const tDispCnt = 6, tBldCnt = 7, tBldAlpha = 8, tWinIn = 9, tWinOut = 10;

/** 1:1 decomp `static void LoadOrbEffectPalette(bool8 blueOrb)` (:1071) — loads the
 *  colour (red/blue) into the BG palette bank 15. */
function LoadOrbEffectPalette(blueOrb: boolean): void {
  const color = new Uint16Array(1);
  color[0] = blueOrb ? RGB_BLUE : RGB_RED;
  // BG_PLTT_ID(15) = 15*16 = 240; PLTT_SIZEOF(1) = 2 bytes. 16 writes of 1 colour each.
  for (let i = 0; i < 16; i++) LoadPalette(color, 15 * 16 + i, 2);
}

/** 1:1 decomp `static bool8 UpdateOrbEffectBlend(u16 shakeDir)` (:1085) — makes BLDALPHA
 *  converge to (0, 16) (fade to a fullscreen tint). true when reached. */
function UpdateOrbEffectBlend(shakeDir: number): boolean {
  const bldalpha = GetGpuReg(REG_OFFSET_BLDALPHA);
  let lo = bldalpha & 0xFF;
  let hi = (bldalpha >> 8) & 0xFF;
  if (shakeDir !== 0) {
    if (lo) lo--;
  } else {
    if (hi < 16) hi++;
  }
  SetGpuReg(REG_OFFSET_BLDALPHA, BLDALPHA_BLEND(lo, hi));
  return lo === 0 && hi === 16;
}

/** 1:1 decomp `static void Task_OrbEffect(u8 taskId)` (:1120). */
function Task_OrbEffect(taskId: number): void {
  const data = gTasks[taskId].data;
  switch (data[0]) {
    case 0:
      data[tDispCnt] = GetGpuReg(REG_OFFSET_DISPCNT);
      data[tBldCnt] = GetGpuReg(REG_OFFSET_BLDCNT);
      data[tBldAlpha] = GetGpuReg(REG_OFFSET_BLDALPHA);
      data[tWinIn] = GetGpuReg(REG_OFFSET_WININ);
      data[tWinOut] = GetGpuReg(REG_OFFSET_WINOUT);
      ClearGpuRegBits(REG_OFFSET_DISPCNT, DISPCNT_WIN1_ON);
      SetGpuRegBits(REG_OFFSET_BLDCNT, gOrbEffectBackgroundLayerFlags[0]);
      SetGpuReg(REG_OFFSET_BLDALPHA, BLDALPHA_BLEND(12, 7));
      SetGpuReg(REG_OFFSET_WININ, WININ_WIN0_BG_ALL | WININ_WIN0_OBJ | WININ_WIN0_CLR);
      SetGpuReg(REG_OFFSET_WINOUT, WINOUT_WIN01_BG1 | WINOUT_WIN01_BG2 | WINOUT_WIN01_BG3 | WINOUT_WIN01_OBJ);
      _setBgTilemapPalette(0, 0, 0, DISPLAY_TILE_WIDTH, DISPLAY_TILE_HEIGHT, 0xF);
      ScheduleBgCopyTilemapToVram(0);
      SetOrbFlashScanlineEffectWindowBoundaries(gScanlineEffectRegBuffers[0], data[tCenterX], data[tCenterY], 1);
      CpuFastSet(gScanlineEffectRegBuffers[0], gScanlineEffectRegBuffers[1], 480);
      ScanlineEffect_SetParams(sFlashEffectParams);
      data[0] = 1;
      break;
    case 1:
      BgDmaFill(0, PIXEL_FILL(1), 0, 1);
      LoadOrbEffectPalette(data[tBlueOrb] !== 0);
      StartUpdateOrbFlashEffect(data[tCenterX], data[tCenterY], 1, 160, 1, 2);
      data[0] = 2;
      break;
    case 2:
      if (!FuncIsActiveTask(UpdateOrbFlashEffect)) {
        ScriptContext_Enable();
        SignalWaitState();
        data[0] = 3;
      }
      break;
    case 3:
      InstallCameraPanAheadCallback();
      SetCameraPanningCallback(null);
      data[tShakeDir] = 0;
      data[tShakeDelay] = 4;
      data[0] = 4;
      break;
    case 4:
      if (--data[tShakeDelay] === 0) {
        let panning: number;
        data[tShakeDelay] = 4;
        data[tShakeDir] ^= 1;
        if (data[tShakeDir]) panning = 4;
        else panning = -4;
        SetCameraPanning(0, panning);
      }
      break;
    case 6:
      InstallCameraPanAheadCallback();
      data[tShakeDelay] = 8;
      data[0] = 7;
      break;
    case 7:
      if (--data[tShakeDelay] === 0) {
        data[tShakeDelay] = 8;
        data[tShakeDir] ^= 1;
        if (UpdateOrbEffectBlend(data[tShakeDir])) {
          data[0] = 5;
          BgDmaFill(0, PIXEL_FILL(0), 0, 1);
        }
      }
      break;
    case 5:
      SetGpuReg(REG_OFFSET_WIN0H, 255);
      SetGpuReg(REG_OFFSET_DISPCNT, data[tDispCnt]);
      SetGpuReg(REG_OFFSET_BLDCNT, data[tBldCnt]);
      SetGpuReg(REG_OFFSET_BLDALPHA, data[tBldAlpha]);
      SetGpuReg(REG_OFFSET_WININ, data[tWinIn]);
      SetGpuReg(REG_OFFSET_WINOUT, data[tWinOut]);
      ScriptContext_Enable();
      SignalWaitState();
      DestroyTask(taskId);
      break;
  }
}

/** 1:1 decomp `void DoOrbEffect(void)` (:1207) — starts the Orb effect (centre depends on
 *  gSpecialVar_Result: 0=red/104, 1=blue/136, 2=red/120, else blue/120). */
export function DoOrbEffect(): void {
  const taskId = _createTask(Task_OrbEffect, 80);
  const data = gTasks[taskId].data;
  const result = VarGet('VAR_RESULT');   // 1:1 gSpecialVar_Result (backed by VAR_RESULT 0x800D).
  if (result === 0) {
    data[tBlueOrb] = 0;   // FALSE
    data[tCenterX] = 104;
  } else if (result === 1) {
    data[tBlueOrb] = 1;   // TRUE
    data[tCenterX] = 136;
  } else if (result === 2) {
    data[tBlueOrb] = 0;
    data[tCenterX] = 120;
  } else {
    data[tBlueOrb] = 1;
    data[tCenterX] = 120;
  }
  data[tCenterY] = 80;
}

/** 1:1 decomp `void FadeOutOrbEffect(void)` (:1236) — switches Task_OrbEffect to state 6
 *  (exit fade). */
export function FadeOutOrbEffect(): void {
  const taskId = FindTaskIdByFunc(Task_OrbEffect);
  if (taskId !== 0xFF) gTasks[taskId].data[0] = 6;
}

// ─── Script / continuation (1:1 :133-155, 446-482) ───────────────────────────

/** 1:1 decomp `static bool32 WaitForWeatherFadeIn(void)` (:476). */
function WaitForWeatherFadeIn(): boolean {
  return IsWeatherNotFadingIn();
}

/** 1:1 decomp `static void Task_WaitForFadeAndEnableScriptCtx(u8 taskID)` (:133).
 *  `SignalWaitState()` in addition to ScriptContext_Enable: resumes the script suspended on
 *  `waitstate` (ScrCmd_waitstate polls the signal). */
function Task_WaitForFadeAndEnableScriptCtx(taskId: number): void {
  if (WaitForWeatherFadeIn()) {
    DestroyTask(taskId);
    ScriptContext_Enable();
    SignalWaitState();
  }
}

/** 1:1 decomp `void FieldCB_ContinueScriptHandleMusic(void)` (:142). */
export function FieldCB_ContinueScriptHandleMusic(): void {
  LockPlayerFieldControls();
  Overworld_PlaySpecialMapMusic();
  FadeInFromBlack();
  _createTask(Task_WaitForFadeAndEnableScriptCtx, 10);
}

/** 1:1 decomp `void FieldCB_ContinueScript(void)` (:150). */
export function FieldCB_ContinueScript(): void {
  LockPlayerFieldControls();
  FadeInFromBlack();
  _createTask(Task_WaitForFadeAndEnableScriptCtx, 10);
}

// ─── SetUpWarpExitTask (1:1 :256) — exit task dispatch ───────────────────────
// The port uses the harness executeWarp adaptation (MainCB2 scene), which consumes this
// kind to play Task_ExitDoor / Task_ExitNonAnimDoor / Task_ExitNonDoor.

export type ExitTaskKind =
  | 'door'        // MetatileBehavior_IsDoor → Task_ExitDoor (open + walk-down + close)
  | 'non_anim'    // MetatileBehavior_IsNonAnimDoor → Task_ExitNonAnimDoor (walk-down)
  | 'none';       // else → Task_ExitNonDoor (unlock)

/** 1:1 decomp `SetUpWarpExitTask` (:256) — the dispatch part (PlayerGetDestCoords +
 *  MapGridGetMetatileBehaviorAt + MetatileBehavior_IsDoor/IsNonAnimDoor). */
export function getExitTaskKindFor(behavior: number): ExitTaskKind {
  if (MetatileBehavior_IsDoor(behavior)) return 'door';
  if (MetatileBehavior_IsNonAnimDoor(behavior)) return 'non_anim';
  return 'none';
}

/** Reads the metatile_behavior at the player's current position (= `PlayerGetDestCoords +
 *  MapGridGetMetatileBehaviorAt` of SetUpWarpExitTask). */
export function getMetatileBehaviorAtPlayerPos(): number {
  return MapGridGetMetatileBehaviorAt(gSaveBlock1Ptr.pos.x + MAP_OFFSET, gSaveBlock1Ptr.pos.y + MAP_OFFSET);
}

// ─── Fall warp (1:1 field_screen_effect.c:522) ───────────────────────────────

/** 1:1 decomp `void DoFallWarp(void)` (field_screen_effect.c:522):
 *    DoDiveWarp();
 *    gFieldCallback = FieldCB_FallWarpExit;
 *  Falling onto a cracked floor (Sky Pillar / Granite Cave): reuses the mechanism of
 *  DoDiveWarp, then sets the arrival anim FieldCB_FallWarpExit (the player falls from the
 *  top of the screen + camera shake).
 *  Port ADAPTATION: `DoDiveWarp` (overworld.ts, via the anti-TDZ bridge) pushes the
 *  pending-warp from the destination set upstream; we re-label this
 *  pending-warp as kind 'fall' (executeWarp Phase 5 → FieldCB_FallWarpExit,
 *  precedent 'fly'). We also set `gFieldCallback = FieldCB_FallWarpExit` for the
 *  RunFieldCallback path (script path).
 *  ⚠️ DEBT (end to end): the fall destination is set by the scrcmd
 *  `warphole` → `SetWarpDestinationToFixedHoleWarp` (scrcmd.ts LOCKED +
 *  fixed-hole-warp not ported in overworld.ts). Without a dest, DoDiveWarp pushes
 *  nothing outside the dive path → DoFallWarp stays INERT in-game until this upstream
 *  wiring (cracked-floor trigger + fixed-hole dest) is done by the pilot. */
export function DoFallWarp(): void {
  _owDoDiveWarp?.();
  const p = _owGetPendingWarp?.();
  if (p) _owSetPendingWarp?.(p.warp, 'fall');
  (globalThis as Record<string, unknown>).gFieldCallback =
    (globalThis as Record<string, unknown>).__FieldCB_FallWarpExit;
}
// globalThis bridge (read by specials-registry, anti-cycle) — see the section below.
(globalThis as Record<string, unknown>).__DoFallWarp = DoFallWarp;

// ─── Spin-enter warp (teleport / Aqua Hideout) — 1:1 field_screen_effect.c:298/1000 ─
// #define tState data[0]. The player descends spinning onto the arrival tile.

/** 1:1 decomp `static void Task_SpinEnterWarp(u8 taskId)` (field_screen_effect.c:1000). */
function Task_SpinEnterWarp(taskId: number): void {
  switch (gTasks[taskId].data[0]) {   // tState
    case 0:
      _FreezeObjectEvents?.();
      LockPlayerFieldControls();
      _DoPlayerSpinEntrance?.();
      gTasks[taskId].data[0]++;
      break;
    case 1:
      if (WaitForWeatherFadeIn() && _IsPlayerSpinEntranceActive?.() !== true) {
        _UnfreezeObjectEvents?.();
        UnlockPlayerFieldControls();
        DestroyTask(taskId);
      }
      break;
  }
}

/** 1:1 decomp `static void FieldCB_SpinEnterWarp(void)` (field_screen_effect.c:298):
 *    Overworld_PlaySpecialMapMusic();
 *    WarpFadeInScreen();
 *    PlaySE(SE_WARP_OUT);
 *    CreateTask(Task_SpinEnterWarp, 10);
 *    LockPlayerFieldControls();
 *  Port ADAPTATION: `WarpFadeInScreen` is played by executeWarp Phase 4 (precedent
 *  FieldCallback_FlyIntoMap, port-adapted WITHOUT a re-fade) → we do NOT replay the fade here
 *  (to avoid a double fade). Set as the arrival entry for the 'aqua_teleport' kind. */
export function FieldCB_SpinEnterWarp(): void {
  Overworld_PlaySpecialMapMusic();
  PlaySE(SE_WARP_OUT);
  _createTask(Task_SpinEnterWarp, 10);
  LockPlayerFieldControls();
}
// Exposed for 'aqua_teleport' wiring (locked warp path — see OverworldScene Phase 5).
(globalThis as Record<string, unknown>).__FieldCB_SpinEnterWarp = FieldCB_SpinEnterWarp;

// ═══════════════════════════════════════════════════════════════════════════
// ESCALATOR + LAVARIDGE GYM WARPS — 1:1 transcription (INERT)
// ═══════════════════════════════════════════════════════════════════════════
//
// SOURCE OF TRUTH:
//  - Wrappers `DoEscalatorWarp` / `DoLavaridgeGymB1FWarp` / `DoLavaridgeGym1FWarp`
//    = field_screen_effect.c:528-543 (= THIS file on the decomp side).
//  - Families `StartEscalatorWarp` / `Task_EscalatorWarpOut`/`In` (+ FieldCB) and
//    `StartLavaridgeGym*Warp` / `Task_LavaridgeGym*` (+ FieldCB) = field_effect.c:
//    1562-1826 (escalator) and 1948-2223 (lavaridge). The 1:1 home of these tasks
//    would be `field_effect_helpers.ts` (like `FieldCallback_FlyIntoMap` /
//    `FieldCB_FallWarpExit`, wired by 485297625/573549591), OUTSIDE
//    my scope this round → HOSTED here (precedent: `Task_SpinEnterWarp` hosted
//    here although it does come from field_screen_effect.c; the file deviation is
//    noted here). The pilot may move them to field_effect_helpers.
//
// ── WHY INERT (not wired in executeWarp) ────────────────────────────────────
// The port REPLACED the decomp model "self-driven task →
// WarpFadeOutScreen → WarpIntoMap → SetMainCallback2(CB2_LoadMap) → gFieldCallback"
// with the asynchronous adaptation `OverworldScene.executeWarp` (fade-out → async load →
// fade-in → exit-task), exactly as for fly/fall/spin where ONLY the arrival
// (FieldCB) is ported 1:1, executeWarp owning fade+load. Consequences:
//   1. `WarpFadeOutScreen` / `WarpFadeInScreen` / `CB2_LoadMap` are NOT
//      symbols exported by the port → the decomp call sites are transcribed
//      via lazy accesses that stay NULL (INERT, never fires). The real
//      wiring path = executeWarp (see the pilot plan at the end of the section).
//   2. LAVARIDGE depends on `FLDEFF_ASH_LAUNCH` / `FLDEFF_ASH_PUFF` (the ash geyser /
//      the puff), whose handlers `FldEff_AshLaunch` / `FldEff_AshPuff`
//      + `FLDEFFOBJ_ASH_*` templates live in field_effect.c → field_effect.ts,
//      NOT PORTED and OUTSIDE my scope. The Lavaridge tasks gate on
//      `gSprites[data[1]].animCmdIndex` (ash sprite) which would never advance → HANG.
//      So Lavaridge CANNOT be wired without this upstream debt (Rule 1:
//      untranscribable within my scope → transcribed INERT + reported).
//   3. These tasks manipulate `sprite->oam.priority` / `sprite->subspriteMode =
//      SUBSPRITES_IGNORE_PRIORITY` / `sprite->centerToCornerVecY` / `gSpriteCoordOffsetY`
//      whose renderer model in the port differs (priority via oamIndex, subspriteMode
//      = string union). Accessed via documented shims (INERT) → to reconnect at wiring time.
//
// ── WIRING PLAN FOR THE PILOT (IN-GAME test MANDATORY, Rule 5) ──────────────
// The triggering metatiles are ALREADY mapped (field_control_avatar.ts LOCKED,
// already done): getWarpKindFor → 'escalator_up'/'escalator_down'/'lavaridge_b1f'/
// 'lavaridge_1f' → setPendingWarp → executeWarp(kind). executeWarp therefore already
// receives these kinds. Remaining (pilot side, executeWarp):
//   A. ESCALATOR: Phase 1 pre-anim of GOING UP/DOWN (= EscalatorWarpOut ride,
//      RideUp/DownEscalatorOut) modelled on 'door' (inline Task_DoDoorWarp);
//      then Phase 5 arrival = `FieldCallback_EscalatorWarpIn` (below) modelled on
//      fly/fall/spin. StartEscalator/StopEscalator (fldeff_escalator.ts) OK.
//   B. LAVARIDGE: BLOCKED until FLDEFF_ASH_LAUNCH/PUFF (field_effect.ts) are
//      ported. Once ported: b1f arrival = `FieldCB_LavaridgeGymB1FWarpExit`,
//      1f arrival = `FieldCB_FallWarpExit` (already ported), pre-anim = Task_Lavaridge*.
//
// The 3 wrappers + the families are exposed at the end of the section (__* bridges).

// ─── Lazy refs (guard the ESM boot cycle, see the file's discipline) ─
// INERT: if a ref stays null, the function never fires (no runtime wiring).
let _CameraObjectFreeze: (() => void) | null = null;
let _CameraObjectReset: (() => void) | null = null;
let _ObjectEventIsMovementOverridden: ((oe: unknown) => boolean) | null = null;
let _ObjectEventClearHeldMovementIfFinished: ((oe: unknown) => boolean) | null = null;
let _ObjectEventClearHeldMovementIfActive: ((oe: unknown) => void) | null = null;
let _ObjectEventSetHeldMovement: ((oe: unknown, action: number) => void) | null = null;
let _GetFaceDirectionMovementAction: ((dir: number) => number) | null = null;
let _GetWalkNormalMovementAction: ((dir: number) => number) | null = null;
let _GetJumpMovementAction: ((dir: number) => number) | null = null;
let _GetWalkInPlaceFasterMovementAction: ((dir: number) => number) | null = null;
let _gObjectEvents: Array<Record<string, unknown>> | null = null;
import('./event_object_movement').then((m) => {
  _CameraObjectFreeze = m.CameraObjectFreeze;
  _CameraObjectReset = m.CameraObjectReset;
  _ObjectEventIsMovementOverridden = m.ObjectEventIsMovementOverridden as unknown as (oe: unknown) => boolean;
  _ObjectEventClearHeldMovementIfFinished = m.ObjectEventClearHeldMovementIfFinished as unknown as (oe: unknown) => boolean;
  _ObjectEventClearHeldMovementIfActive = m.ObjectEventClearHeldMovementIfActive as unknown as (oe: unknown) => void;
  _ObjectEventSetHeldMovement = m.ObjectEventSetHeldMovement as unknown as (oe: unknown, action: number) => void;
  _GetFaceDirectionMovementAction = m.GetFaceDirectionMovementAction as unknown as (dir: number) => number;
  _GetWalkNormalMovementAction = m.GetWalkNormalMovementAction as unknown as (dir: number) => number;
  _GetJumpMovementAction = m.GetJumpMovementAction as unknown as (dir: number) => number;
  // GetWalkInPlaceFasterMovementAction (event_object_movement.c:4973) is NOT ported
  // (the port has InPlaceFast/WalkFaster but not InPlaceFaster) → stays null (INERT, Lavaridge
  // not wired). The pilot ports it at Lavaridge wiring time (Rule 1: no invented substitute).
  _GetWalkInPlaceFasterMovementAction =
    ((m as unknown as Record<string, unknown>).GetWalkInPlaceFasterMovementAction as ((dir: number) => number) | undefined) ?? null;
  _gObjectEvents = m.gObjectEvents as unknown as Array<Record<string, unknown>>;
}).catch((e) => console.error('[field_screen_effect] import event_object_movement (escalator/lavaridge) failed', e));

let _gPlayerAvatar: { spriteId: number; objectEventId: number; preventStep: boolean } | null = null;
let _GetPlayerFacingDirection: (() => number) | null = null;
import('./field_player_avatar').then((m) => {
  _gPlayerAvatar = m.gPlayerAvatar as unknown as { spriteId: number; objectEventId: number; preventStep: boolean };
  _GetPlayerFacingDirection = m.GetPlayerFacingDirection;
}).catch((e) => console.error('[field_screen_effect] import field_player_avatar (escalator/lavaridge) failed', e));

let _StartEscalator: ((goingUp: boolean) => void) | null = null;
let _StopEscalator: (() => void) | null = null;
let _IsEscalatorMoving: (() => boolean) | null = null;
import('./fldeff_escalator').then((m) => {
  _StartEscalator = m.StartEscalator;
  _StopEscalator = m.StopEscalator;
  _IsEscalatorMoving = m.IsEscalatorMoving;
}).catch((e) => console.error('[field_screen_effect] import fldeff_escalator failed', e));

let _FieldEffectStart: ((id: number) => number) | null = null;
let _FieldEffectActiveListContains: ((id: number) => boolean) | null = null;
let _gFieldEffectArguments: number[] | null = null;
import('./field_effect').then((m) => {
  _FieldEffectStart = m.FieldEffectStart;
  _FieldEffectActiveListContains = m.FieldEffectActiveListContains;
  _gFieldEffectArguments = m.gFieldEffectArguments;
}).catch((e) => console.error('[field_screen_effect] import field_effect (ash fldeff) failed', e));

let _WarpIntoMap: (() => void) | null = null;
let _TryFadeOutOldMapMusic: (() => void) | null = null;
let _BGMusicStopped: (() => boolean) | null = null;
// _owGetPendingWarp/_owSetPendingWarp already captured above (overworld anti-TDZ).
import('./overworld').then((m) => {
  _WarpIntoMap = m.WarpIntoMap;
  _TryFadeOutOldMapMusic = m.TryFadeOutOldMapMusic;
  _BGMusicStopped = m.BGMusicStopped;
}).catch((e) => console.error('[field_screen_effect] import overworld (warp/music escalator) failed', e));

// Symbols NOT exported by the port (the decomp calls them; here INERT):
//   WarpFadeOutScreen / WarpFadeInScreen / SetMainCallback2(CB2_LoadMap).
// The real path = executeWarp (fade+load). Lazy access via globalThis (they stay
// null → INERT no-op), with a LOUD error if ever called without wiring (Rule 3).
function _WarpFadeOutScreen(): void {
  const f = (globalThis as Record<string, unknown>).__WarpFadeOutScreen as (() => void) | undefined;
  if (f) f(); else console.error('[field_screen_effect] WarpFadeOutScreen missing (port = executeWarp) — escalator/lavaridge INERT');
}
function _WarpFadeInScreen(): void {
  const f = (globalThis as Record<string, unknown>).__WarpFadeInScreen as (() => void) | undefined;
  if (f) f(); else console.error('[field_screen_effect] WarpFadeInScreen missing (port = executeWarp) — escalator/lavaridge INERT');
}
function _SetMainCallback2_LoadMap(): void {
  const f = (globalThis as Record<string, unknown>).__SetMainCallback2LoadMap as (() => void) | undefined;
  if (f) f(); else console.error('[field_screen_effect] CB2_LoadMap missing (port = executeWarp) — escalator/lavaridge INERT');
}
/** Live runtime (window.__rt) — gSprites / gSpriteCoordOffsetY / gPaletteFade
 *  (renderer state not exported as a module; see memory "runtime live = window.__rt"). */
function _runtime(): Record<string, unknown> {
  return ((globalThis as Record<string, unknown>).__rt as Record<string, unknown> | undefined) ?? {};
}
function _playerSprite(): Record<string, unknown> | undefined {
  const spr = _runtime().gSprites as Array<Record<string, unknown>> | undefined;
  if (!spr || !_gPlayerAvatar) return undefined;
  return spr[_gPlayerAvatar.spriteId];
}
function _spriteAt(id: number): Record<string, unknown> | undefined {
  const spr = _runtime().gSprites as Array<Record<string, unknown>> | undefined;
  return spr ? spr[id] : undefined;
}
function _playerObjEvent(): Record<string, unknown> | undefined {
  if (!_gObjectEvents || !_gPlayerAvatar) return undefined;
  return _gObjectEvents[_gPlayerAvatar.objectEventId];
}
function _paletteFadeActive(): boolean {
  const pf = _runtime().gPaletteFade as { active?: boolean } | undefined;
  return pf?.active === true;
}
/** 1:1 `SUBSPRITES_IGNORE_PRIORITY` (include/sprite.h) = 2 (decomp model; the port
 *  uses a string union for subspriteMode → shim at wiring time, see the section comment). */
const SUBSPRITES_IGNORE_PRIORITY = 2;

// ─── DoEscalatorWarp / DoLavaridge* — 1:1 field_screen_effect.c:528-543 ───────

/** 1:1 decomp `void DoEscalatorWarp(u8 metatileBehavior)` (field_screen_effect.c:528):
 *    LockPlayerFieldControls();
 *    StartEscalatorWarp(metatileBehavior, 10); */
export function DoEscalatorWarp(metatileBehavior: number): void {
  LockPlayerFieldControls();
  StartEscalatorWarp(metatileBehavior, 10);
}

/** 1:1 decomp `void DoLavaridgeGymB1FWarp(void)` (field_screen_effect.c:534):
 *    LockPlayerFieldControls();
 *    StartLavaridgeGymB1FWarp(10); */
export function DoLavaridgeGymB1FWarp(): void {
  LockPlayerFieldControls();
  StartLavaridgeGymB1FWarp(10);
}

/** 1:1 decomp `void DoLavaridgeGym1FWarp(void)` (field_screen_effect.c:540):
 *    LockPlayerFieldControls();
 *    StartLavaridgeGym1FWarp(10); */
export function DoLavaridgeGym1FWarp(): void {
  LockPlayerFieldControls();
  StartLavaridgeGym1FWarp(10);
}

// ─── ESCALATOR — 1:1 field_effect.c:1562-1826 ───────────────────────────────
// #define tState data[0] ; #define tGoingUp data[1]. The subfuncs take the
// taskId and read gTasks[taskId].data (adaptation of the decomp `struct Task *task`,
// same style as the tasks in this file). The `while(funcs[state](task))` loop
// is reproduced in Task_EscalatorWarpOut/In.
const _E_tState = 0, _E_tGoingUp = 1;

/** 1:1 `void StartEscalatorWarp(u8 metatileBehavior, u8 priority)` (field_effect.c:1562). */
export function StartEscalatorWarp(metatileBehavior: number, priority: number): void {
  const taskId = _createTask(Task_EscalatorWarpOut, priority);
  gTasks[taskId].data[_E_tGoingUp] = 0;   // FALSE
  if (metatileBehavior === MB_UP_ESCALATOR) {
    gTasks[taskId].data[_E_tGoingUp] = 1; // TRUE
  }
}

const sEscalatorWarpOutFieldEffectFuncs: ReadonlyArray<(taskId: number) => boolean> = [
  EscalatorWarpOut_Init,
  EscalatorWarpOut_WaitForPlayer,
  EscalatorWarpOut_Up_Ride,
  EscalatorWarpOut_Up_End,
  EscalatorWarpOut_Down_Ride,
  EscalatorWarpOut_Down_End,
];

/** 1:1 `static void Task_EscalatorWarpOut(u8 taskId)` (field_effect.c:1573). */
function Task_EscalatorWarpOut(taskId: number): void {
  while (sEscalatorWarpOutFieldEffectFuncs[gTasks[taskId].data[_E_tState]](taskId));
}

/** 1:1 `EscalatorWarpOut_Init` (field_effect.c:1580). */
function EscalatorWarpOut_Init(taskId: number): boolean {
  const d = gTasks[taskId].data;
  _FreezeObjectEvents?.();
  _CameraObjectFreeze?.();
  _StartEscalator?.(d[_E_tGoingUp] !== 0);
  d[_E_tState]++;
  return false;
}

/** 1:1 `EscalatorWarpOut_WaitForPlayer` (field_effect.c:1589). */
function EscalatorWarpOut_WaitForPlayer(taskId: number): boolean {
  const d = gTasks[taskId].data;
  const objectEvent = _playerObjEvent();
  if (!_ObjectEventIsMovementOverridden?.(objectEvent) || _ObjectEventClearHeldMovementIfFinished?.(objectEvent)) {
    _ObjectEventSetHeldMovement?.(objectEvent, _GetFaceDirectionMovementAction?.(_GetPlayerFacingDirection?.() ?? 0) ?? 0);
    d[_E_tState]++;
    d[2] = 0;
    d[3] = 0;
    if ((d[_E_tGoingUp] & 0xFF) === 0) {   // (u8)task->tGoingUp == FALSE
      d[_E_tState] = 4;  // jump to EscalatorWarpOut_Down_Ride
    }
    PlaySE(SE_ESCALATOR);
  }
  return false;
}

/** 1:1 `EscalatorWarpOut_Up_Ride` (field_effect.c:1610). */
function EscalatorWarpOut_Up_Ride(taskId: number): boolean {
  const d = gTasks[taskId].data;
  RideUpEscalatorOut(taskId);
  if (d[2] > 3) {
    FadeOutAtEndOfEscalator();
    d[_E_tState]++;
  }
  return false;
}

/** 1:1 `EscalatorWarpOut_Up_End` (field_effect.c:1621). */
function EscalatorWarpOut_Up_End(taskId: number): boolean {
  RideUpEscalatorOut(taskId);
  WarpAtEndOfEscalator();
  return false;
}

/** 1:1 `EscalatorWarpOut_Down_Ride` (field_effect.c:1628). */
function EscalatorWarpOut_Down_Ride(taskId: number): boolean {
  const d = gTasks[taskId].data;
  RideDownEscalatorOut(taskId);
  if (d[2] > 3) {
    FadeOutAtEndOfEscalator();
    d[_E_tState]++;
  }
  return false;
}

/** 1:1 `EscalatorWarpOut_Down_End` (field_effect.c:1639). */
function EscalatorWarpOut_Down_End(taskId: number): boolean {
  RideDownEscalatorOut(taskId);
  WarpAtEndOfEscalator();
  return false;
}

/** 1:1 `static void RideUpEscalatorOut(struct Task *task)` (field_effect.c:1646). */
function RideUpEscalatorOut(taskId: number): void {
  const d = gTasks[taskId].data;
  const sprite = _playerSprite();
  if (sprite) {
    sprite.x2 = Cos(0x84, d[2]);
    sprite.y2 = Sin(0x94, d[2]);
  }
  d[3]++;
  if (d[3] & 1) {
    d[2]++;
  }
}

/** 1:1 `static void RideDownEscalatorOut(struct Task *task)` (field_effect.c:1660). */
function RideDownEscalatorOut(taskId: number): void {
  const d = gTasks[taskId].data;
  const sprite = _playerSprite();
  if (sprite) {
    sprite.x2 = Cos(0x7c, d[2]);
    sprite.y2 = Sin(0x76, d[2]);
  }
  d[3]++;
  if (d[3] & 1) {
    d[2]++;
  }
}

/** 1:1 `static void FadeOutAtEndOfEscalator(void)` (field_effect.c:1674). */
function FadeOutAtEndOfEscalator(): void {
  _TryFadeOutOldMapMusic?.();
  _WarpFadeOutScreen();
}

/** 1:1 `static void WarpAtEndOfEscalator(void)` (field_effect.c:1680). */
function WarpAtEndOfEscalator(): void {
  if (!_paletteFadeActive() && _BGMusicStopped?.() === true) {
    _StopEscalator?.();
    _WarpIntoMap?.();
    (globalThis as Record<string, unknown>).gFieldCallback = FieldCallback_EscalatorWarpIn;
    _SetMainCallback2_LoadMap();
    DestroyTask(FindTaskIdByFunc(Task_EscalatorWarpOut));
  }
}

/** 1:1 `static void FieldCallback_EscalatorWarpIn(void)` (field_effect.c:1691). */
export function FieldCallback_EscalatorWarpIn(): void {
  Overworld_PlaySpecialMapMusic();
  _WarpFadeInScreen();
  LockPlayerFieldControls();
  _createTask(Task_EscalatorWarpIn, 0);
  (globalThis as Record<string, unknown>).gFieldCallback = null;
}

const sEscalatorWarpInFieldEffectFuncs: ReadonlyArray<(taskId: number) => boolean> = [
  EscalatorWarpIn_Init,
  EscalatorWarpIn_Down_Init,
  EscalatorWarpIn_Down_Ride,
  EscalatorWarpIn_Up_Init,
  EscalatorWarpIn_Up_Ride,
  EscalatorWarpIn_WaitForMovement,
  EscalatorWarpIn_End,
];

/** 1:1 `static void Task_EscalatorWarpIn(u8 taskId)` (field_effect.c:1702). */
function Task_EscalatorWarpIn(taskId: number): void {
  while (sEscalatorWarpInFieldEffectFuncs[gTasks[taskId].data[_E_tState]](taskId));
}

/** 1:1 `EscalatorWarpIn_Init` (field_effect.c:1709). */
function EscalatorWarpIn_Init(taskId: number): boolean {
  const d = gTasks[taskId].data;
  _CameraObjectFreeze?.();
  const objectEvent = _playerObjEvent();
  _ObjectEventSetHeldMovement?.(objectEvent, _GetFaceDirectionMovementAction?.(3 /* DIR_EAST */) ?? 0);
  const coords = _playerGetDestCoordsInline();
  let behavior = MapGridGetMetatileBehaviorAt(coords.x, coords.y);
  d[_E_tState]++;
  d[1] = 16;
  if (behavior === MB_DOWN_ESCALATOR) {
    // dest = down escalator → the player rides up
    behavior = 1;   // TRUE
    d[_E_tState] = 3;   // jump to EscalatorWarpIn_Up_Init
  } else {  // MB_UP_ESCALATOR → riding down
    behavior = 0;   // FALSE
  }
  _StartEscalator?.(behavior !== 0);
  return true;
}

/** 1:1 `EscalatorWarpIn_Down_Init` (field_effect.c:1739). */
function EscalatorWarpIn_Down_Init(taskId: number): boolean {
  const d = gTasks[taskId].data;
  const sprite = _playerSprite();
  if (sprite) {
    sprite.x2 = Cos(0x84, d[1]);
    sprite.y2 = Sin(0x94, d[1]);
  }
  d[_E_tState]++;
  return false;
}

/** 1:1 `EscalatorWarpIn_Down_Ride` (field_effect.c:1750). */
function EscalatorWarpIn_Down_Ride(taskId: number): boolean {
  const d = gTasks[taskId].data;
  const sprite = _playerSprite();
  if (sprite) {
    sprite.x2 = Cos(0x84, d[1]);
    sprite.y2 = Sin(0x94, d[1]);
  }
  d[2]++;
  if (d[2] & 1) {
    d[1]--;
  }
  if (d[1] === 0) {
    if (sprite) { sprite.x2 = 0; sprite.y2 = 0; }
    d[_E_tState] = 5;
  }
  return false;
}

/** 1:1 `EscalatorWarpIn_Up_Init` (field_effect.c:1768). */
function EscalatorWarpIn_Up_Init(taskId: number): boolean {
  const d = gTasks[taskId].data;
  const sprite = _playerSprite();
  if (sprite) {
    sprite.x2 = Cos(0x7c, d[1]);
    sprite.y2 = Sin(0x76, d[1]);
  }
  d[_E_tState]++;
  return false;
}

/** 1:1 `EscalatorWarpIn_Up_Ride` (field_effect.c:1779). */
function EscalatorWarpIn_Up_Ride(taskId: number): boolean {
  const d = gTasks[taskId].data;
  const sprite = _playerSprite();
  if (sprite) {
    sprite.x2 = Cos(0x7c, d[1]);
    sprite.y2 = Sin(0x76, d[1]);
  }
  d[2]++;
  if (d[2] & 1) {
    d[1]--;
  }
  if (d[1] === 0) {
    if (sprite) { sprite.x2 = 0; sprite.y2 = 0; }
    d[_E_tState]++;
  }
  return false;
}

/** 1:1 `EscalatorWarpIn_WaitForMovement` (field_effect.c:1797). */
function EscalatorWarpIn_WaitForMovement(taskId: number): boolean {
  const d = gTasks[taskId].data;
  if (_IsEscalatorMoving?.()) {
    return false;
  }
  _StopEscalator?.();
  d[_E_tState]++;
  return true;
}

/** 1:1 `EscalatorWarpIn_End` (field_effect.c:1808). */
function EscalatorWarpIn_End(taskId: number): boolean {
  const objectEvent = _playerObjEvent();
  if (_ObjectEventClearHeldMovementIfFinished?.(objectEvent)) {
    _CameraObjectReset?.();
    UnlockPlayerFieldControls();
    _ObjectEventSetHeldMovement?.(objectEvent, _GetWalkNormalMovementAction?.(3 /* DIR_EAST */) ?? 0);
    DestroyTask(FindTaskIdByFunc(Task_EscalatorWarpIn));
  }
  return false;
}

/** Inline of `PlayerGetDestCoords(&x, &y)` — INTERNAL coords (map+MAP_OFFSET).
 *  `getMetatileBehaviorAtPlayerPos` (above) already reads pos+MAP_OFFSET; here we
 *  return the pair for MapGridGetMetatileBehaviorAt. */
function _playerGetDestCoordsInline(): { x: number; y: number } {
  return { x: gSaveBlock1Ptr.pos.x + MAP_OFFSET, y: gSaveBlock1Ptr.pos.y + MAP_OFFSET };
}

// ─── LAVARIDGE GYM B1F WARP (geyser) — 1:1 field_effect.c:1948-2126 ──────────
// data[0] = state. The subfuncs take taskId; objectEvent/sprite are fetched
// via gObjectEvents[gPlayerAvatar.objectEventId] / gSprites[gPlayerAvatar.spriteId]
// (= the exact args of the decomp dispatcher). BLOCKED IN-GAME: FLDEFF_ASH_LAUNCH/PUFF
// not ported (see the section header). oam.priority/subspriteMode = documented shims.

/** 1:1 `void StartLavaridgeGymB1FWarp(u8 priority)` (field_effect.c:1948). */
export function StartLavaridgeGymB1FWarp(priority: number): void {
  _createTask(Task_LavaridgeGymB1FWarp, priority);
}

const sLavaridgeGymB1FWarpEffectFuncs: ReadonlyArray<(taskId: number) => boolean> = [
  LavaridgeGymB1FWarpEffect_Init,
  LavaridgeGymB1FWarpEffect_CameraShake,
  LavaridgeGymB1FWarpEffect_Launch,
  LavaridgeGymB1FWarpEffect_Rise,
  LavaridgeGymB1FWarpEffect_FadeOut,
  LavaridgeGymB1FWarpEffect_Warp,
];

/** 1:1 `static void Task_LavaridgeGymB1FWarp(u8 taskId)` (field_effect.c:1953). */
function Task_LavaridgeGymB1FWarp(taskId: number): void {
  while (sLavaridgeGymB1FWarpEffectFuncs[gTasks[taskId].data[0]](taskId));
}

/** 1:1 `LavaridgeGymB1FWarpEffect_Init` (field_effect.c:1958). */
function LavaridgeGymB1FWarpEffect_Init(taskId: number): boolean {
  const task = gTasks[taskId].data;
  const objectEvent = _playerObjEvent();
  _FreezeObjectEvents?.();
  _CameraObjectFreeze?.();
  SetCameraPanningCallback(null);
  if (_gPlayerAvatar) _gPlayerAvatar.preventStep = true;
  if (objectEvent) objectEvent.fixedPriority = 1;
  task[1] = 1;
  task[0]++;
  return true;
}

/** 1:1 `LavaridgeGymB1FWarpEffect_CameraShake` (field_effect.c:1969). */
function LavaridgeGymB1FWarpEffect_CameraShake(taskId: number): boolean {
  const task = gTasks[taskId].data;
  SetCameraPanning(0, task[1]);
  task[1] = -task[1];
  task[2]++;
  if (task[2] > 7) {
    task[2] = 0;
    task[0]++;
  }
  return false;
}

/** 1:1 `LavaridgeGymB1FWarpEffect_Launch` (field_effect.c:1982). */
function LavaridgeGymB1FWarpEffect_Launch(taskId: number): boolean {
  const task = gTasks[taskId].data;
  const objectEvent = _playerObjEvent();
  const sprite = _playerSprite();
  if (sprite) sprite.y2 = 0;
  task[3] = 1;
  if (_gFieldEffectArguments && objectEvent && sprite) {
    _gFieldEffectArguments[0] = (objectEvent.currentCoords as { x: number }).x;
    _gFieldEffectArguments[1] = (objectEvent.currentCoords as { y: number }).y;
    _gFieldEffectArguments[2] = (sprite.subpriority as number) - 1;
    _gFieldEffectArguments[3] = _oamPriority(sprite);
  }
  _FieldEffectStart?.(FLDEFF_ASH_LAUNCH);
  PlaySE(SE_M_EXPLOSION);
  task[0]++;
  return true;
}

/** 1:1 `LavaridgeGymB1FWarpEffect_Rise` (field_effect.c:2000). */
function LavaridgeGymB1FWarpEffect_Rise(taskId: number): boolean {
  const task = gTasks[taskId].data;
  const objectEvent = _playerObjEvent();
  const sprite = _playerSprite();
  let centerToCornerVecY: number;
  SetCameraPanning(0, task[1]);
  if ((task[1] = -task[1], ++task[2] <= 17)) {
    if (!(task[2] & 1) && (task[1] <= 3)) {
      task[1] <<= 1;
    }
  } else if (!(task[2] & 4) && (task[1] > 0)) {
    task[1] >>= 1;
  }
  if (sprite && task[2] > 6) {
    const ctcv = (sprite.centerToCornerVecY as number) | 0;
    const coordOffY = (_runtime().gSpriteCoordOffsetY as number) | 0;
    centerToCornerVecY = -(ctcv << 1);
    if ((sprite.y2 as number) > -((sprite.y as number) + ctcv + coordOffY + centerToCornerVecY)) {
      sprite.y2 = (sprite.y2 as number) - task[3];
      if (task[3] <= 7) {
        task[3]++;
      }
    } else {
      task[4] = 1;
    }
  }
  if (sprite && task[5] === 0 && (sprite.y2 as number) < -0x10) {
    task[5]++;
    if (objectEvent) objectEvent.fixedPriority = 1;
    _setOamPriority(sprite, 1);
    sprite.subspriteMode = SUBSPRITES_IGNORE_PRIORITY;   // shim (port: string union)
  }
  if (task[1] === 0 && task[4] !== 0) {
    task[0]++;
  }
  return false;
}

/** 1:1 `LavaridgeGymB1FWarpEffect_FadeOut` (field_effect.c:2040). */
function LavaridgeGymB1FWarpEffect_FadeOut(taskId: number): boolean {
  const task = gTasks[taskId].data;
  _TryFadeOutOldMapMusic?.();
  _WarpFadeOutScreen();
  task[0]++;
  return false;
}

/** 1:1 `LavaridgeGymB1FWarpEffect_Warp` (field_effect.c:2048). */
function LavaridgeGymB1FWarpEffect_Warp(taskId: number): boolean {
  if (!_paletteFadeActive() && _BGMusicStopped?.() === true) {
    _WarpIntoMap?.();
    (globalThis as Record<string, unknown>).gFieldCallback = FieldCB_LavaridgeGymB1FWarpExit;
    _SetMainCallback2_LoadMap();
    DestroyTask(FindTaskIdByFunc(Task_LavaridgeGymB1FWarp));
  }
  return false;
}

/** 1:1 `static void FieldCB_LavaridgeGymB1FWarpExit(void)` (field_effect.c:2062). */
export function FieldCB_LavaridgeGymB1FWarpExit(): void {
  Overworld_PlaySpecialMapMusic();
  _WarpFadeInScreen();
  LockPlayerFieldControls();
  (globalThis as Record<string, unknown>).gFieldCallback = null;
  _createTask(Task_LavaridgeGymB1FWarpExit, 0);
}

const sLavaridgeGymB1FWarpExitEffectFuncs: ReadonlyArray<(taskId: number) => boolean> = [
  LavaridgeGymB1FWarpExitEffect_Init,
  LavaridgeGymB1FWarpExitEffect_StartPopOut,
  LavaridgeGymB1FWarpExitEffect_PopOut,
  LavaridgeGymB1FWarpExitEffect_End,
];

/** 1:1 `static void Task_LavaridgeGymB1FWarpExit(u8 taskId)` (field_effect.c:2071). */
function Task_LavaridgeGymB1FWarpExit(taskId: number): void {
  while (sLavaridgeGymB1FWarpExitEffectFuncs[gTasks[taskId].data[0]](taskId));
}

/** 1:1 `LavaridgeGymB1FWarpExitEffect_Init` (field_effect.c:2076). */
function LavaridgeGymB1FWarpExitEffect_Init(taskId: number): boolean {
  const task = gTasks[taskId].data;
  const objectEvent = _playerObjEvent();
  _CameraObjectFreeze?.();
  _FreezeObjectEvents?.();
  if (_gPlayerAvatar) _gPlayerAvatar.preventStep = true;
  if (objectEvent) objectEvent.invisible = true;
  task[0]++;
  return false;
}

/** 1:1 `LavaridgeGymB1FWarpExitEffect_StartPopOut` (field_effect.c:2086). */
function LavaridgeGymB1FWarpExitEffect_StartPopOut(taskId: number): boolean {
  const task = gTasks[taskId].data;
  const objectEvent = _playerObjEvent();
  const sprite = _playerSprite();
  if (IsWeatherNotFadingIn()) {
    if (_gFieldEffectArguments && objectEvent && sprite) {
      _gFieldEffectArguments[0] = (objectEvent.currentCoords as { x: number }).x;
      _gFieldEffectArguments[1] = (objectEvent.currentCoords as { y: number }).y;
      _gFieldEffectArguments[2] = (sprite.subpriority as number) - 1;
      _gFieldEffectArguments[3] = _oamPriority(sprite);
    }
    task[1] = _FieldEffectStart?.(FLDEFF_ASH_PUFF) ?? 0;
    task[0]++;
  }
  return false;
}

/** 1:1 `LavaridgeGymB1FWarpExitEffect_PopOut` (field_effect.c:2100). */
function LavaridgeGymB1FWarpExitEffect_PopOut(taskId: number): boolean {
  const task = gTasks[taskId].data;
  const objectEvent = _playerObjEvent();
  const sprite = _spriteAt(task[1]);
  if (sprite && (sprite.animCmdIndex as number) > 1) {
    task[0]++;
    if (objectEvent) objectEvent.invisible = false;
    _CameraObjectReset?.();
    PlaySE(SE_M_DIG);
    _ObjectEventSetHeldMovement?.(objectEvent, _GetJumpMovementAction?.(3 /* DIR_EAST */) ?? 0);
  }
  return false;
}

/** 1:1 `LavaridgeGymB1FWarpExitEffect_End` (field_effect.c:2114). */
function LavaridgeGymB1FWarpExitEffect_End(taskId: number): boolean {
  const objectEvent = _playerObjEvent();
  if (_ObjectEventClearHeldMovementIfFinished?.(objectEvent)) {
    if (_gPlayerAvatar) _gPlayerAvatar.preventStep = false;
    UnlockPlayerFieldControls();
    _UnfreezeObjectEvents?.();
    DestroyTask(FindTaskIdByFunc(Task_LavaridgeGymB1FWarpExit));
  }
  return false;
}

// ─── LAVARIDGE GYM 1F WARP (ash fall) — 1:1 field_effect.c:2143-2223 ─────

/** 1:1 `void StartLavaridgeGym1FWarp(u8 priority)` (field_effect.c:2143). */
export function StartLavaridgeGym1FWarp(priority: number): void {
  _createTask(Task_LavaridgeGym1FWarp, priority);
}

const sLavaridgeGym1FWarpEffectFuncs: ReadonlyArray<(taskId: number) => boolean> = [
  LavaridgeGym1FWarpEffect_Init,
  LavaridgeGym1FWarpEffect_AshPuff,
  LavaridgeGym1FWarpEffect_Disappear,
  LavaridgeGym1FWarpEffect_FadeOut,
  LavaridgeGym1FWarpEffect_Warp,
];

/** 1:1 `static void Task_LavaridgeGym1FWarp(u8 taskId)` (field_effect.c:2148). */
function Task_LavaridgeGym1FWarp(taskId: number): void {
  while (sLavaridgeGym1FWarpEffectFuncs[gTasks[taskId].data[0]](taskId));
}

/** 1:1 `LavaridgeGym1FWarpEffect_Init` (field_effect.c:2153). */
function LavaridgeGym1FWarpEffect_Init(taskId: number): boolean {
  const task = gTasks[taskId].data;
  const objectEvent = _playerObjEvent();
  _FreezeObjectEvents?.();
  _CameraObjectFreeze?.();
  if (_gPlayerAvatar) _gPlayerAvatar.preventStep = true;
  if (objectEvent) objectEvent.fixedPriority = 1;
  task[0]++;
  return false;
}

/** 1:1 `LavaridgeGym1FWarpEffect_AshPuff` (field_effect.c:2163). */
function LavaridgeGym1FWarpEffect_AshPuff(taskId: number): boolean {
  const task = gTasks[taskId].data;
  const objectEvent = _playerObjEvent();
  const sprite = _playerSprite();
  if (_ObjectEventClearHeldMovementIfFinished?.(objectEvent)) {
    if (task[1] > 3) {
      if (_gFieldEffectArguments && objectEvent && sprite) {
        _gFieldEffectArguments[0] = (objectEvent.currentCoords as { x: number }).x;
        _gFieldEffectArguments[1] = (objectEvent.currentCoords as { y: number }).y;
        _gFieldEffectArguments[2] = (sprite.subpriority as number) - 1;
        _gFieldEffectArguments[3] = _oamPriority(sprite);
      }
      task[1] = _FieldEffectStart?.(FLDEFF_ASH_PUFF) ?? 0;
      task[0]++;
    } else {
      task[1]++;
      _ObjectEventSetHeldMovement?.(objectEvent,
        _GetWalkInPlaceFasterMovementAction?.(((objectEvent?.facingDirection as number) | 0)) ?? 0);
      PlaySE(SE_LAVARIDGE_FALL_WARP);
    }
  }
  return false;
}

/** 1:1 `LavaridgeGym1FWarpEffect_Disappear` (field_effect.c:2186). */
function LavaridgeGym1FWarpEffect_Disappear(taskId: number): boolean {
  const task = gTasks[taskId].data;
  const objectEvent = _playerObjEvent();
  const ashSprite = _spriteAt(task[1]);
  if (ashSprite && (ashSprite.animCmdIndex as number) === 2) {
    if (objectEvent) objectEvent.invisible = true;
    task[0]++;
  }
  return false;
}

/** 1:1 `LavaridgeGym1FWarpEffect_FadeOut` (field_effect.c:2197). */
function LavaridgeGym1FWarpEffect_FadeOut(taskId: number): boolean {
  const task = gTasks[taskId].data;
  if (!_FieldEffectActiveListContains?.(FLDEFF_ASH_PUFF)) {
    _TryFadeOutOldMapMusic?.();
    _WarpFadeOutScreen();
    task[0]++;
  }
  return false;
}

/** 1:1 `LavaridgeGym1FWarpEffect_Warp` (field_effect.c:2208). */
function LavaridgeGym1FWarpEffect_Warp(taskId: number): boolean {
  if (!_paletteFadeActive() && _BGMusicStopped?.() === true) {
    _WarpIntoMap?.();
    // 1:1: gFieldCallback = FieldCB_FallWarpExit (arrival reused — already ported in
    // field_effect_helpers.ts, exposed as __FieldCB_FallWarpExit, see DoFallWarp).
    (globalThis as Record<string, unknown>).gFieldCallback =
      (globalThis as Record<string, unknown>).__FieldCB_FallWarpExit;
    _SetMainCallback2_LoadMap();
    DestroyTask(FindTaskIdByFunc(Task_LavaridgeGym1FWarp));
  }
  return false;
}

// ── oam.priority shims (port: priority via oamIndex, no direct oam.priority field
// on DecompSprite — INERT, to reconnect at wiring time by the pilot). ──
function _oamPriority(sprite: Record<string, unknown>): number {
  const oam = sprite.oam as { priority?: number } | undefined;
  return oam?.priority ?? ((sprite.priority as number | undefined) ?? 0);
}
function _setOamPriority(sprite: Record<string, unknown>, value: number): void {
  const oam = sprite.oam as { priority?: number } | undefined;
  if (oam) oam.priority = value;
  else sprite.priority = value;
}

// ─── Pilot wiring (executeWarp): ABORT of the EXIT tasks ──────────
// executeWarp OWNS fade+load (precedent door/fly/fall): we let the 1:1 task play its exit
// anim (escalator ride / lavaridge rise+geyser) AND its fade (via the real
// __WarpFadeOutScreen shim), which FREEZES `WarpAtEndOf*`/`_Warp` (they gate on
// !paletteFadeActive). Once the fade has started (= anim finished), executeWarp destroys
// the task BEFORE its decomp `WarpIntoMap`/`CB2_LoadMap` (which it replaces with its own
// async load), then plays the 1:1 arrival in Phase 5. These Abort* functions clean the residual
// state (sprite x2/y2, camera panning) that the decomp task end would have reset to zero.

/** Aborts `Task_EscalatorWarpOut` (fade started): destroys the task + stops the escalator
 *  + resets the ride offset of the player sprite. */
export function AbortEscalatorWarpOut(): void {
  const id = FindTaskIdByFunc(Task_EscalatorWarpOut);
  if (id !== 0xFF) DestroyTask(id);
  _StopEscalator?.();
  const sprite = _playerSprite();
  if (sprite) { sprite.x2 = 0; sprite.y2 = 0; }
}

/** Aborts `Task_LavaridgeGymB1FWarp` (fade started): destroys the task + resets the camera
 *  panning (geyser shake) + the rise offset of the sprite. */
export function AbortLavaridgeGymB1FWarp(): void {
  const id = FindTaskIdByFunc(Task_LavaridgeGymB1FWarp);
  if (id !== 0xFF) DestroyTask(id);
  SetCameraPanning(0, 0);
  const sprite = _playerSprite();
  if (sprite) { sprite.y2 = 0; }
}

/** Aborts `Task_LavaridgeGym1FWarp` (fade started): destroys the task. */
export function AbortLavaridgeGym1FWarp(): void {
  const id = FindTaskIdByFunc(Task_LavaridgeGym1FWarp);
  if (id !== 0xFF) DestroyTask(id);
}

// ─── globalThis bridges (pilot wiring — anti-cycle, see __DoFallWarp) ────────
(globalThis as Record<string, unknown>).__DoEscalatorWarp = DoEscalatorWarp;
(globalThis as Record<string, unknown>).__DoLavaridgeGymB1FWarp = DoLavaridgeGymB1FWarp;
(globalThis as Record<string, unknown>).__DoLavaridgeGym1FWarp = DoLavaridgeGym1FWarp;
(globalThis as Record<string, unknown>).__FieldCallback_EscalatorWarpIn = FieldCallback_EscalatorWarpIn;
(globalThis as Record<string, unknown>).__FieldCB_LavaridgeGymB1FWarpExit = FieldCB_LavaridgeGymB1FWarpExit;

// ─── globalThis anti-cycle bridges (read by overworld/scrcmd without a static import) ─
// overworld.ts::InitCurrentFlashLevelScanlineEffect (1:1 overworld.c:1794) calls these
// fns at map load; a static import overworld→field_screen_effect (which already imports
// overworld) would close an ESM cycle at TDZ risk (see memory feedback-map-loader-var-tdz).
(globalThis as Record<string, unknown>).__WriteFlashScanlineEffectBuffer = WriteFlashScanlineEffectBuffer;
(globalThis as Record<string, unknown>).__WriteBattlePyramidViewScanlineEffectBuffer = WriteBattlePyramidViewScanlineEffectBuffer;
(globalThis as Record<string, unknown>).__SetupFlashScanlineParams = (): void => ScanlineEffect_SetParams(sFlashEffectParams);
// battle_setup reads globalThis.GetFlashLevel (FLASH battle transition in a cave).
(globalThis as Record<string, unknown>).GetFlashLevel = GetFlashLevel;
// scrcmd::ScrCmd_animateflash (FLASH move / cave opcode) via a bridge — a static import
// scrcmd→field_screen_effect (early eval edge) risks a TDZ (see memory).
(globalThis as Record<string, unknown>).__AnimateFlash = AnimateFlash;
(globalThis as Record<string, unknown>).__IsAnimateFlashActive = IsAnimateFlashActive;
// specials-registry (DoOrbEffect/FadeOutOrbEffect) via a bridge (same anti-cycle).
(globalThis as Record<string, unknown>).__DoOrbEffect = DoOrbEffect;
(globalThis as Record<string, unknown>).__FadeOutOrbEffect = FadeOutOrbEffect;
