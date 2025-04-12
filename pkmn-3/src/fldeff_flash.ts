/**
 * fldeff_flash.ts — 1:1 STRICT port (PARTIAL mirror) of `src/fldeff_flash.c`.
 *
 * Source of truth: refs/pokeemeraude/src/fldeff_flash.c
 *
 * FLASH HM branch (party menu): `FieldCallback_Flash` + `FldEff_UseFlash`. The bulk of
 * fldeff_flash.c (cave transitions BLDCNT/BLDALPHA via CB2_DoChangeMap
 * / TryDoMapTransition) is triggered at the cave entry/exit WARPS, NOT by
 * the move — separate workstream (not ported here, but what is ported is clean 1:1).
 *
 * `SetUpFieldMove_Flash` (cave condition + flag) is in party-screen.ts
 * (ESM cycle guard). It sets `gPostMenuFieldCallback = __FieldCallback_Flash`
 * (exposed below on globalThis). The cave dimness (per-scanline WIN0 window,
 * sFlashLevelToRadius) + the animateflash (→ REAL AnimateFlash) / setflashlevel opcodes
 * live in field_screen_effect.ts + scrcmd.ts.
 */

import { CreateFieldMoveTask } from './field_effect_helpers';
import { gFieldEffectArguments } from './field_effect';
import { FlagSet } from './engine/script/script-vars';
import { ScriptContext_SetupScript } from './script';
import { CreateTask, gTasks } from './task';
import { SetMainCallback2 } from './main';
import { SetGpuReg } from './gpu_regs';
import { LoadPalette, gMain, LZ77UnCompVram, BLDALPHA_BLEND, VRAM } from '../harness/runtime/decomp-globals';
import { PLTT_SIZEOF } from '../harness/runtime/decomp-helpers';
import { BG_PLTT_ID } from './palette';
import { PLTT_SIZE_4BPP } from './sprite';
import {
  REG_OFFSET_DISPCNT, REG_OFFSET_BLDCNT, REG_OFFSET_BLDALPHA, REG_OFFSET_BLDY, REG_OFFSET_BG0CNT,
  BGCNT_PRIORITY, BGCNT_CHARBASE, BGCNT_SCREENBASE, BGCNT_16COLOR, BGCNT_TXT256x256,
  DISPCNT_MODE_0, DISPCNT_OBJ_1D_MAP, DISPCNT_BG0_ON, DISPCNT_OBJ_ON,
  BLDCNT_TGT1_BG0, BLDCNT_EFFECT_BLEND,
  BLDCNT_TGT2_BG1, BLDCNT_TGT2_BG2, BLDCNT_TGT2_BG3, BLDCNT_TGT2_OBJ, BLDCNT_TGT2_BD,
} from '../harness/runtime/decomp-runtime';
import {
  MAP_TYPE_TOWN, MAP_TYPE_CITY, MAP_TYPE_ROUTE, MAP_TYPE_UNDERWATER,
  MAP_TYPE_OCEAN_ROUTE, MAP_TYPE_UNKNOWN, MAP_TYPE_INDOOR, MAP_TYPE_SECRET_BASE,
  MAP_TYPE_UNDERGROUND,
} from '../include/constants/map_types';

/** 1:1 decomp `FLAG_SYS_USE_FLASH` (= SYSTEM_FLAGS + 0x28 = 2184). */
const FLAG_SYS_USE_FLASH = 2184;

/** 1:1 STRICT decomp `FldEff_UseFlash` (fldeff_flash.c:94):
 *    PlaySE(SE_M_REFLECT);                              // audio skip (BGM/SE rule)
 *    FlagSet(FLAG_SYS_USE_FLASH);
 *    ScriptContext_SetupScript(EventScript_UseFlash);   // ["animateflash 1","setflashlevel 1","end"]
 *  The script animates the opening of the beam (via animateflash → AnimateFlash, scanline
 *  WIN0 effect) → the cave lights up (enlarged vision circle). */
function FldEff_UseFlash(): void {
  // PlaySE(SE_M_REFLECT): skip (audio not requested).
  FlagSet(FLAG_SYS_USE_FLASH);
  ScriptContext_SetupScript('EventScript_UseFlash');
}

/** 1:1 STRICT decomp `FieldCallback_Flash` (fldeff_flash.c:87):
 *    taskId = CreateFieldMoveTask();
 *    gFieldEffectArguments[0] = GetCursorSelectionMonId();   // show-mon no-op (set by the menu)
 *    gTasks[taskId].data[8/9] = (u32)FldEff_UseFlash;        // fn callback
 *  Port: `CreateFieldMoveTask(FldEff_UseFlash)` (fn passed directly). Called as
 *  `gPostMenuFieldCallback` by the party menu (Task_FieldMoveWaitForFade). */
export function FieldCallback_Flash(): void {
  CreateFieldMoveTask(FldEff_UseFlash);
  // 1:1 fldeff_flash.c:90: gFieldEffectArguments[0] = GetCursorSelectionMonId() — consumed
  // by FldEff_FieldMoveShowMonInit (gPlayerParty[arg0 & 0xFF]). The old omission ("set
  // by the menu" = WRONG) left an out-of-party residue → GetMonData(undefined) → task-throw
  // EVERY frame = Flash freeze (found on MAP_DEBUG_1). party_menu bridge (ESM cycle guard),
  // same pattern as Task_UseFly.
  const cur = (globalThis as Record<string, unknown>).__getCursorSelectionMonId as (() => number) | undefined;
  gFieldEffectArguments[0] = (cur?.() ?? 0) & 0xFF;
}

// ─────────────────────────────────────────────────────────────────────────────
// CAVE TRANSITIONS (circular fade in/out) — 1:1 STRICT fldeff_flash.c.
//
// Triggered at the WARP (not by the Flash move): the real dispatch is TryDoMapTransition()
// called by CB2_DoChangeMap() (fldeff_flash.c:124), itself set by
// SetMainCallback2(CB2_DoChangeMap) in overworld.c:1578. `src/overworld.ts` is
// LOCKED (workstream in progress) → CB2_DoChangeMap / TryDoMapTransition NOT ported here.
// This block is therefore a COMPLETE but INERT transcription (not wired): the only caller
// of the dispatch lives in overworld.ts. To be wired when overworld is reopened.
// ─────────────────────────────────────────────────────────────────────────────

/** 1:1 decomp `struct FlashStruct` (fldeff_flash.c:19). */
interface FlashStruct {
  fromType: number;
  toType: number;
  isEnter: boolean;
  isExit: boolean;
  func: () => void;
}

// 1:1 decomp fldeff_flash.c:64-71 — assets graphics/cave_transition/*.
// ASSETS: the decomp links the ROM at compile time (INCGFX_U16/U32). Here the palettes are
// placeholders (Uint16Array) until `_bindCaveTransitionPalettes` (below) loads
// public/decomp/em/cave_transition/{white,black,enter}.pal at module load
// (precedent: hall_of_fame.ts _bindHofGfxAssets, assetCache).
// White, black, and enter palettes each contain 16 colors.
// Widened type (ArrayBufferLike): loadGbaPal returns Uint16Array<ArrayBufferLike>;
// the placeholder new Uint16Array(n) infers <ArrayBuffer> → incompatible on reassignment.
let sCaveTransitionPalette_White: Uint16Array<ArrayBufferLike> = new Uint16Array(16);
let sCaveTransitionPalette_Black: Uint16Array<ArrayBufferLike> = new Uint16Array(16);
let sCaveTransitionPalette_Enter: Uint16Array<ArrayBufferLike> = new Uint16Array(16);

// 1:1 ASSET binder — replaces the placeholders with the REAL palettes extracted from the
// decomp (public/decomp/em/cave_transition/{white,black,enter}.pal, loadGbaPal pipeline,
// precedent intro-asset-loader.ts:380 loadGbaPal('.../bg.pal')). Loaded at module load. NB:
// the animated state machine (Task_*CaveTransition) stays INERT (CB2_DoChangeMap not ported,
// see the block above) — these palettes serve this subsystem once it is wired.
async function _bindCaveTransitionPalettes(): Promise<void> {
  const { loadGbaPal } = await import('../harness/gba/png-loader');
  const [white, black, enter] = await Promise.all([
    loadGbaPal('/decomp/em/cave_transition/white.pal'),
    loadGbaPal('/decomp/em/cave_transition/black.pal'),
    loadGbaPal('/decomp/em/cave_transition/enter.pal'),
  ]);
  sCaveTransitionPalette_White = white;
  sCaveTransitionPalette_Black = black;
  sCaveTransitionPalette_Enter = enter;
}
void _bindCaveTransitionPalettes().catch((e) => console.error('[fldeff_flash] loading cave_transition palettes FAILED', e));
// LZ77UnCompVram symbols (resolved via getAsset when wired): tilemap.bin.lz / tiles.png.4bpp.lz.
const sCaveTransitionTilemap = 'sCaveTransitionTilemap';
const sCaveTransitionTiles = 'sCaveTransitionTiles';

/** 1:1 decomp `sTransitionTypes` (fldeff_flash.c:43-62). Sentinel {fromType:0} included
 *  to faithfully reproduce the C loop condition `sTransitionTypes[i].fromType`. */
const sTransitionTypes: FlashStruct[] = [
  { fromType: MAP_TYPE_TOWN,        toType: MAP_TYPE_UNDERGROUND,  isEnter: true,  isExit: false, func: DoEnterCaveTransition },
  { fromType: MAP_TYPE_CITY,        toType: MAP_TYPE_UNDERGROUND,  isEnter: true,  isExit: false, func: DoEnterCaveTransition },
  { fromType: MAP_TYPE_ROUTE,       toType: MAP_TYPE_UNDERGROUND,  isEnter: true,  isExit: false, func: DoEnterCaveTransition },
  { fromType: MAP_TYPE_UNDERWATER,  toType: MAP_TYPE_UNDERGROUND,  isEnter: true,  isExit: false, func: DoEnterCaveTransition },
  { fromType: MAP_TYPE_OCEAN_ROUTE, toType: MAP_TYPE_UNDERGROUND,  isEnter: true,  isExit: false, func: DoEnterCaveTransition },
  { fromType: MAP_TYPE_UNKNOWN,     toType: MAP_TYPE_UNDERGROUND,  isEnter: true,  isExit: false, func: DoEnterCaveTransition },
  { fromType: MAP_TYPE_INDOOR,      toType: MAP_TYPE_UNDERGROUND,  isEnter: true,  isExit: false, func: DoEnterCaveTransition },
  { fromType: MAP_TYPE_SECRET_BASE, toType: MAP_TYPE_UNDERGROUND,  isEnter: true,  isExit: false, func: DoEnterCaveTransition },
  { fromType: MAP_TYPE_UNDERGROUND, toType: MAP_TYPE_TOWN,         isEnter: false, isExit: true,  func: DoExitCaveTransition },
  { fromType: MAP_TYPE_UNDERGROUND, toType: MAP_TYPE_CITY,         isEnter: false, isExit: true,  func: DoExitCaveTransition },
  { fromType: MAP_TYPE_UNDERGROUND, toType: MAP_TYPE_ROUTE,        isEnter: false, isExit: true,  func: DoExitCaveTransition },
  { fromType: MAP_TYPE_UNDERGROUND, toType: MAP_TYPE_UNDERWATER,   isEnter: false, isExit: true,  func: DoExitCaveTransition },
  { fromType: MAP_TYPE_UNDERGROUND, toType: MAP_TYPE_OCEAN_ROUTE,  isEnter: false, isExit: true,  func: DoExitCaveTransition },
  { fromType: MAP_TYPE_UNDERGROUND, toType: MAP_TYPE_UNKNOWN,      isEnter: false, isExit: true,  func: DoExitCaveTransition },
  { fromType: MAP_TYPE_UNDERGROUND, toType: MAP_TYPE_INDOOR,       isEnter: false, isExit: true,  func: DoExitCaveTransition },
  { fromType: MAP_TYPE_UNDERGROUND, toType: MAP_TYPE_SECRET_BASE,  isEnter: false, isExit: true,  func: DoExitCaveTransition },
  { fromType: 0, toType: 0, isEnter: false, isExit: false, func: () => { /* sentinel */ } },
];

/** 1:1 STRICT decomp `GetMapPairFadeToType` (fldeff_flash.c:173). */
export function GetMapPairFadeToType(_fromType: number, _toType: number): boolean {
  let i: number;
  const fromType = _fromType;
  const toType = _toType;

  for (i = 0; sTransitionTypes[i].fromType; i++) {
    if (sTransitionTypes[i].fromType === fromType && sTransitionTypes[i].toType === toType) {
      return sTransitionTypes[i].isEnter;
    }
  }

  return false;
}

/** 1:1 STRICT decomp `GetMapPairFadeFromType` (fldeff_flash.c:190). */
export function GetMapPairFadeFromType(_fromType: number, _toType: number): boolean {
  let i: number;
  const fromType = _fromType;
  const toType = _toType;

  for (i = 0; sTransitionTypes[i].fromType; i++) {
    if (sTransitionTypes[i].fromType === fromType && sTransitionTypes[i].toType === toType) {
      return sTransitionTypes[i].isExit;
    }
  }

  return false;
}

/** 1:1 STRICT decomp `DoExitCaveTransition` (fldeff_flash.c:207). */
function DoExitCaveTransition(): void {
  CreateTask((t: { taskId: number }) => Task_ExitCaveTransition1(t.taskId), 0);
}

/** 1:1 STRICT decomp `Task_ExitCaveTransition1` (fldeff_flash.c:212). */
function Task_ExitCaveTransition1(taskId: number): void {
  gTasks[taskId].func = (t: { taskId: number }) => Task_ExitCaveTransition2(t.taskId);
}

/** Exit transition setup: pokeemerald/src/fldeff_flash.c:211-239. */
function Task_ExitCaveTransition2(taskId: number): void {
  SetGpuReg(REG_OFFSET_DISPCNT, 0);
  LZ77UnCompVram(sCaveTransitionTiles, VRAM + 0xC000);
  LZ77UnCompVram(sCaveTransitionTilemap, VRAM + 0xF800);
  LoadPalette(sCaveTransitionPalette_White, BG_PLTT_ID(14), PLTT_SIZE_4BPP);
  LoadPalette(sCaveTransitionPalette_Enter.subarray(8), BG_PLTT_ID(14), PLTT_SIZEOF(8));
  SetGpuReg(REG_OFFSET_BLDCNT, BLDCNT_TGT1_BG0
                             | BLDCNT_EFFECT_BLEND
                             | BLDCNT_TGT2_BG1
                             | BLDCNT_TGT2_BG2
                             | BLDCNT_TGT2_BG3
                             | BLDCNT_TGT2_OBJ
                             | BLDCNT_TGT2_BD);
  SetGpuReg(REG_OFFSET_BLDALPHA, 0);
  SetGpuReg(REG_OFFSET_BLDY, 0);
  SetGpuReg(REG_OFFSET_BG0CNT, BGCNT_PRIORITY(0)
                             | BGCNT_CHARBASE(3)
                             | BGCNT_SCREENBASE(31)
                             | BGCNT_16COLOR
                             | BGCNT_TXT256x256);
  SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0
                              | DISPCNT_OBJ_1D_MAP
                              | DISPCNT_BG0_ON
                              | DISPCNT_OBJ_ON);
  gTasks[taskId].func = (t: { taskId: number }) => Task_ExitCaveTransition3(t.taskId);
  gTasks[taskId].data[0] = 16;
  gTasks[taskId].data[1] = 0;
}

/** 1:1 STRICT decomp `Task_ExitCaveTransition3` (fldeff_flash.c:248). */
function Task_ExitCaveTransition3(taskId: number): void {
  const count = gTasks[taskId].data[1];
  const blend = count + 0x1000;

  SetGpuReg(REG_OFFSET_BLDALPHA, blend);
  if (count <= 16) {
    gTasks[taskId].data[1]++;
  } else {
    gTasks[taskId].data[2] = 0;
    gTasks[taskId].func = (t: { taskId: number }) => Task_ExitCaveTransition4(t.taskId);
  }
}

/** Exit transition palette fade: pokeemerald/src/fldeff_flash.c:258-276. */
function Task_ExitCaveTransition4(taskId: number): void {
  SetGpuReg(REG_OFFSET_BLDALPHA, BLDALPHA_BLEND(16, 16));
  const count = gTasks[taskId].data[2];

  if (count < 8) {
    gTasks[taskId].data[2]++;
    LoadPalette(sCaveTransitionPalette_Enter.subarray(8 + count), BG_PLTT_ID(14), PLTT_SIZEOF(8) - PLTT_SIZEOF(count));
  } else {
    LoadPalette(sCaveTransitionPalette_White, BG_PLTT_ID(0), PLTT_SIZE_4BPP);
    gTasks[taskId].func = (t: { taskId: number }) => Task_ExitCaveTransition5(t.taskId);
    gTasks[taskId].data[2] = 8;
  }
}

/** 1:1 STRICT decomp `Task_ExitCaveTransition5` (fldeff_flash.c:286). */
function Task_ExitCaveTransition5(taskId: number): void {
  if (gTasks[taskId].data[2])
    gTasks[taskId].data[2]--;
  else
    SetMainCallback2(gMain.savedCallback as ((...args: unknown[]) => void) | null);
}

/** 1:1 STRICT decomp `DoEnterCaveTransition` (fldeff_flash.c:294). */
function DoEnterCaveTransition(): void {
  CreateTask((t: { taskId: number }) => Task_EnterCaveTransition1(t.taskId), 0);
}

/** 1:1 STRICT decomp `Task_EnterCaveTransition1` (fldeff_flash.c:299). */
function Task_EnterCaveTransition1(taskId: number): void {
  gTasks[taskId].func = (t: { taskId: number }) => Task_EnterCaveTransition2(t.taskId);
}

/** 1:1 STRICT decomp `Task_EnterCaveTransition2` (fldeff_flash.c:304). */
function Task_EnterCaveTransition2(taskId: number): void {
  SetGpuReg(REG_OFFSET_DISPCNT, 0);
  LZ77UnCompVram(sCaveTransitionTiles, VRAM + 0xC000);
  LZ77UnCompVram(sCaveTransitionTilemap, VRAM + 0xF800);
  SetGpuReg(REG_OFFSET_BLDCNT, 0);
  SetGpuReg(REG_OFFSET_BLDALPHA, 0);
  SetGpuReg(REG_OFFSET_BLDY, 0);
  SetGpuReg(REG_OFFSET_BG0CNT, BGCNT_PRIORITY(0)
                             | BGCNT_CHARBASE(3)
                             | BGCNT_SCREENBASE(31)
                             | BGCNT_16COLOR
                             | BGCNT_TXT256x256);
  SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0
                              | DISPCNT_OBJ_1D_MAP
                              | DISPCNT_BG0_ON
                              | DISPCNT_OBJ_ON);
  LoadPalette(sCaveTransitionPalette_White, BG_PLTT_ID(14), PLTT_SIZE_4BPP);
  LoadPalette(sCaveTransitionPalette_Black, BG_PLTT_ID(0), PLTT_SIZE_4BPP);
  gTasks[taskId].func = (t: { taskId: number }) => Task_EnterCaveTransition3(t.taskId);
  gTasks[taskId].data[0] = 16;
  gTasks[taskId].data[1] = 0;
  gTasks[taskId].data[2] = 0;
}

/** 1:1 STRICT decomp `Task_EnterCaveTransition3` (fldeff_flash.c:329). */
function Task_EnterCaveTransition3(taskId: number): void {
  const count = gTasks[taskId].data[2];

  if (count < 16) {
    gTasks[taskId].data[2]++;
    gTasks[taskId].data[2]++;
    LoadPalette(sCaveTransitionPalette_Enter.subarray(15 - count), BG_PLTT_ID(14), PLTT_SIZEOF(count + 1));
  } else {
    SetGpuReg(REG_OFFSET_BLDALPHA, BLDALPHA_BLEND(16, 16));
    SetGpuReg(REG_OFFSET_BLDCNT, BLDCNT_TGT1_BG0
                               | BLDCNT_EFFECT_BLEND
                               | BLDCNT_TGT2_BG1
                               | BLDCNT_TGT2_BG2
                               | BLDCNT_TGT2_BG3
                               | BLDCNT_TGT2_OBJ
                               | BLDCNT_TGT2_BD);
    gTasks[taskId].func = (t: { taskId: number }) => Task_EnterCaveTransition4(t.taskId);
  }
}

/** 1:1 STRICT decomp `Task_EnterCaveTransition4` (fldeff_flash.c:353). */
function Task_EnterCaveTransition4(taskId: number): void {
  const count = 16 - gTasks[taskId].data[1];
  const blend = count + 0x1000;

  SetGpuReg(REG_OFFSET_BLDALPHA, blend);
  if (count) {
    gTasks[taskId].data[1]++;
  } else {
    LoadPalette(sCaveTransitionPalette_Black, BG_PLTT_ID(0), PLTT_SIZE_4BPP);
    SetMainCallback2(gMain.savedCallback as ((...args: unknown[]) => void) | null);
  }
}

// Exposed for the party menu (SetUpFieldMove_Flash sets gPostMenuFieldCallback =
// __FieldCallback_Flash) without a static import party-screen→this module (ESM cycle guard).
(globalThis as Record<string, unknown>).__FieldCallback_Flash = FieldCallback_Flash;
