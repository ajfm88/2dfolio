/**
 * Mini decomp runtime for Pokemon Emerald that mimics the global C helpers
 * (SetGpuReg, LoadPalette, LZ77UnCompVram, CreateSprite, BeginNormalPaletteFade,
 * gIntroFrameCounter, gTasks, gSprites, gPaletteFade) on the GBA TypeScript engine.
 *
 * GOAL: allow transcribing the `bodyC` of auto-tasks/src/*-tasks.ts into TS
 * almost literally, without reinventing the semantics.
 *
 * Exemple usage :
 *   const rt = new DecompRuntime(gba);
 *   rt.SetGpuReg(REG_OFFSET_BG0VOFS, 40);
 *   await rt.LZ77UnCompVram_Tileset('intro/scene_1/bg.png', BG_CHAR_ADDR(0));
 *   rt.LoadPalette(palData, BG_PLTT_ID(0));
 *   rt.BeginNormalPaletteFade('PALETTES_ALL', 0, 16, 0, 'RGB_BLACK');
 *
 * Sources of truth:
 *   - GBATEK for the hardware registers
 *   - decomp pokeemerald include/gba/io_reg.h for REG_OFFSET_*
 *   - decomp engine/palette_fade.c for BeginNormalPaletteFade
 */
import { Gba } from '../gba/gba';
// TASK_NONE: leaf include/task.ts (zero-import, so safe). Dedup of the local duplicate
// (see include/task.ts; decomp-globals was already deduped a5bf4c14).
import { TASK_NONE } from '../../include/task';

/** Debug flag: true only if `localStorage.rtDebug = '1'`. Without it, all
 *  the console.log spam (CreateSprite, palette, sheet) is silenced. */
const RT_DEBUG = typeof window !== 'undefined' && window.localStorage?.getItem('rtDebug') === '1';
import { LAYER_BG0, LAYER_BG1, LAYER_BG2, LAYER_BG3, LAYER_OBJ, LAYER_BD } from '../gba/types';
import {
  loadIndexedPng, loadIndexedPngWithPal, loadIndexedPng8bppWithPal,
  loadIndexedPngStrict,
  loadGbaPal, loadTilemapBin, loadAffineTilemapBin,
} from '../gba/png-loader';
import { CalcCenterToCornerVec, ST_OAM_AFFINE_DOUBLE, PaletteBuffer } from './decomp-helpers';
import { BG_PLTT_ID, OBJ_PLTT_ID, UpdateFastPaletteFade as _UpdateFastPaletteFade } from '../../src/palette';
import { AnimateSprite as _AnimateSprite_1to1, ProcessSpriteCopyRequests as _ProcessSpriteCopyRequests_1to1, StartSpriteAnim as _StartSpriteAnimInline, SeekSpriteAnim as _SeekSpriteAnimInline, CreateSpriteAtOam as _CreateSpriteAtOam_1to1, runSpriteCallbacks as _runSpriteCallbacks_1to1, syncSpritesToOam as _syncSpritesToOam_1to1, tickSpriteAnims as _tickSpriteAnims_1to1 } from '../../src/sprite';
// DIRECT imports from sprite.ts (Phase B removal of __sprite): decomp-runtime already imports sprite.ts
// above (sprite.ts → decomp-runtime as TYPE only → ZERO ESM cycle). These helpers/arrays
// replace the old vestigial `globalThis.__sprite.X` accesses (= the "silent no-op" class).
import {
  IndexOfSpritePaletteTag as _IndexOfSpritePaletteTag_1to1,
  GetSpriteTileStartByTag as _GetSpriteTileStartByTag_1to1,
  AllocSpriteTiles as _AllocSpriteTiles_1to1,
  AllocSpriteTileRange as _AllocSpriteTileRange_1to1,
  sSpritePaletteTags as _sSpritePaletteTags_1to1,
  sSpriteTileRangeTags as _sSpriteTileRangeTags_1to1,
  sSpriteTileRanges as _sSpriteTileRanges_1to1,
  sSpriteTileAllocBitmap as _sSpriteTileAllocBitmap_1to1,
} from '../../src/sprite';
import { tickAllAffineAnims, StartSpriteAffineAnim as _StartSpriteAffineAnim } from '../../src/engine/decomp-impls/sprite-engine-impl';
import { resolveDecompConstant } from './decomp-constants';
import { gSaveBlock2Ptr } from '../../src/engine/save/save-block-state';
import { Random } from '../../src/random'; // module leaf (pure LCG), no TDZ risk

// oamShapeSizeFromWH REMOVED (2026-06-30): it was only read by CreateSpriteFromTemplate (dissolved).

// (SpriteAnimState removed — anim convergence 2026-06-22: the legacy state machine
//  spriteAnimStates is replaced by `sprite.anims` 1:1 (setSpriteAnims/AnimateSprite).)

// ─── REG_OFFSET_* (1:1 decomp include/gba/io_reg.h) ──────────────────────────
export const REG_OFFSET_DISPCNT  = 0x000;
export const REG_OFFSET_BG0CNT   = 0x008;
export const REG_OFFSET_BG1CNT   = 0x00A;
export const REG_OFFSET_BG2CNT   = 0x00C;
export const REG_OFFSET_BG3CNT   = 0x00E;
export const REG_OFFSET_BG0HOFS  = 0x010;
export const REG_OFFSET_BG0VOFS  = 0x012;
export const REG_OFFSET_BG1HOFS  = 0x014;
export const REG_OFFSET_BG1VOFS  = 0x016;
export const REG_OFFSET_BG2HOFS  = 0x018;
export const REG_OFFSET_BG2VOFS  = 0x01A;
export const REG_OFFSET_BG3HOFS  = 0x01C;
export const REG_OFFSET_BG3VOFS  = 0x01E;
export const REG_OFFSET_BG2PA    = 0x020;
export const REG_OFFSET_BG2PB    = 0x022;
export const REG_OFFSET_BG2PC    = 0x024;
export const REG_OFFSET_BG2PD    = 0x026;
export const REG_OFFSET_BG2X_L   = 0x028;
export const REG_OFFSET_BG2X_H   = 0x02A;
export const REG_OFFSET_BG2Y_L   = 0x02C;
export const REG_OFFSET_BG2Y_H   = 0x02E;
export const REG_OFFSET_BG3PA    = 0x030;
export const REG_OFFSET_BG3PB    = 0x032;
export const REG_OFFSET_BG3PC    = 0x034;
export const REG_OFFSET_BG3PD    = 0x036;
export const REG_OFFSET_BG3X_L   = 0x038;
export const REG_OFFSET_BG3X_H   = 0x03A;
export const REG_OFFSET_BG3Y_L   = 0x03C;
export const REG_OFFSET_BG3Y_H   = 0x03E;
export const REG_OFFSET_WIN0H    = 0x040;
export const REG_OFFSET_WIN1H    = 0x042;
export const REG_OFFSET_WIN0V    = 0x044;
export const REG_OFFSET_WIN1V    = 0x046;
export const REG_OFFSET_WININ    = 0x048;
export const REG_OFFSET_WINOUT   = 0x04A;
export const REG_OFFSET_MOSAIC   = 0x04C;
export const REG_OFFSET_BLDCNT   = 0x050;
export const REG_OFFSET_BLDALPHA = 0x052;
export const REG_OFFSET_BLDY     = 0x054;

// ─── BGCNT/DISPCNT bit masks (1:1 decomp) ────────────────────────────────────
export const BGCNT_PRIORITY = (n: number) => n & 3;
export const BGCNT_CHARBASE = (n: number) => (n & 3) << 2;
export const BGCNT_SCREENBASE = (n: number) => (n & 31) << 8;
export const BGCNT_16COLOR = 0;
export const BGCNT_256COLOR = 0x80;
export const BGCNT_TXT256x256 = 0x0000;
export const BGCNT_TXT512x256 = 0x4000;
export const BGCNT_TXT256x512 = 0x8000;
export const BGCNT_TXT512x512 = 0xC000;
export const BGCNT_AFF128x128 = 0x0000;
export const BGCNT_AFF256x256 = 0x4000;
export const BGCNT_AFF512x512 = 0x8000;
export const BGCNT_AFF1024x1024 = 0xC000;
export const BGCNT_WRAP = 0x2000;

export const DISPCNT_MODE_0 = 0;
export const DISPCNT_MODE_1 = 1;
export const DISPCNT_MODE_2 = 2;
export const DISPCNT_OBJ_1D_MAP = 0x40;
export const DISPCNT_BG0_ON = 0x100;
export const DISPCNT_BG1_ON = 0x200;
export const DISPCNT_BG2_ON = 0x400;
export const DISPCNT_BG3_ON = 0x800;
export const DISPCNT_OBJ_ON = 0x1000;
export const DISPCNT_WIN1_ON = 0x4000;
export const DISPCNT_WINOBJ_ON = 0x8000;
export const DISPCNT_WIN0_ON = 0x2000;
export const DISPCNT_BG_ALL_ON = 0xF00;
export const DISPCNT_FORCED_BLANK = 0x80;
export const DISPCNT_HBLANK_INTERVAL_FREE = 0x20;

export const BLDCNT_TGT1_BG0 = 0x01;
export const BLDCNT_TGT1_BG1 = 0x02;
export const BLDCNT_TGT1_BG2 = 0x04;
export const BLDCNT_TGT1_BG3 = 0x08;
export const BLDCNT_TGT1_OBJ = 0x10;
export const BLDCNT_TGT1_BD  = 0x20;
export const BLDCNT_EFFECT_NONE     = 0x00;
export const BLDCNT_EFFECT_BLEND    = 0x40;
export const BLDCNT_EFFECT_LIGHTEN  = 0x80;
export const BLDCNT_EFFECT_DARKEN   = 0xC0;
export const BLDCNT_TGT2_BG0 = 0x100;
export const BLDCNT_TGT2_BG1 = 0x200;
export const BLDCNT_TGT2_BG2 = 0x400;
export const BLDCNT_TGT2_BG3 = 0x800;
export const BLDCNT_TGT2_OBJ = 0x1000;
export const BLDCNT_TGT2_BD  = 0x2000;

// ─── Palette base IDs ────────────────────────────────────────────────────────
// 1:1 decomp include/palette.h:20-24:
//   PLTT_ID(n) = n × 16
//   BG_PLTT_OFFSET = 0x000, OBJ_PLTT_OFFSET = 0x100
//   BG_PLTT_ID(n)  = BG_PLTT_OFFSET  + PLTT_ID(n) = n × 16
//   OBJ_PLTT_ID(n) = OBJ_PLTT_OFFSET + PLTT_ID(n) = 256 + n × 16
// LoadPalette uses offset < 256 = BG, ≥ 256 = OBJ. So OBJ_PLTT_ID MUST
// include the 256, or the OBJ LoadPalette calls write into the BG palette.
// 1:1 decomp include/palette.h — DEFINED in palette.ts (home file mirror of palette.h,
// with PALETTES_BG/OBJECTS/ALL + FAST_FADE_*). Imported at the top for internal use
// + transitional re-export for the historical importers; game/sprite.ts now imports
// directly from palette.ts.
export { BG_PLTT_ID, OBJ_PLTT_ID };
/** 1:1 decomp `gba/defines.h:41-46`:
 *    BG_VRAM           = VRAM           = 0x06000000
 *    BG_CHAR_SIZE      = 0x4000
 *    BG_SCREEN_SIZE    = 0x800
 *    BG_CHAR_ADDR(n)   = BG_VRAM + BG_CHAR_SIZE   * n
 *    BG_SCREEN_ADDR(n) = BG_VRAM + BG_SCREEN_SIZE * n
 *  ABSOLUTE addresses (= GBA bus). The callers (LZ77UnCompVram, DmaClear16, …)
 *  do `addr % vram.byteLength`, which works because 0x06000000 mod 0x18000 = 0. */
export const BG_VRAM = 0x06000000;
export const BG_CHAR_ADDR = (n: number) => BG_VRAM + n * 0x4000;
export const BG_SCREEN_ADDR = (n: number) => BG_VRAM + n * 0x800;
/** 1:1 decomp DISPLAY_WIDTH/HEIGHT. */
export const DISPLAY_WIDTH = 240;
export const DISPLAY_HEIGHT = 160;

// ─── Palette fade mode constants (1:1 decomp src/palette.c:9-14) ────────────
/** Fade type — `gPaletteFade.mode` chooses between 3 algorithms:
 *  - NORMAL_FADE = software blend Unfaded→target via gPlttBufferFaded (BeginNormalPaletteFade)
 *  - FAST_FADE   = same, but ×2 faster (= deltaY=2). BeginFastPaletteFade.
 *  - HARDWARE_FADE = no software blend, just hardware BLDCNT+BLDY (BeginHardwarePaletteFade) */
export const NORMAL_FADE = 0;
export const FAST_FADE = 1;
export const HARDWARE_FADE = 2;

// ─── Palette fade state (1:1 decomp engine/palette_fade.c) ──────────────────
/** gPaletteFade global. `.active = true` during a fade.
 *  ⚠️ This struct must match the C layout (= `struct PaletteFadeControl` in
 *  `include/palette.h`). All the fields are needed because the auto-engine
 *  callbacks transpiled from the decomp access them by name (= party_menu,
 *  contest, trade, decoration, etc. do `gPaletteFade.softwareFadeFinishing`,
 *  `gPaletteFade.deltaY`, etc.). Without these fields, they become NaN/undefined. */
export class PaletteFade {
  active = false;
  /** Current blend coefficient (0-16). Decomp: `y:5`. Our alias = brightness. */
  brightness = 0;
  /** Fade mode. NORMAL_FADE / FAST_FADE / HARDWARE_FADE (see constants above).
   *  Set by BeginNormalPaletteFade (= 0), BeginFastPaletteFade (= 1),
   *  BeginHardwarePaletteFade (= 2). */
  mode = NORMAL_FADE;
  /** Current frame of the fade */
  currentFrame = 0;
  /** Total frames of the fade */
  totalFrames = 1;
  /** Target color (RGB15 or special) */
  targetRgb15 = 0;
  /** Delay remaining before a fade frame is applied. Decomp: `delayCounter:6`. */
  delayRemaining = 0;
  // `delayPerStep` (delay between 2 steps of the normal fade): see the alias accessor
  // at the bottom of the class. It is `multipurpose2` (= decomp `gPaletteFade_delay`, union
  // palette.h:6). Field removed to unify the storage 1:1 (real union).
  /** startY (initial brightness) */
  startY = 0;
  /** endY (final brightness). Decomp: `targetY:5`. */
  endY = 0;
  /** Target color RGB15 components (5-bit each). Used by _applyPaletteFadeStep. */
  targetR = 31;
  targetG = 31;
  targetB = 31;
  // `selectedPalettes` (u32 mask: bits 0-15 = BG palettes, 16-31 = OBJ): see
  // the alias accessor at the bottom of the class. It is `multipurpose1` (= decomp
  // `gPaletteFade_selectedPalettes`, union palette.h:4). Field removed to unify
  // the storage 1:1. Boot = 0 (like the C `gPaletteFade = {0}`); BeginNormalPaletteFade
  // sets it before enabling the fade, so the default is never read as is.
  /** 1:1 decomp `gPaletteFade.bufferTransferDisabled` — when true, `TransferPlttBuffer()`
   *  skips the Faded→PLTT DMA. Pokemon Emerald sets this during specific HBlank/scanline
   *  effects (= weather palette shifts).
   *  ⚠️ NOTE: our runtime applies palette writes IMMEDIATELY (PaletteBuffer.set
   *  writes directly into `gba.palette`, which is what the compositor reads). So even if
   *  this flag is set, the writes still appear. This is a deviation from the decomp.
   *  Practical impact: none. Pokemon Emerald only sets this for HBlank effects
   *  that we do not simulate. Kept as a stub to match the C struct. */
  bufferTransferDisabled = false;
  // ─── Phase B audit session 83: fields completed to match decomp ─────
  /** 1:1 decomp `yDec:1` — fade direction. true = brightness decreases (startY > endY).
   *  Set by BeginNormalPaletteFade depending on the arguments. Used by UpdateNormalPaletteFade
   *  to increment or decrement `y` at each step. */
  yDec = false;
  /** 1:1 decomp `softwareFadeFinishingCounter:5` — frames to wait BEFORE
   *  softwareFadeFinishing is set to true. Decomp inits it to 4 when y reaches targetY,
   *  decrements it each frame, and sets softwareFadeFinishing=true when it reaches 0.
   *  Lets callers detect "fade just finished" on one precise frame. */
  softwareFadeFinishingCounter = 0;
  /** 1:1 decomp `softwareFadeFinishing:1` — true for 1 frame when the fade
   *  has just finished. Auto-engine callbacks check this to trigger their transitions
   *  (e.g. `if (!gPaletteFade.active && gPaletteFade.softwareFadeFinishing) ...`). */
  softwareFadeFinishing = false;
  /** 1:1 decomp `objPaletteToggle:1` — BG↔OBJ alternation per frame to spread the
   *  blend work over 2 frames. Our impl applies all palettes in 1 frame
   *  (= modern compositor, no VBlank budget), so this flag is essentially
   *  cosmetic. Kept to match the C struct (and to allow a toggle if future auto
   *  callbacks mutate it). */
  objPaletteToggle = false;
  /** 1:1 decomp `deltaY:4` — fade speed. 1 by default (NORMAL_FADE), 2 for
   *  FAST_FADE. Multiplier on the y step per frame. */
  deltaY = 1;
  /** 1:1 decomp `shouldResetBlendRegisters:1` — set by BeginHardwarePaletteFade
   *  to reset BLDCNT/BLDY at the end of the hardware fade. */
  shouldResetBlendRegisters = false;
  /** 1:1 decomp `hardwareFadeFinishing:1` — analog of softwareFadeFinishing for
   *  HARDWARE_FADE mode. */
  hardwareFadeFinishing = false;
  /** 1:1 decomp `multipurpose1` (u32) — variable use depending on mode:
   *   - HARDWARE_FADE: stores the target BLDCNT value
   *   - FAST_FADE: intermediate counter
   *  Kept to match the C struct. */
  multipurpose1 = 0;
  /** 1:1 decomp `multipurpose2:6` — usage similar to multipurpose1, secondary. */
  multipurpose2 = 0;

  // ═══════════════════════════════════════════════════════════════════════════
  // ALIAS 1:1 of the `struct PaletteFadeControl` fields (include/palette.h:35-53).
  // The port renamed some fields (y→brightness, targetY→endY,
  // delayCounter→delayRemaining, blendColor→targetR/G/B) and split two unions
  // (multipurpose1/selectedPalettes, multipurpose2/delayPerStep). These accessors
  // expose the EXACT decomp NAMES so that ALL transpiled code reads/writes the
  // right storage without silently reading `undefined`. Both names COEXIST: the
  // hand-ported code keeps brightness/endY/…, and the future transpiled code can write
  // `gPaletteFade.y` / `.targetY` / `.blendColor` / `.delayCounter` / `.multipurpose1`.
  // ═══════════════════════════════════════════════════════════════════════════

  /** 1:1 decomp `y:5` (blend coefficient). Alias of `brightness`. */
  get y(): number { return this.brightness; }
  set y(v: number) { this.brightness = v; }

  /** 1:1 decomp `targetY:5` (target blend coefficient). Alias of `endY`. */
  get targetY(): number { return this.endY; }
  set targetY(v: number) { this.endY = v; }

  /** 1:1 decomp `delayCounter:6`. Alias of `delayRemaining`. */
  get delayCounter(): number { return this.delayRemaining; }
  set delayCounter(v: number) { this.delayRemaining = v; }

  /** 1:1 decomp `blendColor:15` (RGB15). The port splits the target color into
   *  targetR/G/B (5 bits each); this accessor recomposes (get) / decomposes (set)
   *  to the packed RGB15 format of the decomp. */
  get blendColor(): number {
    return (this.targetR & 0x1F) | ((this.targetG & 0x1F) << 5) | ((this.targetB & 0x1F) << 10);
  }
  set blendColor(v: number) {
    this.targetR = v & 0x1F;
    this.targetG = (v >> 5) & 0x1F;
    this.targetB = (v >> 10) & 0x1F;
  }

  /** 1:1 decomp union `multipurpose1` (palette.h:4-5): in NORMAL/FAST fade it is
   *  `gPaletteFade_selectedPalettes` (mask of the faded palettes), in HARDWARE fade
   *  it is `gPaletteFade_blendCnt` (BLDCNT value). The port stored `selectedPalettes`
   *  in a SEPARATE field from multipurpose1 (broken union), so a transpiled reader of
   *  `multipurpose1` during a normal fade would have read 0. Here `selectedPalettes` ALIASES
   *  `multipurpose1` (single storage = real union). Safe: NORMAL and HARDWARE are
   *  mutually exclusive (single `mode`), so blendCnt and selectedPalettes never
   *  coexist. Bonus 1:1 effect: ResetPaletteFadeControl `multipurpose1=0`
   *  also resets selectedPalettes to 0 (like the C union), fixes palette.md line 22. */
  get selectedPalettes(): number { return this.multipurpose1; }
  set selectedPalettes(v: number) { this.multipurpose1 = v; }

  /** 1:1 decomp union `multipurpose2` (palette.h:6-7): `gPaletteFade_delay`
   *  (NORMAL/HARDWARE) = `gPaletteFade_submode` (FAST). The port stored the cadence
   *  of the normal fade in `delayPerStep` (separate from multipurpose2), a broken union.
   *  Here `delayPerStep` ALIASES `multipurpose2`. Safe (exclusive modes). NB: distinct from
   *  `delayCounter`/`delayRemaining` (current counter), which is a separate field in C. */
  get delayPerStep(): number { return this.multipurpose2; }
  set delayPerStep(v: number) { this.multipurpose2 = v; }
}

// ─── gMain (1:1 decomp struct Main) ──────────────────────────────────────────
/** 1:1 decomp `struct Main { void (*callback2)(void); u8 state; ... } gMain;`
 *  The AgbMain main loop calls `gMain.callback2()` every frame, which runs
 *  the state machine of the current "scene" (intro/title/main_menu/...) and can
 *  swap to another scene via SetMainCallback2.
 *
 *  state: step counter internal to the current callback2 (case 0 → init, etc).
 *          Reset to 0 by SetMainCallback2.
 *  callback2: the function called every frame. null = no-op.
 *  vblankCallback: called at VBlank (our engine = no-op stub for now). */
export type CB2Callback = (rt: DecompRuntime) => void;
export type CB1Callback = (rt: DecompRuntime) => void;
export class MainStruct {
  state = 0;
  callback2: CB2Callback | null = null;
  /** 1:1 decomp `MainCallback gMain.callback1` (= main.c:175 init `gMain.callback1 = NULL`).
   *  Decomp main loop: `CallCallbacks()` invokes callback1() THEN callback2()
   *  each frame (main.c:181-188). callback1 is used by the overworld (CB1_Overworld
   *  set by CB2_NewGame line 1546) to tick object events + map scroll BEFORE
   *  callback2 (= CB2_Overworld) runs its scene state machine. */
  callback1: CB1Callback | null = null;
  vblankCallback: (() => void) | null = null;
  /** 1:1 decomp gMain.savedCallback — callback to restore when a nested scene
   *  (e.g. option menu, naming screen) ends. Set by the caller
   *  BEFORE `SetMainCallback2(CB2_InitOptionMenu)` etc. */
  savedCallback: CB2Callback | null = null;
  /** 1:1 decomp `bool8 gMain.inBattle` (main.h) — TRUE during a battle (set by
   *  CB2_InitBattle, cleared on exit). Read by the send-out sprite callbacks
   *  (SpriteCB_ReleaseMonFromBall) to tell battle vs Birch/trade. Wiring of
   *  the flag at boot, path L = #22 (for now false → DORMANT). */
  inBattle = false;
  /** 1:1 decomp gMain.newKeys / gMain.heldKeys — input keys this frame / held keys. */
  newKeys = 0;
  heldKeys = 0;
  /** 1:1 decomp gMain.newAndRepeatedKeys — newKeys + auto-repeat (= hold to scroll
   *  in menus). See ReadKeys src/main.c:243-268. Handled by tickFixed. */
  newAndRepeatedKeys = 0;
  /** 1:1 decomp gMain.keyRepeatCounter — countdown until next repeat fire. */
  keyRepeatCounter = 0;
  /** 1:1 decomp `u32 gMain.vblankCounter1` (main.h) — free-running VBlank counter
   *  (incremented each frame, NEVER reset). Used by RunTimeBasedEvents
   *  (field_tasks.c) via `vblankCounter1 & (1<<12)` for a periodic tick. */
  vblankCounter1 = 0;
  /** 1:1 decomp `struct OamData gMain.oamBuffer[128]` (main.h:52) — CPU OAM buffer
   *  copied to hardware OAM at VBlank. Written DIRECTLY (outside gSprites) by
   *  digit_obj_util.c for its numeric counters. Harness: data model;
   *  rendering of the non-sprite entries will arrive with the consumers
   *  (berry_crush/pokemon_jump). */
  oamBuffer = Array.from({ length: 128 }, () => ({
    y: 0, affineMode: 0, objMode: 0, mosaic: false, bpp: 0, shape: 0, x: 0,
    matrixNum: 0, size: 0, tileNum: 0, priority: 0, paletteNum: 0, affineParam: 0,
  }));
}

/** 1:1 decomp gKeyRepeatStartDelay = 40 (frames before the 1st repeat).
 *  Boot-default constant. Runtime-mutable variable via the gKeyRepeatStartDelay export. */
export const KEY_REPEAT_START_DELAY = 40;
/** 1:1 decomp gKeyRepeatContinueDelay = 5 (frames between the following repeats). */
export const KEY_REPEAT_CONTINUE_DELAY = 5;

/** 1:1 decomp `COMMON_DATA u16 gKeyRepeatStartDelay = 0;` (main.c:62).
 *  Mutable global initialized to 40 by InitKeys(). Modifiable by special scenes:
 *  - naming_screen.c:484: `gKeyRepeatStartDelay = 16;`
 *  - union_room_chat.c   : `gKeyRepeatStartDelay = 20;`
 *  - cleanup scenes restore via `keyRepeatStartDelayCopy` field saved at the pre-set.
 *
 *  Stored in a container object to allow cross-module mutation
 *  (= ESM exports are read-only by reference). Read: `gKeyRepeat.startDelay`.
 *  Write: `gKeyRepeat.startDelay = N`. */
export const gKeyRepeat = {
  startDelay: KEY_REPEAT_START_DELAY,
  continueDelay: KEY_REPEAT_CONTINUE_DELAY,
};

/** 1:1 decomp src/main.c:231-241 InitKeys.
 *  Init key repeat delays + clear gMain.heldKeys/newKeys.
 *  Call once at boot, BEFORE the 1st CB2 (= as in the AgbMain order). */
export function InitKeys(rt: DecompRuntime): void {
  gKeyRepeat.startDelay = KEY_REPEAT_START_DELAY;       // 40
  gKeyRepeat.continueDelay = KEY_REPEAT_CONTINUE_DELAY; // 5
  rt.gMain.heldKeys = 0;
  rt.gMain.newKeys = 0;
  rt.gMain.newAndRepeatedKeys = 0;
  rt.gMain.keyRepeatCounter = 0;
}

// ─── Sprite (1:1 decomp struct Sprite, simplified) ────────────────────────────
/** Decomp sprite. Maps to a gba OAM slot + state machine via data[].
 *  The fields x/y/x2/y2/invisible/hFlip/vFlip are synced to gba.oam
 *  each frame by syncSpritesToOam (see tickFixed). */
export interface DecompSprite {
  /** Slot in gba.oam (0-127) */
  oamIndex: number;
  /** Arbitrary state (used by sprite callbacks; data[N] = sState/sTimer/etc
   *  depending on the decomp EXPR macros in intro-data.ts) */
  data: number[];
  /** inUse = true while active, false after DestroySprite (like the real gSprites[i].inUse). */
  inUse: boolean;
  /** Absolute position (1:1 decomp sprite->x / sprite->y) */
  x: number;
  y: number;
  /** Delta offsets (1:1 decomp sprite->x2 / sprite->y2). Final OAM.x = x + x2. */
  x2: number;
  y2: number;
  /** Visibility (= !gba.oam[i].visible). 1:1 decomp sprite->invisible. */
  invisible: boolean;
  /** Flips (1:1 decomp sprite->hFlip / vFlip). */
  hFlip: boolean;
  vFlip: boolean;
  /** Affine matrix slot (1:1 decomp sprite->oam.matrixNum). */
  matrixNum: number;
  /** 1:1 decomp `sprite->subpriority` — set by CreateSprite's 4th arg, used
   *  by BuildSpritePriorities to order same-OAM-priority sprites. Lower value
   *  = drawn ON TOP. Default 0xFF (= sentinel, equivalent to "behind everything"). */
  subpriority: number;
  /** centerToCornerVec: OAM x/y offset for correct positioning depending on
   *  shape/size/affineMode (1:1 decomp src/sprite.c CalcCenterToCornerVec).
   *  Used by syncSpritesToOam: oam.x = sprite.x + sprite.x2 + centerToCornerVecX. */
  centerToCornerVecX: number;
  centerToCornerVecY: number;
  /** 1:1 decomp `coordOffsetEnabled:1` (sprite.c struct Sprite). When TRUE,
   *  `UpdateOamCoords` (sprite.c:347-351) adds `gSpriteCoordOffsetX/Y` to the OAM
   *  x/y → the sprite follows the camera automatically (= overworld sprites
   *  positioned in fixed WORLD coords via SetSpritePosToMapCoords: NPCs, player,
   *  field effects, warp arrow…). Optional: `undefined`/false = unchanged behaviour
   *  (oam = sprite.x + x2 + centerToCornerVec, without offset). */
  coordOffsetEnabled?: boolean;
  /** Affine anim table name (= SPRITE_AFFINE_ANIM_TABLES key, e.g. 'sAffineAnims_GameFreak').
   *  null if there is no affine anim. */
  affineAnimsTableName: string | null;
  /** Active affine anim: index in table.affineAnims[]. */
  affineAnimNum: number;
  /** Affine anim cmd index (current frame in the animCmd table). */
  affineAnimCmdIndex: number;
  /** Affine anim delay counter (frames remaining before the next cmd). */
  affineAnimDelayCounter: number;
  /** Affine anim accumulators (xScale, yScale, rotation) — set by ApplyAffineAnimFrame. */
  xScale: number;
  yScale: number;
  rotation: number;
  /** Affine anim flags. */
  affineAnimBeginning: boolean;
  affineAnimPaused: boolean;
  /** 1:1 decomp `sAffineAnimStates[matrixNum].loopCounter` (sprite.c:273, struct
   *  AffineAnimState): AFFINEANIMCMD_LOOP counter. Reset by AffineAnimStateReset/
   *  StartAnim (sprite.c:1257/1265). Optional (undefined ≡ 0). */
  affineAnimLoopCounter?: number;
  /** 1:1 decomp `sprite->anchored` (sprite.h) + `#define sAnchorX/Y data[6]/data[7]`
   *  (sprite.c:8-9). Set by SetSpriteMatrixAnchor (sprite.c:1206, minigame countdown):
   *  when true, Begin/ContinueAffineAnim call UpdateSpriteMatrixAnchorPos again to
   *  shift x2/y2 during the scaling (the digits do not slide). Optional
   *  (undefined ≡ false ≡ inert for all non-anchored sprites). */
  anchored?: boolean;
  /** Sprite shape/size for CalcCenterToCornerVec (= OAM_DATAS shape/size values). */
  shape: 0 | 1 | 2;
  size: 0 | 1 | 2 | 3;
  /** Current affineMode (can change via callbacks). */
  affineMode: 0 | 1 | 2 | 3;
  /** Anim ended flag — set by tickSpriteAnims when the anim reaches END. */
  animEnded: boolean;
  /** Affine anim ended flag — set when the affine anim reaches END. */
  affineAnimEnded: boolean;
  /** Callback run each frame (1:1 decomp sprite->callback). */
  callback: ((sprite: DecompSprite, rt: DecompRuntime) => void) | null;
  /** 1:1 decomp callback stored via StoreSpriteCallbackInData6 (sprite.c). In the decomp
   *  the 32-bit callback address is split into data[6]/data[7]; here we keep the
   *  function reference as is. Restored into `callback` by SetCallbackToStoredInData6. */
  inData6Callback?: ((sprite: DecompSprite, rt: DecompRuntime) => void) | null;
  /** sprite ID (our extension for DestroySprite by ID). */
  spriteId: number;
  /** Tile base in objVram (= tileSheetTagToTileStart for the template's tileTag).
   *  Used by tickSpriteAnims to compute the final tileId = tileBase + frame.tileNum. */
  tileBase: number;
  /** OAM mode (1:1 decomp sprite->oam.objMode: NORMAL/BLEND/OBJ_WINDOW). */
  objMode: 0 | 1 | 2;
  // ─── 1:1 STRICT decomp sprite.h anim fields (C1.1 import) ──────────────
  /** 1:1 decomp `sprite->animNum` (sprite.h:209) — index in anims[][]. */
  animNum: number;
  /** 1:1 decomp `sprite->animCmdIndex` (sprite.h:210) — current frame in the
   *  animCmd[] table. Incremented by ContinueAnim when delayCounter=0. */
  animCmdIndex: number;
  /** 1:1 decomp `sprite->animDelayCounter` (sprite.h:211, 6-bit) — frames
   *  remaining before the next cmd dispatch. */
  animDelayCounter: number;
  /** 1:1 decomp `sprite->animLoopCounter` (sprite.h:214) — loop counter for
   *  ANIMCMD_LOOP (= loops still to run). 0 = not looping. */
  animLoopCounter: number;
  /** 1:1 decomp `sprite->animBeginning` (sprite.h:229, 1-bit) — dispatch flag for
   *  AnimateSprite: true → BeginAnim (init), false → ContinueAnim (tick). */
  animBeginning: boolean;
  /** 1:1 decomp `sprite->animPaused` (sprite.h:212, 1-bit) — pause flag: if
   *  true, ContinueAnim skips the advance. */
  animPaused: boolean;
  /** 1:1 decomp `sprite->images` (sprite.h:198) — array of SpriteFrameImage
   *  for anims without a sheet (= tileTag == TAG_NONE). null if the sprite uses a sheet. */
  images: ReadonlyArray<{ data: Uint8Array; size: number }> | null;
  /** 1:1 decomp `sprite->anims` (sprite.h:197) — array of AnimCmd[][] tables.
   *  Each entry[animNum] is an AnimCmd[] terminated by END. */
  anims: ReadonlyArray<ReadonlyArray<unknown>> | null;
  /** 1:1 decomp `sprite->usingSheet` (sprite.h:233, 1-bit) — flag distinguishing
   *  sheet sprite (tile data already in VRAM, just change tileNum) vs
   *  individual images (frame copy from images[N].data per frame). */
  usingSheet: boolean;
  /** 1:1 decomp `sprite->sheetTileStart` (sprite.h:236) — tile base for
   *  sheet sprites. oam.tileNum = sheetTileStart + frame.imageValue. */
  sheetTileStart: number;
  /** 1:1 decomp `sprite->subspriteMode` (sprite.h:225, 2-bit) — flag indicating
   *  whether the sprite uses subspriteTables for rendering:
   *    'off' (SUBSPRITES_OFF, default): render primary OAM normally.
   *    'on'  (SUBSPRITES_ON): skip primary OAM (= hide), render via
   *      subspriteTables[subspriteTableNum] child OAMs.
   *  Decomp `BuildOamBuffer` (sprite.c:1671):
   *    if (!sprite->subspriteTables || sprite->subspriteMode == SUBSPRITES_OFF)
   *        copy sprite->oam to buffer
   *    else AddSubspritesToOamBuffer(sprite, ...);
   *  Our TS port: syncSpritesToOam checks this flag to force oam.visible=false
   *  when 'on' (= functional equivalent of the "skip primary copy"). */
  subspriteMode: 'off' | 'on';
  /** 1:1 decomp `sprite->subspriteTableNum` (sprite.h:226). Index in
   *  subspriteTables for multi-OAM rendering. Set by the ground-effect spine
   *  (UpdateObjectEventElevationAndPriority / SetObjectEventSpriteOamTableForLong
   *  Grass) depending on the elevation. Our renderer indexes the subsprites via
   *  SetSubspriteTables (fixed table) + subspriteMode → this field is structural
   *  (inert for non-split NPCs); kept for 1:1 fidelity. Optional
   *  because it is not read by BuildOamBuffer on the web side. */
  subspriteTableNum?: number;
}

// ─── Task system 1:1 decomp `src/task.c` + `include/task.h` ──────────────────
/** 1:1 `task.h`. */
export const NUM_TASKS = 16;
const NUM_TASK_DATA = 16;
const HEAD_SENTINEL = 0xFE;
const TAIL_SENTINEL = 0xFF;
// TASK_NONE (1:1 task.h:6) imported from the leaf include/task.ts (deduped).

/** 1:1 decomp `struct Task` (task.h:13). `taskId` = slot index (handy TS addition;
 *  the decomp uses the index directly). */
export interface DecompTask {
  taskId: number;
  /** 1:1 `Task.func` (TaskFunc). `TaskDummy` when the slot is inactive. Receives the task
   *  OBJECT (TS convention) where the decomp passes the `u8 taskId`. */
  func: ((task: DecompTask) => void) | null;
  /** 1:1 `Task.isActive`. */
  isActive: boolean;
  /** 1:1 `Task.prev` (index of the previous one in the linked list, or HEAD_SENTINEL). */
  prev: number;
  /** 1:1 `Task.next` (index of the next one, or TAIL_SENTINEL). */
  next: number;
  /** 1:1 `Task.priority` (u8; -1 = slot reset). Determines the execution order. */
  priority: number;
  /** 1:1 `Task.data[NUM_TASK_DATA]` (s16 ×16). Int16Array → native s16 wrap. */
  data: number[];
  /** TS adaptation of `SetTaskFuncWithFollowupFunc` (task.c:139): the decomp packs the
   *  32-bit pointer into data[14..15] (2 s16 halfwords); in TS we store the function
   *  in this dedicated field (the `>>16` of a JS pointer produces NaN). 1:1 semantics. */
  followupFunc: ((task: DecompTask) => void) | null;
}

/** 1:1 decomp `task.c:135 TaskDummy`. */
function TaskDummy(_task: DecompTask): void { /* no-op */ }

/** Creates the 16 slots in the post-`ResetTasks` state (task.c:9). */
function _makeEmptyTasks(): DecompTask[] {
  const arr: DecompTask[] = [];
  for (let i = 0; i < NUM_TASKS; i++) {
    arr.push({
      taskId: i, func: TaskDummy, isActive: false, prev: i, next: i + 1,
      priority: -1, data: new Int16Array(NUM_TASK_DATA) as unknown as number[], followupFunc: null,
    });
  }
  arr[0].prev = HEAD_SENTINEL;
  arr[NUM_TASKS - 1].next = TAIL_SENTINEL;
  return arr;
}

/** 1:1 decomp `MAX_SPRITES` (sprite.h) — `gSprites` is a FIXED array of 64. */
export const MAX_SPRITES = 64;

/**
 * Main decomp runtime. Wraps the GBA engine + C helpers.
 *
 * Typical usage in a scene:
 *   private rt!: DecompRuntime;
 *
 *   create() {
 *     this.gba = new Gba();
 *     this.rt = new DecompRuntime(this.gba);
 *     this.rt.gIntroFrameCounter = 0;
 *     // ... runs Task_Scene1_Load via this.rt
 *   }
 *
 *   update() {
 *     this.bridge.tick();
 *     this.rt.tick();  // run current task + UpdatePaletteFade
 *   }
 */
export class DecompRuntime {
  /** 1:1 decomp `gIntroFrameCounter` (incremented each frame by MainCB2_Intro). */
  gIntroFrameCounter = 0;
  /** 1:1 decomp `gMain` global struct. callback2 = current scene, ticked each frame. */
  gMain = new MainStruct();
  /** 1:1 decomp `gPaletteFade` global. */
  gPaletteFade = new PaletteFade();
  /** 1:1 decomp `struct Task gTasks[NUM_TASKS]` (task.c:4) — FIXED array of 16 slots,
   *  ALL present (a free slot = `isActive:false`, `func:TaskDummy`). Ordered by a
   *  priority linked list (`prev`/`next` + HEAD/TAIL_SENTINEL), 1:1 `task.c`. Accessed by
   *  index `gTasks[taskId]` (never `.get`). */
  gTasks: DecompTask[] = _makeEmptyTasks();
  /** 1:1 decomp `struct Sprite gSprites[MAX_SPRITES]` — fixed array of 64 slots,
   *  indexed by SLOT 0-63 (`undefined` = free slot, vs the dummy sprite on the decomp side).
   *  Access `gSprites[i]` (1:1). CreateSprite scans for the 1st free slot, DestroySprite
   *  resets it to `undefined`. Transitional Map facade removed (Lot 3b keystone E1). */
  // 1:1 decomp `struct Sprite gSprites[MAX_SPRITES + 1]` (sprite.c:280): the 65th slot (index
  // MAX_SPRITES) is the "trash" sentinel for failed allocations (set by ResetSpriteData).
  gSprites: (DecompSprite | undefined)[] = new Array(MAX_SPRITES + 1);
  /** 1:1 decomp `gSpriteCoordOffsetX/Y` (EWRAM, sprite.c:289-290). Camera offset
   *  added by `UpdateOamCoords` to the `coordOffsetEnabled` sprites (= overworld).
   *  Written each frame by `UpdateCameraPanning` (field-camera.ts), read by
   *  `syncSpritesToOam`. On the runtime (= sprite system, like the decomp) to
   *  avoid an import cycle decomp-runtime ↔ field-camera. */
  gSpriteCoordOffsetX = 0;
  gSpriteCoordOffsetY = 0;
  /** Auto-incrementing OAM slot (next free). Accessible (non-private): reset by
   *  `ResetSpriteData` (game/sprite.ts, E2.3b). */
  nextOamSlot = 0;
  /** Auto-incrementing task ID */
  nextTaskId = 0;
  /** Auto-incrementing sprite ID. Accessible (non-private): reset by `ResetSpriteData`. */
  nextSpriteId = 0;
  /** Previous key state, to compute newKeys (rising edge) each frame. */
  private prevHeldKeys = 0;
  /** Flag so that the OAM slots exhausted log only fires once (avoids 999× spam). */
  // Accessible (non-private): read/written by `CreateSpriteAtOam` (game/sprite.ts, E2.3d).
  _oamExhaustedWarned = false;
  /** Track UpdatePaletteFade calls per frame (= 1:1 decomp idempotency).
   *  Reset each frame at the end of tickFixed. Lets a CB2_X that calls
   *  UpdatePaletteFade in its body avoid re-triggering the call at the end
   *  of the frame — without it the fade engine advances 2×, duration /2. */
  private _paletteFadeCalledThisFrame = false;

  /** Track runTasks calls per frame (= 1:1 decomp idempotency).
   *  Reset each frame at the end of runOneFrame. The auto-decomp MainCB2_* call
   *  `RunTasks()` in their body (see option_menu.c:138, intro.c:1042). The
   *  runtime calls `runTasks()` again after callback2 as a backup for the
   *  manual TS MainCB2_* that do not (e.g. MainCB2_Overworld). Without
   *  this flag, the Tasks run 2× → JOY_NEW(DPAD_X) handled 2× → cursor
   *  jumps 2 cells per press (= field option menu bug). */
  private _runTasksCalledThisFrame = false;

  /** Track animateSprites() / buildOamBuffer() per frame (= 1:1 decomp idempotency,
   *  same pattern as _runTasksCalledThisFrame). A CB2 that owns its rendering
   *  sequence (= MainCB2_Overworld, mirror of `OverworldBasic`) calls
   *  `animateSprites()` (AnimateSprites) + `buildOamBuffer()` (BuildOamBuffer) itself, in
   *  the decomp order; the runtime does NOT replay them (no-op via this flag). On the
   *  frames where the body early-returns BEFORE the rendering (warp/fade), the flag stays false
   *  → tickFixed runs them as a fallback (sprites/fade stay alive). */
  private _animateSpritesCalledThisFrame = false;
  private _buildOamCalledThisFrame = false;

  // Video mode (DISPCNT bits 0-2): the ONLY source of truth = `this.gba.videoMode`
  // (gba state, resettable by gba.reset(), readable by the compositor and the probes).
  // The former private field `_dispCntMode` is dissolved — it duplicated this state here.

  // ─── Affine ref point temp storage (BG2 = 0, BG3 = 1) ─────────────────────
  // Affine reg low/high storage per bg index (= 2 or 3, BG affine modes 1+).
  // Indexed [bg][L=0/H=1] for x and y. Allows writing low then high separately
  // (see decomp set BG2X_L then BG2X_H; we assemble it into an s32 once both are set).
  private _bgRefXL = [0, 0, 0, 0];
  private _bgRefXH = [0, 0, 0, 0];
  private _bgRefYL = [0, 0, 0, 0];
  private _bgRefYH = [0, 0, 0, 0];

  private _updateBgRef(bgIdx: 2 | 3, axis: 'x' | 'y'): void {
    const xRaw = (this._bgRefXH[bgIdx] << 16) | this._bgRefXL[bgIdx];
    const yRaw = (this._bgRefYH[bgIdx] << 16) | this._bgRefYL[bgIdx];
    // Sign-extend 32-bit (= JS bit ops keep 32-bit signed).
    const x = xRaw >= 0x80000000 ? xRaw - 0x100000000 : xRaw;
    const y = yRaw >= 0x80000000 ? yRaw - 0x100000000 : yRaw;
    const cfg = this.gba.bg(bgIdx).config;
    cfg.affineRefX = x;
    cfg.affineRefY = y;
    // 1:1 GBATEK "Internal Reference Point Registers": any write to BG2X (resp.
    // BG2Y) IMMEDIATELY copies the new value into the CORRESPONDING internal
    // register of the PPU ("does immediately copy the new value to the corresponding internal
    // register") — PER AXIS: writing X does not reload the internal Y (which keeps
    // advancing by PD). The compositor detects this bump per scanline → mid-frame
    // reload (Mode7).
    if (axis === 'x') cfg.affineRefXGen = (cfg.affineRefXGen + 1) | 0;
    else cfg.affineRefYGen = (cfg.affineRefYGen + 1) | 0;
  }

  // Phase A3 cleanup: secondary Maps `paletteTagToSlot` / `spriteSheet
  // TagToTileStart` / `spriteSheetTagToByteSize` removed. The ONLY source of
  // truth = sSpritePaletteTags + sSpriteTileRangeTags arrays primary
  // (1:1 STRICT decomp sprite.c). All lookups go through sprite.ts
  // helpers: IndexOfSpritePaletteTag, GetSpriteTileStartByTag.
  /** OBJ VRAM ranges freed (FreeSpriteTilesByTag) and reusable by
   *  LoadCompressedSpriteSheet (= 1:1-net decomp AllocSpriteTiles/Free
   *  SpriteTiles bitmap: reclaimed on free, reused on alloc — otherwise the
   *  monotonic cursor exhausts the VRAM (bag icon broken after N navigations). */
  freedSpriteTileRanges: Array<{ offset: number; size: number }> = [];
  // Phase A2 cleanup: `nextObjPalSlot` + `nextSpriteSheetByteOffset` monotonic
  // cursors removed. 1:1 STRICT decomp allocation via sprite.ts:
  //  - AllocSpriteTiles (sprite.c:702-753) scans first-free in bitmap
  //  - AllocSpritePalette (sprite.c:1623-1635) scans first-free sSpritePaletteTags
  // The ONLY source = primary arrays + bitmap, no cursor.
  /** Runtime registry for dynamically-defined sprite anims (= 1:1 decomp pattern
   *  of per-module registration without touching the static auto-generated registry).
   *  Consulted by tickSpriteAnims/StartSpriteAnim as a fallback after SPRITE_ANIMS.
   *  Foundation: object-event-graphics.ts registers 4-direction walk anims here;
   *  Phase 4 will add surf/bike/fishing variants. */
  /** Public (workstream A2): read by tickSpriteAnims relocated into game/sprite.ts. */
  _extraAnims = new Map<string, { frames: ReadonlyArray<{ tileNum: number, duration: number, hFlip?: boolean, vFlip?: boolean }>, terminator: 'END' | 'JUMP', jumpTo?: number }>();
  _extraAnimTables = new Map<string, { anims: ReadonlyArray<string> }>();

  /** Register a runtime sprite anim (= named cmd table + terminator). Idempotent. */
  registerExtraAnim(name: string, def: { frames: ReadonlyArray<{ tileNum: number, duration: number, hFlip?: boolean, vFlip?: boolean }>, terminator: 'END' | 'JUMP', jumpTo?: number }): void {
    this._extraAnims.set(name, def);
  }

  /** Register a runtime sprite anim TABLE (= named array of anim names). */
  registerExtraAnimTable(name: string, table: { anims: ReadonlyArray<string> }): void {
    this._extraAnimTables.set(name, table);
  }

  // (spriteAnimStatesRegister removed — anim convergence 2026-06-22: the consumers
  //  (CreateObjectGraphicsSprite, bag, swap-line, mon-front, CreateSpriteFromTemplate) now set
  //  `sprite.anims` via game/sprite.ts setSpriteAnims. _extraAnims/_extraAnimTables
  //  stay (the anim table is read by resolveAnimTableToAnimCmds).)

  /** Accumulator for fixed 60Hz timing (Phaser update can be > 60Hz). */
  private accumulatorMs = 0;
  /** Frame target = 60Hz GBA. */
  private readonly FRAME_TIME_MS = 1000 / 60;
  /** 1:1 decomp gPlttBufferFaded[256+256]: palette buffer accessible to the callbacks
   *  for CpuCopy16 and other dynamic palette swaps. Wrapper over gba.palette. */
  public readonly gPlttBufferFaded: PaletteBuffer;
  /** 1:1 decomp gPlttBufferUnfaded — the "before fade" version of the palette.
   *  Our simplified version: same as gPlttBufferFaded (= our system palette
   *  fade is less sophisticated than the decomp). */
  public readonly gPlttBufferUnfaded: PaletteBuffer;
  /** Additional palettes loaded at runtime (e.g. text.pal for color cycle).
   *  Looked up by decomp symbol (e.g. 'gIntroGameFreakTextFade_Pal'). */
  public readonly extraPalettes = new Map<string, Uint16Array>();
  /** Registry of sprite callbacks by name (resolves the templates that reference
   *  SpriteCB_X by string, because the ESM modules do not expose the functions on globalThis). */
  public readonly spriteCallbacks = new Map<string, (sprite: DecompSprite, rt: DecompRuntime) => void>();

  constructor(public readonly gba: Gba) {
    this.gPlttBufferFaded = new PaletteBuffer(gba);
    this.gPlttBufferUnfaded = new PaletteBuffer(gba);
  }

  // ============================================================================
  // GetGpuReg / SetGpuReg — wrapper that dispatches to the right gba.* per REG_OFFSET
  // ============================================================================

  /** Engine guard B.2 — HOWLS (deduplicated by (kind,offset)) on a GPU register that is not
   *  modelled, WITHOUT changing the behaviour (GetGpuReg still always returns 0, SetGpuReg still
   *  writes nothing). `kind`: 'r' = read (GetGpuReg default), 'w' = write (SetGpuReg
   *  offset not routed). GLOBAL counter accumulated in __gpuRegGapCount (all occurrences);
   *  1 SINGLE console.error per (kind,offset) and per session (dedup in __gpuRegGapSeen). */
  private _logGpuRegGap(kind: 'r' | 'w', offset: number, value?: number): void {
    const g = globalThis as any;
    g.__gpuRegGapCount = (g.__gpuRegGapCount ?? 0) + 1;
    const seen: Set<string> = g.__gpuRegGapSeen ?? (g.__gpuRegGapSeen = new Set<string>());
    const key = kind + ':' + offset;
    if (seen.has(key)) return;
    seen.add(key);
    const hex = '0x' + (offset & 0xFF).toString(16).toUpperCase().padStart(2, '0');
    if (kind === 'r') {
      console.error(`[GetGpuReg] register ${hex} not modelled → 0`);
    } else {
      const vhex = '0x' + ((value ?? 0) & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
      console.error(`[SetGpuReg] write to register ${hex} not routed (val=${vhex})`);
    }
  }

  GetGpuReg(reg: number): number {
    switch (reg) {
      case REG_OFFSET_DISPCNT: {
        // 1:1 reconstruction: EVERY modelled DISPCNT state must appear here, otherwise
        // the first RMW `SetGpuReg(0, GetGpuReg(0) | bits)` (decomp pattern, e.g.
        // SetBgMode bg.c / SetTextModeAndHideBgs bg.c:239) ERASES the missing bit.
        let v = this.gba.videoMode; // bits 0-2 (video mode — gba source of truth)
        if (this.gba.forcedBlank) v |= DISPCNT_FORCED_BLANK; // bit 7 (otherwise the RMWs erase it)
        if (this.gba.bg(0).config.visible) v |= DISPCNT_BG0_ON;
        if (this.gba.bg(1).config.visible) v |= DISPCNT_BG1_ON;
        if (this.gba.bg(2).config.visible) v |= DISPCNT_BG2_ON;
        if (this.gba.bg(3).config.visible) v |= DISPCNT_BG3_ON;
        if (this.gba.objEnabled) v |= DISPCNT_OBJ_ON; // bit 12 (otherwise the RMWs erase it)
        if (this.gba.windows.win0.enabled) v |= DISPCNT_WIN0_ON;
        if (this.gba.windows.win1.enabled) v |= DISPCNT_WIN1_ON;
        if (this.gba.windows.winObjEnabled) v |= DISPCNT_WINOBJ_ON;
        return v;
      }
      case REG_OFFSET_BG0CNT: return this.buildBgCnt(0);
      case REG_OFFSET_BG1CNT: return this.buildBgCnt(1);
      case REG_OFFSET_BG2CNT: return this.buildBgCnt(2);
      case REG_OFFSET_BG3CNT: return this.buildBgCnt(3);
      case REG_OFFSET_BG0HOFS: return this.gba.bg(0).config.hofs;
      case REG_OFFSET_BG0VOFS: return this.gba.bg(0).config.vofs;
      case REG_OFFSET_BG1HOFS: return this.gba.bg(1).config.hofs;
      case REG_OFFSET_BG1VOFS: return this.gba.bg(1).config.vofs;
      case REG_OFFSET_BG2HOFS: return this.gba.bg(2).config.hofs;
      case REG_OFFSET_BG2VOFS: return this.gba.bg(2).config.vofs;
      case REG_OFFSET_BG3HOFS: return this.gba.bg(3).config.hofs;
      case REG_OFFSET_BG3VOFS: return this.gba.bg(3).config.vofs;
      case REG_OFFSET_BLDCNT:
        return (this.gba.blend.target1 & 0x3F)
             | ((this.gba.blend.mode & 3) << 6)
             | ((this.gba.blend.target2 & 0x3F) << 8);
      case REG_OFFSET_BLDALPHA:
        return (this.gba.blend.alpha1 & 0x1F)
             | ((this.gba.blend.alpha2 & 0x1F) << 8);
      case REG_OFFSET_BLDY:
        return this.gba.blend.brightness & 0x1F;
      case REG_OFFSET_WIN0H:
        return (this.gba.windows.win0.x1 << 8) | this.gba.windows.win0.x2;
      case REG_OFFSET_WIN1H:
        return (this.gba.windows.win1.x1 << 8) | this.gba.windows.win1.x2;
      case REG_OFFSET_WIN0V:
        return (this.gba.windows.win0.y1 << 8) | this.gba.windows.win0.y2;
      case REG_OFFSET_WIN1V:
        return (this.gba.windows.win1.y1 << 8) | this.gba.windows.win1.y2;
      case REG_OFFSET_WININ:
        return (this.gba.windows.win0Inside & 0x3F)
             | (this.gba.windows.win0BlendEnable ? 0x20 : 0)
             | ((this.gba.windows.win1Inside & 0x3F) << 8)
             | (this.gba.windows.win1BlendEnable ? 0x2000 : 0);
      case REG_OFFSET_WINOUT:
        return (this.gba.windows.outsideEnable & 0x3F)
             | (this.gba.windows.outsideBlendEnable ? 0x20 : 0);
      case REG_OFFSET_MOSAIC:
        return (this.gba.mosaic.bgH & 0xF)
             | ((this.gba.mosaic.bgV & 0xF) << 4)
             | ((this.gba.mosaic.objH & 0xF) << 8)
             | ((this.gba.mosaic.objV & 0xF) << 12);
      default:
        // Engine guard B.2: offset not modelled by this GetGpuReg. 1:1 behaviour
        // unchanged (it still always returns 0) — we just HOWL (dedup by offset) so that
        // a read of an unhandled register (e.g. affine 0x20-0x3E, or HW) stops being
        // silent. See audit-reports/engine/fix-b2-gardes.md for the routed/unrouted list.
        this._logGpuRegGap('r', reg);
        return 0;
    }
  }

  private buildBgCnt(bgIdx: 0 | 1 | 2 | 3): number {
    const cfg = this.gba.bg(bgIdx).config;
    let v = (cfg.priority & 3)
          | ((cfg.charBaseIndex & 3) << 2)
          | (cfg.paletteMode ? 0x80 : 0)
          | ((cfg.mapBaseIndex & 31) << 8)
          | (cfg.wraparound ? 0x2000 : 0)
          | ((cfg.screenSize & 3) << 14);
    return v;
  }

  SetGpuReg(reg: number, value: number): void {
    switch (reg) {
      case REG_OFFSET_DISPCNT:
        this.applyDispCnt(value);
        break;
      case REG_OFFSET_BG0CNT: this.applyBgCnt(0, value); break;
      case REG_OFFSET_BG1CNT: this.applyBgCnt(1, value); break;
      case REG_OFFSET_BG2CNT: this.applyBgCnt(2, value); break;
      case REG_OFFSET_BG3CNT: this.applyBgCnt(3, value); break;
      case REG_OFFSET_BG0HOFS: this.gba.bg(0).config.hofs = value & 0x1FF; break;
      case REG_OFFSET_BG0VOFS: this.gba.bg(0).config.vofs = value & 0x1FF; break;
      case REG_OFFSET_BG1HOFS: this.gba.bg(1).config.hofs = value & 0x1FF; break;
      case REG_OFFSET_BG1VOFS: this.gba.bg(1).config.vofs = value & 0x1FF; break;
      case REG_OFFSET_BG2HOFS: this.gba.bg(2).config.hofs = value & 0x1FF; break;
      case REG_OFFSET_BG2VOFS: this.gba.bg(2).config.vofs = value & 0x1FF; break;
      case REG_OFFSET_BG3HOFS: this.gba.bg(3).config.hofs = value & 0x1FF; break;
      case REG_OFFSET_BG3VOFS: this.gba.bg(3).config.vofs = value & 0x1FF; break;
      case REG_OFFSET_BLDCNT: this.applyBldCnt(value); break;
      case REG_OFFSET_BLDALPHA: this.applyBldAlpha(value); break;
      case REG_OFFSET_BLDY: this.gba.blend.brightness = value & 0x1F; break;
      case REG_OFFSET_WIN0H: this.applyWin0H(value); break;
      case REG_OFFSET_WIN1H: this.applyWin1H(value); break;
      case REG_OFFSET_WIN0V: this.applyWin0V(value); break;
      case REG_OFFSET_WIN1V: this.applyWin1V(value); break;
      case REG_OFFSET_WININ: this.applyWinIn(value); break;
      case REG_OFFSET_MOSAIC: this.applyMosaic(value); break;
      case REG_OFFSET_WINOUT:
        this.gba.windows.outsideEnable = value & 0x3F;
        this.gba.windows.outsideBlendEnable = !!(value & 0x20);
        // high byte = WINOBJ (1:1 io_reg: bits 8-13 layers, bit 13 = CLR/blend)
        this.gba.windows.winObjInside = (value >> 8) & 0x3F;
        this.gba.windows.winObjBlendEnable = !!(value & 0x2000);
        break;
      // Affine matrix BG2 (8.8 fixed, sign-extended 16-bit)
      case REG_OFFSET_BG2PA: this.gba.bgAffineMatrices[0].pa = (value << 16) >> 16; break;
      case REG_OFFSET_BG2PB: this.gba.bgAffineMatrices[0].pb = (value << 16) >> 16; break;
      case REG_OFFSET_BG2PC: this.gba.bgAffineMatrices[0].pc = (value << 16) >> 16; break;
      case REG_OFFSET_BG2PD: this.gba.bgAffineMatrices[0].pd = (value << 16) >> 16; break;
      // Affine ref point BG2 (28.8 fixed, reconstructed from L/H halves)
      case REG_OFFSET_BG2X_L: this._bgRefXL[2] = value & 0xFFFF; this._updateBgRef(2, 'x'); break;
      case REG_OFFSET_BG2X_H: this._bgRefXH[2] = value & 0xFFFF; this._updateBgRef(2, 'x'); break;
      case REG_OFFSET_BG2Y_L: this._bgRefYL[2] = value & 0xFFFF; this._updateBgRef(2, 'y'); break;
      case REG_OFFSET_BG2Y_H: this._bgRefYH[2] = value & 0xFFFF; this._updateBgRef(2, 'y'); break;
      // Affine matrix BG3
      case REG_OFFSET_BG3PA: this.gba.bgAffineMatrices[1].pa = (value << 16) >> 16; break;
      case REG_OFFSET_BG3PB: this.gba.bgAffineMatrices[1].pb = (value << 16) >> 16; break;
      case REG_OFFSET_BG3PC: this.gba.bgAffineMatrices[1].pc = (value << 16) >> 16; break;
      case REG_OFFSET_BG3PD: this.gba.bgAffineMatrices[1].pd = (value << 16) >> 16; break;
      // Affine ref point BG3
      case REG_OFFSET_BG3X_L: this._bgRefXL[3] = value & 0xFFFF; this._updateBgRef(3, 'x'); break;
      case REG_OFFSET_BG3X_H: this._bgRefXH[3] = value & 0xFFFF; this._updateBgRef(3, 'x'); break;
      case REG_OFFSET_BG3Y_L: this._bgRefYL[3] = value & 0xFFFF; this._updateBgRef(3, 'y'); break;
      case REG_OFFSET_BG3Y_H: this._bgRefYH[3] = value & 0xFFFF; this._updateBgRef(3, 'y'); break;
      // Engine guard B.2: the switch had NO default → any write to an offset not routed
      // above was SILENTLY swallowed. 1:1 behaviour unchanged (it still writes nothing —
      // no register is modelled for these offsets, e.g. DISPSTAT/VCOUNT = HW interrupts/
      // scanline not emulated), we just HOWL (dedup by offset).
      // See audit-reports/engine/fix-b2-gardes.md.
      default:
        this._logGpuRegGap('w', reg, value);
        break;
    }
  }

  private applyDispCnt(value: number): void {
    const mode = value & 7;
    this.gba.videoMode = mode;
    // Modes 3-5 = bitmap (GBATEK "BG Mode 3-5") — NEVER used by Emerald
    // (grep decomp DISPCNT_MODE_[345] = 0) and not modelled by the compositor.
    // Mode 6-7 = invalid on hardware. We HOWL (once per mode) instead of
    // masking: the BGs fall back cleanly to text rendering (isAffine=false
    // below, derived ONLY from mode 1/2).
    if (mode >= 3) {
      const g = globalThis as Record<string, unknown>;
      const seen = (g.__dispCntBitmapModeSeen ?? (g.__dispCntBitmapModeSeen = new Set<number>())) as Set<number>;
      if (!seen.has(mode)) {
        seen.add(mode);
        console.error(`[applyDispCnt] video mode ${mode} (bitmap/invalid) not modelled — text rendering fallback`);
      }
    }

    // Bits 8-11 : BG0-3 enable
    this.gba.bg(0).config.visible = !!(value & DISPCNT_BG0_ON);
    this.gba.bg(1).config.visible = !!(value & DISPCNT_BG1_ON);
    this.gba.bg(2).config.visible = !!(value & DISPCNT_BG2_ON);
    this.gba.bg(3).config.visible = !!(value & DISPCNT_BG3_ON);

    // Bit 12: OBJ enable (1:1 hardware — DISPCNT=0 ALSO hides the sprites;
    // it was missing → stale OAM visible during the scene inits, hatching verdict).
    this.gba.objEnabled = !!(value & DISPCNT_OBJ_ON);

    // Bit 7: forced blank (1:1 hardware — screen WHITE as long as the bit is set;
    // the decomp screen inits set it to hide the loading). Rendered by
    // the compositor via gba.forcedBlank (batch A3, fix-scanline-ppu.md).
    this.gba.forcedBlank = !!(value & 0x80);

    // Bits 13-15 : Win0/Win1/WinObj enable
    this.gba.windows.win0.enabled = !!(value & DISPCNT_WIN0_ON);
    this.gba.windows.win1.enabled = !!(value & DISPCNT_WIN1_ON);
    this.gba.windows.winObjEnabled = !!(value & DISPCNT_WINOBJ_ON);

    // Mode affine : Mode 1 = BG2 affine, Mode 2 = BG2+BG3 affine
    this.gba.bg(2).config.isAffine = (mode === 1 || mode === 2);
    this.gba.bg(2).config.affineMatrixIndex = 0;
    this.gba.bg(3).config.isAffine = (mode === 2);
    this.gba.bg(3).config.affineMatrixIndex = 1;
  }

  private applyBgCnt(bgIdx: 0 | 1 | 2 | 3, value: number): void {
    const cfg = this.gba.bg(bgIdx).config;
    // 1:1 decomp src/bg.c: SetGpuReg(BGxCNT, value) writes the HW register, but
    // sGpuBgConfigs (= our cfg) stays intact. ShowBgInternal rewrites the
    // register from sGpuBgConfigs at the next ShowBg.
    //
    // Bug session 87 fix: SetGpuReg(BGxCNT, 0) (= clear pattern used by
    // CB2_NewGameBirchSpeech_ReturnFromNamingScreen to clear the HW register)
    // clobbered our cfg → BG configs lost after naming. Fix: skip the update
    // if value === 0 (= "hide register, preserve config").
    if (value === 0) {
      // Treat as "register off" without resetting config (= compositor uses cfg).
      // No modification of cfg.priority/charBase/mapBase/etc.
      return;
    }
    cfg.priority = value & 3;
    cfg.charBaseIndex = (value >> 2) & 3;
    // Bit 6: mosaic, bit 7: 256 color
    cfg.paletteMode = (value & 0x80) ? 1 : 0;
    cfg.mapBaseIndex = (value >> 8) & 31;
    // Bit 13: wrap (BG2/3 affine only)
    cfg.wraparound = !!(value & 0x2000);
    // Bits 14-15: screen size
    cfg.screenSize = ((value >> 14) & 3) as 0 | 1 | 2 | 3;
    // isAffine is controlled exclusively by applyDispCnt (video mode).
    // We also update it here in case applyBgCnt is called before applyDispCnt
    // in a batch of SetGpuReg, but the source of truth stays DISPCNT.
    if (bgIdx === 2) {
      cfg.isAffine = (this.gba.videoMode === 1 || this.gba.videoMode === 2);
      cfg.affineMatrixIndex = 0;
    } else if (bgIdx === 3) {
      cfg.isAffine = (this.gba.videoMode === 2);
      cfg.affineMatrixIndex = 1;
    } else {
      cfg.isAffine = false;
    }
  }

  private applyBldCnt(value: number): void {
    // Bits 6-7: effect (00=off, 01=blend, 10=lighten, 11=darken)
    const effect = (value >> 6) & 3;
    this.gba.blend.mode = effect as 0 | 1 | 2 | 3;
    this.gba.blend.target1 = value & 0x3F;
    this.gba.blend.target2 = (value >> 8) & 0x3F;
  }

  private applyBldAlpha(value: number): void {
    this.gba.blend.alpha1 = value & 0x1F;
    this.gba.blend.alpha2 = (value >> 8) & 0x1F;
  }

  private applyWin0H(value: number): void {
    // High byte = x1 (left), low byte = x2 (right)
    this.gba.windows.win0.x2 = value & 0xFF;
    this.gba.windows.win0.x1 = (value >> 8) & 0xFF;
  }

  private applyWin0V(value: number): void {
    this.gba.windows.win0.y2 = value & 0xFF;
    this.gba.windows.win0.y1 = (value >> 8) & 0xFF;
  }

  private applyWinIn(value: number): void {
    this.gba.windows.win0Inside = value & 0x3F;
    this.gba.windows.win1Inside = (value >> 8) & 0x3F;
    this.gba.windows.win0BlendEnable = !!(value & 0x20);
    this.gba.windows.win1BlendEnable = !!((value >> 8) & 0x20);
  }

  private applyWin1H(value: number): void {
    this.gba.windows.win1.x2 = value & 0xFF;
    this.gba.windows.win1.x1 = (value >> 8) & 0xFF;
  }

  private applyWin1V(value: number): void {
    this.gba.windows.win1.y2 = value & 0xFF;
    this.gba.windows.win1.y1 = (value >> 8) & 0xFF;
  }

  private applyMosaic(value: number): void {
    // REG_MOSAIC : bits 0-3 = BG mosaic H, 4-7 = BG mosaic V
    // bits 8-11 = OBJ mosaic H, 12-15 = OBJ mosaic V
    this.gba.mosaic.bgH = value & 0xF;
    this.gba.mosaic.bgV = (value >> 4) & 0xF;
    this.gba.mosaic.objH = (value >> 8) & 0xF;
    this.gba.mosaic.objV = (value >> 12) & 0xF;
  }

  // ============================================================================
  // LZ77UnCompVram + LoadPalette wrappers (our version: load PNG/bin async)
  // ============================================================================

  /** Loads a 4bpp PNG using a canonical palette (16 colors = 1 bank).
   *  Sets up tile data in bg(bgIdx).vram. */
  async LZ77UnCompVram_Tileset4bpp(pngUrl: string, palette: Uint16Array, bgIdx: 0 | 1 | 2 | 3): Promise<void> {
    const png = await loadIndexedPngWithPal(pngUrl, palette.subarray(0, 16));
    const vram = this.gba.bg(bgIdx).vram;
    vram.set(png.charData.subarray(0, vram.length));
  }

  /** Loads an 8bpp PNG (BG affine) using a canonical palette of 256 colors. */
  async LZ77UnCompVram_Tileset8bpp(pngUrl: string, palette: Uint16Array, bgIdx: 0 | 1 | 2 | 3): Promise<void> {
    const png = await loadIndexedPng8bppWithPal(pngUrl, palette);
    const vram = this.gba.bg(bgIdx).vram;
    vram.set(png.charData.subarray(0, vram.length));
  }

  /** Loads a .bin tilemap (u16 or u8 depending on affineFlag) into bg(bgIdx).tilemap. */
  async LZ77UnCompVram_Tilemap(binUrl: string, bgIdx: 0 | 1 | 2 | 3, affine = false): Promise<void> {
    const tilemap = affine
      ? await loadAffineTilemapBin(binUrl)
      : await loadTilemapBin(binUrl);
    const dst = this.gba.bg(bgIdx).tilemap;
    dst.set(tilemap.subarray(0, dst.length));
  }

  /** Helper: copies char data into objVram with clamp safety. Public (B1): the inline
   *  path of `game/sprite.ts CreateSprite` (tileTag==TAG_NONE) writes the tiles here. */
  _writeToObjVram(charData: Uint8Array, byteOffset: number): void {
    const remainingSpace = this.gba.objVram.length - byteOffset;
    const copySize = Math.min(charData.length, remainingSpace);
    if (copySize > 0) this.gba.objVram.set(charData.subarray(0, copySize), byteOffset);
  }

  /** 1:1 STRICT helper: mark the tiles in sSpriteTileAllocBitmap after
   *  a write with a byteOffset supplied by the caller (= rt.LoadCompressedSpriteSheet
   *  historical paths). Without this mark, the bitmap allocator (= field-effect via
   *  LoadSpriteSheet) sees these tiles as "free" and allocates over them → collision. */
  _markTilesInBitmap(byteOffset: number, byteSize: number): void {
    // Direct import from sprite.ts (formerly `__sprite.sSpriteTileAllocBitmap`) = array primary 1:1 decomp.
    const tileStart = byteOffset >> 5;
    const tileCount = byteSize >> 5;
    for (let n = tileStart; n < tileStart + tileCount; n++) {
      _sSpriteTileAllocBitmap_1to1[n >> 3] |= (1 << (n & 7));
    }
  }

  /** Loads a 4bpp sprite sheet into objVram at an offset (in bytes). Auto-detect palette
   *  via the unique colors (= order of pixel appearance, can diverge from PLTE). */
  async LoadCompressedSpriteSheet(pngUrl: string, byteOffset: number): Promise<{ palette: Uint16Array, byteSize: number }> {
    const png = await loadIndexedPng(pngUrl);
    this._writeToObjVram(png.charData, byteOffset);
    this._markTilesInBitmap(byteOffset, png.charData.length);
    return { palette: png.palette, byteSize: png.charData.length };
  }

  /** "strict" variant: extracts the embedded PNG PLTE → resulting indices match
   *  the canonical order of the decomp. To use for multi-palette sprites
   *  (drops_logo.png where drops + logo share the atlas with different runtime palettes). */
  async LoadCompressedSpriteSheetStrict(pngUrl: string, byteOffset: number): Promise<{ palette: Uint16Array, byteSize: number }> {
    const png = await loadIndexedPngStrict(pngUrl, 4);
    this._writeToObjVram(png.charData, byteOffset);
    this._markTilesInBitmap(byteOffset, png.charData.length);
    return { palette: png.palette, byteSize: png.charData.length };
  }

  /** Variant with a supplied canonical palette. */
  async LoadCompressedSpriteSheetWithPal(pngUrl: string, byteOffset: number, palette: Uint16Array): Promise<{ byteSize: number }> {
    const png = await loadIndexedPngWithPal(pngUrl, palette.subarray(0, 16));
    this._writeToObjVram(png.charData, byteOffset);
    this._markTilesInBitmap(byteOffset, png.charData.length);
    return { byteSize: png.charData.length };
  }

  /** 1:1 decomp `LoadPalette(src, paletteFlatIdx, sizeBytes)` (palette.c:91-95).
   *
   *  flatIdx: flat index into gPlttBuffer (0-511). 0-255 = BG, 256-511 = OBJ.
   *
   *  ⚠️ CRITICAL — Bug session 124 fix: before this fix we wrote DIRECTLY to
   *  `gba.palette.loadBgRange` (= full bypass of gPlttBufferFaded AND of the
   *  `bufferTransferDisabled` gate). Consequence: any sprite/tileset asset
   *  loader that calls LoadPaletteBg/Obj during a warp window leaked NEW colors
   *  into PaletteBanks → palette flash visible before the fade-in (= user A.1).
   *  1:1 decomp fix: write to `gPlttBufferFaded` (+ Unfaded); the `Transfer
   *  PlttBuffer()` at the next VBlank flushes the palette while respecting the gate. */
  LoadPaletteBg(palette: Uint16Array, flatIdx: number): void {
    for (let i = 0; i < palette.length; i++) {
      this.gPlttBufferFaded.set(flatIdx + i, palette[i]);
      this.gPlttBufferUnfaded.set(flatIdx + i, palette[i]);
    }
  }

  LoadPaletteObj(palette: Uint16Array, flatIdx: number): void {
    // flatIdx may be an OBJ_PLTT_ID() (= 256+n*16) or an OBJ-relative index (0-255).
    // gPlttBufferFaded layout: 0-255 = BG, 256-511 = OBJ. If flatIdx < 256, it is
    // an OBJ-relative index → add 256.
    const flatBase = flatIdx >= 256 ? flatIdx : 256 + flatIdx;
    for (let i = 0; i < palette.length; i++) {
      this.gPlttBufferFaded.set(flatBase + i, palette[i]);
      this.gPlttBufferUnfaded.set(flatBase + i, palette[i]);
    }
  }

  /** Loads a .pal file from a URL, then loads it into the BG palette. */
  async LoadPaletteBgFromFile(palUrl: string, flatIdx: number): Promise<Uint16Array> {
    const pal = await loadGbaPal(palUrl);
    this.LoadPaletteBg(pal, flatIdx);
    return pal;
  }

  /** Loads a .pal file, then loads it into the OBJ palette. */
  async LoadPaletteObjFromFile(palUrl: string, flatIdx: number): Promise<Uint16Array> {
    const pal = await loadGbaPal(palUrl);
    this.LoadPaletteObj(pal, flatIdx);
    return pal;
  }

  // ============================================================================
  // BeginNormalPaletteFade + UpdatePaletteFade (1:1 decomp palette_fade.c)
  // ============================================================================

  /** 1:1 decomp BeginNormalPaletteFade(palettes, delay, startY, endY, color).
   *  Starts a brightness fade startY → endY over N frames (N = abs(endY-startY)).
   *
   *  1:1 GBA palette_fade.c: modifies gPlttBufferFaded each frame by blending
   *  Unfaded toward the target color with coefficient evY/16. For a custom color
   *  (e.g. RGB(9,10,10) = dark grey used by Lightning/Rayquaza), we must blend
   *  toward that color, NOT toward white via BLDY.
   *
   *  The `color` string (= name like "RGB_WHITEALPHA" or "RGB(9, 10, 10)") must
   *  be parsed to extract the target RGB15. */
  BeginNormalPaletteFade(palettes: string | number, delay: number, startY: number, endY: number, color: string | number): void {
    // 1:1 decomp src/palette.c:158 BeginNormalPaletteFade: if already active,
    // returns FALSE without doing anything.
    if (this.gPaletteFade.active) {
      return;
    }
    // 1:1 decomp l.169-175: deltaY = 2 by default. If delay < 0, deltaY +=
    // (-delay) then delay = 0 (= the "negative" mode that speeds up).
    let effectiveDelay = delay;
    let effectiveDeltaY = 2;
    if (delay < 0) {
      effectiveDeltaY += (-delay);
      effectiveDelay = 0;
    }
    this.gPaletteFade.deltaY = effectiveDeltaY;
    this.gPaletteFade.active = true;
    this.gPaletteFade.startY = startY;
    this.gPaletteFade.endY = endY;
    // currentFrame/totalFrames are kept for external compat but NOT used
    // by the new tick-based UpdatePaletteFade (= audit V2).
    this.gPaletteFade.currentFrame = 0;
    this.gPaletteFade.totalFrames = Math.max(1, Math.abs(endY - startY));
    this.gPaletteFade.delayPerStep = effectiveDelay;
    this.gPaletteFade.delayRemaining = effectiveDelay;
    // ─── Phase B audit session 83: complete 1:1 decomp init fields ────
    this.gPaletteFade.mode = NORMAL_FADE;
    // 1:1 decomp palette.c:186-189: `if (startY < targetY) yDec = 0; else yDec = 1;`
    // Case startY == targetY → decomp sets yDec=1 (= "decreasing"). Our fix:
    // strict 1:1 with this edge case (= startY < endY → false → yDec=1).
    this.gPaletteFade.yDec = !(startY < endY);
    this.gPaletteFade.softwareFadeFinishing = false;
    this.gPaletteFade.softwareFadeFinishingCounter = 0;
    this.gPaletteFade.hardwareFadeFinishing = false;
    this.gPaletteFade.shouldResetBlendRegisters = false;
    // 1:1 decomp l.180: `gPaletteFade.y = startY`. brightness = our `y`.
    this.gPaletteFade.brightness = startY;
    // ⚠️ Audit Session 92: the decomp `BeginNormalPaletteFade` (palette.c:158-202)
    // does NOT reset `objPaletteToggle`. Our previous reset was a divergence —
    // it could mis-align the BG/OBJ tick alternation across consecutive fades
    // (= e.g. ball-release where the 2nd fade BACK from white must continue from
    // the toggle state left by the 1st fade TO white). 1:1 decomp: preserve
    // toggle. The decomp's `ResetPaletteFadeControl` (= called once at scene
    // init) is the only place that resets it.
    // Parse selected palettes mask (1:1 decomp BG bits 0-15 + OBJ bits 16-31).
    // Decomp: u32 mask, BG palettes 0-15 = bits 0-15, OBJ palettes 0-15 = bits 16-31.
    // Default = "all" (e.g. PALETTES_ALL = 0xFFFFFFFF).
    let palMask = 0xFFFFFFFF;
    if (typeof palettes === 'number') {
      palMask = palettes >>> 0;
    } else if (typeof palettes === 'string') {
      // Strings like "PALETTES_ALL", "PALETTES_BG", "PALETTES_BG & ~(0x21)", etc.
      // Best-effort eval: substitute known constants then parse.
      const PALETTES_ALL = 0xFFFFFFFF;
      const PALETTES_BG = 0xFFFF;
      const PALETTES_OBJECTS = 0xFFFF0000;
      try {
        const expr = palettes
          .replace(/PALETTES_ALL/g, '0xFFFFFFFF')
          .replace(/PALETTES_BG/g, '0xFFFF')
          .replace(/PALETTES_OBJECTS/g, '0xFFFF0000');
        // eslint-disable-next-line no-new-func
        palMask = (new Function(`return (${expr}) >>> 0`))();
      } catch {
        palMask = 0xFFFFFFFF;
        void PALETTES_ALL; void PALETTES_BG; void PALETTES_OBJECTS;
      }
    }
    this.gPaletteFade.selectedPalettes = palMask >>> 0;
    // Parse target color → RGB15 u16. Color can be:
    //   - string macro: "RGB_BLACK" / "RGB_WHITEALPHA" / "RGB(9, 10, 10)"
    //   - number direct: u16 RGB15 packed (case: auto code that resolves RGB() inline)
    let targetR15 = 0, targetG15 = 0, targetB15 = 0;
    if (typeof color === 'number') {
      targetR15 = color & 0x1F;
      targetG15 = (color >> 5) & 0x1F;
      targetB15 = (color >> 10) & 0x1F;
    } else if (color === 'RGB_BLACK') {
      targetR15 = 0; targetG15 = 0; targetB15 = 0;
    } else if (color === 'RGB_WHITE' || color === 'RGB_WHITEALPHA') {
      targetR15 = 31; targetG15 = 31; targetB15 = 31;
    } else if (typeof color === 'string') {
      // "RGB(r, g, b)" form (= 5-bit per channel decomp values)
      const m = color.match(/RGB\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/);
      if (m) {
        targetR15 = Math.min(31, +m[1]);
        targetG15 = Math.min(31, +m[2]);
        targetB15 = Math.min(31, +m[3]);
      } else {
        // Fallback white
        targetR15 = 31; targetG15 = 31; targetB15 = 31;
      }
    } else {
      targetR15 = 31; targetG15 = 31; targetB15 = 31;
    }
    this.gPaletteFade.targetR = targetR15;
    this.gPaletteFade.targetG = targetG15;
    this.gPaletteFade.targetB = targetB15;
    // ⚠️ DO NOT reset gba.blend.mode/brightness here. It was an old hack
    // for white fades (= when our palette fade was implemented via BLDY).
    // Now the fade modifies gPlttBufferFaded entries directly, and BLDCNT/BLDY
    // is used INDEPENDENTLY by some scenes (= option menu darken effect
    // for the WIN0 highlight cursor). 1:1 decomp BeginNormalPaletteFade does not touch
    // BLDCNT/BLDY either.
    //
    // 1:1 decomp BeginNormalPaletteFade l.191: calls UpdatePaletteFade() once
    // before return, to apply the initial startY to the Faded buffer. Audit
    // V2: reset _paletteFadeCalledThisFrame before, so it is not skipped.
    const wasFlagged = this._paletteFadeCalledThisFrame;
    this._paletteFadeCalledThisFrame = false;
    this.UpdatePaletteFade();
    this._paletteFadeCalledThisFrame = wasFlagged;
    // 1:1 decomp palette.c:193-199: IMMEDIATE flush gPlttBufferFaded → PLTT
    // (`CpuCopy32(gPlttBufferFaded, PLTT, PLTT_SIZE)`), bufferTransferDisabled
    // temporarily forced to FALSE. Makes the 1st step of the fade visible RIGHT AWAY this frame
    // even if no VBlankCB is draining yet (= anti-flash at screen init, see
    // palette.md MISSING #4). Before: the flush only happened at the next VBlank AND
    // only if `gMain.vblankCallback != null` (runOneFrame l.2070) → a Begin
    // during vblankCallback==null did not show its startY (PLTT frozen).
    const temp = this.gPaletteFade.bufferTransferDisabled;
    this.gPaletteFade.bufferTransferDisabled = false;
    this.gPlttBufferFaded.flushTo();  // = CpuCopy32(Faded → PLTT) ; flushTo ignores bufferTransferDisabled (the gate is at the caller)
    // 1:1 decomp l.196: sPlttBufferTransferPending = FALSE (our equivalent =
    //  the idempotence of `_paletteFadeCalledThisFrame`, already handled).
    if (this.gPaletteFade.mode === HARDWARE_FADE && this.gPaletteFade.active) {
      // 1:1 decomp l.197-198: UpdateBlendRegisters() if HARDWARE_FADE is active.
      // INERT here (BeginNormalPaletteFade always sets mode=NORMAL_FADE l.1110),
      // but transcribed for fidelity to the C body (BLDCNT=0x050, BLDY=0x054).
      this.SetGpuReg(0x050, this.gPaletteFade.multipurpose1 & 0xFFFF);
      this.SetGpuReg(0x054, this.gPaletteFade.brightness);
    }
    this.gPaletteFade.bufferTransferDisabled = temp;
  }

  /** @deprecated audit V2 — use _applyPaletteFadeStepHalf instead. Kept for the
   *  external callers (e.g. tests) that want a full apply in 1 call.
   *  Processes BOTH BG + OBJ halves in a single call (= old behaviour).
   *
   *  1:1 decomp UpdateNormalPaletteFade: iterates bank by bank (16 entries each),
   *  skipping the non-selected banks.
   *  For the NON-selected palettes: Faded[i] stays intact (= value written
   *  by the CpuCopy16 sprite cb, or from the previous frame). Critical for bank 5
   *  Rayquaza scene: excluded from the fade `& ~(0x21)` but must keep its original colors
   *  (sky blue, body green, etc) while the other banks fade. */
  private _applyPaletteFadeStep(brightness: number): void {
    const tR = this.gPaletteFade.targetR;
    const tG = this.gPaletteFade.targetG;
    const tB = this.gPaletteFade.targetB;
    const w = brightness;  // 0..16 (16 = full target)
    const selected = this.gPaletteFade.selectedPalettes >>> 0;
    // 32 banks total (16 BG + 16 OBJ). Each bank = 16 entries u16.
    // 1:1 decomp src/util.c:264 BlendPalette: `r + (((tR - r) * coeff) >> 4)`
    // Truncation, no +8 round (= exact decomp match).
    for (let bank = 0; bank < 32; bank++) {
      if (((selected >>> bank) & 1) === 0) continue;  // skip non-selected
      const baseIdx = bank * 16;
      for (let entry = 0; entry < 16; entry++) {
        const i = baseIdx + entry;
        const u = this.gPlttBufferUnfaded.get(i);
        const r5 = u & 0x1F;
        const g5 = (u >> 5) & 0x1F;
        const b5 = (u >> 10) & 0x1F;
        const newR = r5 + (((tR - r5) * w) >> 4);
        const newG = g5 + (((tG - g5) * w) >> 4);
        const newB = b5 + (((tB - b5) * w) >> 4);
        const packed = (newR & 0x1F) | ((newG & 0x1F) << 5) | ((newB & 0x1F) << 10);
        this.gPlttBufferFaded.set(i, packed);
      }
    }
  }

  /** Tick of the palette fade. To call each frame.
   *  Returns TRUE while the fade is active (1:1 decomp bool8).
   *
   *  ⚠️ Audit V2 rewrite: 1:1 decomp src/palette.c:UpdateNormalPaletteFade
   *  (l.408-492). The old impl used a linear frame counter
   *  (currentFrame/totalFrames) that computed brightness via interpolation —
   *  that worked for the total durations but missed:
   *    1) `objPaletteToggle` which gates the BG work (toggle=0) vs OBJ (toggle=1).
   *    2) `deltaY` step (2 by default) which advances y by 2 per "round complete"
   *       (= one round = BG processed + OBJ processed = 2 frames).
   *    3) `delayCounter` only increments when toggle=0 (= 1 frame in 2).
   *    4) `softwareFadeFinishingCounter` which waits 4 more frames once
   *       y reaches targetY before setting active=false.
   *
   *  For 1:1 fidelity, we simulate the tick-by-tick pattern: each call
   *  processes either BG (= banks 0-15) or OBJ (= banks 16-31), not both.
   *  y advances after both halves have been processed. */
  UpdatePaletteFade(): boolean {
    // 1:1 decomp idempotency guard: marks the call for this frame. The
    // final tickFixed check `!_paletteFadeCalledThisFrame` skips the second call.
    this._paletteFadeCalledThisFrame = true;
    const f = this.gPaletteFade;
    if (!f.active) {
      // softwareFadeFinishing latch: reset after 1 frame.
      if (f.softwareFadeFinishing) f.softwareFadeFinishing = false;
      return false;
    }

    // ─── 1:1 decomp HARDWARE_FADE (palette.c UpdateHardwarePaletteFade +
    //     UpdateBlendRegisters) ──────────────────────────────────────────────
    // BeginHardwarePaletteFade (= the reshow fade, BLDCNT+BLDY hardware) animates y and
    // WRITES the BLDCNT/BLDY registers each frame → the compositor darkens the whole
    // screen (synced fade). Before: this mode fell into the SOFTWARE path
    // (which animates brightness but NEVER writes gba.blend) → the reshow fade was
    // INVISIBLE (progressive appearance of the elements). The software path is skipped here.
    if (f.mode === HARDWARE_FADE) {
      if (f.delayRemaining < f.multipurpose2) {
        f.delayRemaining++;
      } else {
        f.delayRemaining = 0;
        if (!f.yDec) {
          f.brightness++;
          if (f.brightness > f.endY) { f.hardwareFadeFinishing = true; f.brightness--; }
        } else {
          const yPrev = f.brightness--;
          if (yPrev - 1 < f.endY) { f.hardwareFadeFinishing = true; f.brightness++; }
        }
      }
      // UpdateBlendRegisters (palette.c:795): BLDCNT=0x050, BLDY=0x054.
      this.SetGpuReg(0x050, f.multipurpose1 & 0xFFFF);
      this.SetGpuReg(0x054, f.brightness);
      if (f.hardwareFadeFinishing) {
        f.hardwareFadeFinishing = false;
        f.mode = 0 /* NORMAL_FADE */;
        f.multipurpose1 = 0;
        f.brightness = 0;
        f.active = false;
      }
      return f.active;
    }

    // ─── 1:1 decomp FAST_FADE (palette.c:124-129 dispatch) ───────────────────
    // Before: only HARDWARE_FADE was routed; FAST_FADE fell into the NORMAL path
    // with a residual `selectedPalettes` (=0 after the previous fade) → ZERO
    // palette writes, ~30 frames wasted then active=false → the BeginFastPaletteFade(3)
    // at the end of battle (battle_main.ts:5743, battle_script_commands.ts:9910) did
    // NOT produce any fade. UpdateFastPaletteFade (src/palette.ts, 1:1 body)
    // does its OWN `!active` guards + IsSoftwarePaletteFadeFinishing (like the C),
    // and sets mode=NORMAL_FADE + softwareFadeFinishing when y reaches 0 → the next tick
    // resumes the NORMAL path for the end ramp. Per-frame idempotence is kept:
    // `_paletteFadeCalledThisFrame` is already set at the top of the call, and
    // UpdateFastPaletteFade never calls UpdatePaletteFade again (no recursion).
    if (f.mode === FAST_FADE) {
      _UpdateFastPaletteFade();
      return f.active;
    }

    // ─── 1:1 decomp IsSoftwarePaletteFadeFinishing (palette.c:809-830) ──
    // Counter ramps 0→4 (= 5 frames). When 4 is reached: active=FALSE +
    // softwareFadeFinishing=FALSE + counter=0 in the SAME call (= 1:1).
    // During these 5 frames, return TRUE (= PALETTE_FADE_STATUS_ACTIVE).
    if (f.softwareFadeFinishing) {
      if (f.softwareFadeFinishingCounter === 4) {
        f.active = false;
        f.softwareFadeFinishing = false;  // 1:1 decomp — clear in the SAME tick
        f.softwareFadeFinishingCounter = 0;
      } else {
        f.softwareFadeFinishingCounter++;
      }
      return true;  // = PALETTE_FADE_STATUS_ACTIVE while finishing
    }

    // ─── 1:1 decomp UpdateNormalPaletteFade body (l.420-486) ─────────
    // Delay gate: delayCounter increments only when toggle == 0.
    // When the counter reaches delayPerStep, reset to 0 and continue.
    if (!f.objPaletteToggle) {
      if (f.delayRemaining < f.delayPerStep) {
        f.delayRemaining++;
        return true;  // delay frame, processes no palette
      }
      f.delayRemaining = 0;
    }

    // ─── Apply fade step for BG (toggle=0) or OBJ (toggle=1) ───────
    // 1:1 decomp l.434-454: selectedPalettes >> 16 if OBJ, otherwise raw.
    // paletteOffset = OBJ_PLTT_OFFSET (=256) if OBJ, otherwise 0.
    const half: 'bg' | 'obj' = f.objPaletteToggle ? 'obj' : 'bg';
    this._applyPaletteFadeStepHalf(f.brightness, half);

    // 1:1 decomp l.456: objPaletteToggle ^= 1.
    f.objPaletteToggle = !f.objPaletteToggle;

    // 1:1 decomp l.458: if (!objPaletteToggle) — = right after having processed
    // OBJ (= now we flip to BG = toggle becomes 0). At this point we
    // advance y toward targetY.
    if (!f.objPaletteToggle) {
      if (f.brightness === f.endY) {
        // Reached: trigger finishing.
        f.selectedPalettes = 0;  // 1:1 decomp l.462
        f.softwareFadeFinishing = true;
        // (counter ramps from 0 in IsSoftwarePaletteFadeFinishing)
      } else {
        // Advance y toward endY by deltaY.
        if (!f.yDec) {
          let val = f.brightness + f.deltaY;
          if (val > f.endY) val = f.endY;
          f.brightness = val;
        } else {
          let val = f.brightness - f.deltaY;
          if (val < f.endY) val = f.endY;
          f.brightness = val;
        }
      }
    }

    return true;  // PALETTE_FADE_STATUS_ACTIVE
  }

  /** 1:1 decomp UpdateNormalPaletteFade body inner loop (l.444-454).
   *  Processes one half (BG = banks 0-15, OBJ = banks 16-31) with the brightness coeff. */
  private _applyPaletteFadeStepHalf(brightness: number, half: 'bg' | 'obj'): void {
    const tR = this.gPaletteFade.targetR;
    const tG = this.gPaletteFade.targetG;
    const tB = this.gPaletteFade.targetB;
    const w = brightness;
    const selected = this.gPaletteFade.selectedPalettes >>> 0;
    // BG: bits 0-15 of selected → banks 0-15. OBJ: bits 16-31 → banks 16-31.
    const bankStart = half === 'bg' ? 0 : 16;
    const bankEnd = half === 'bg' ? 16 : 32;
    const bitOffset = half === 'bg' ? 0 : 16;
    for (let bank = bankStart; bank < bankEnd; bank++) {
      if (((selected >>> (bank - bankStart + bitOffset)) & 1) === 0) continue;
      const baseIdx = bank * 16;
      for (let entry = 0; entry < 16; entry++) {
        const i = baseIdx + entry;
        const u = this.gPlttBufferUnfaded.get(i);
        const r5 = u & 0x1F;
        const g5 = (u >> 5) & 0x1F;
        const b5 = (u >> 10) & 0x1F;
        const newR = r5 + (((tR - r5) * w) >> 4);
        const newG = g5 + (((tG - g5) * w) >> 4);
        const newB = b5 + (((tB - b5) * w) >> 4);
        const packed = (newR & 0x1F) | ((newG & 0x1F) << 5) | ((newB & 0x1F) << 10);
        this.gPlttBufferFaded.set(i, packed);
      }
    }
  }

  /** @deprecated kept for backward compat with code that still calls it externally.
   *  Audit V2: the new tick-based UpdatePaletteFade doesn't use this anymore. */
  private _currentFadeBrightness(): number {
    return this.gPaletteFade.brightness;
  }

  // ============================================================================
  // CreateSprite + setupOam — wrapper over gba.oam
  // ============================================================================

  /** 1:1 decomp CreateSprite(template, x, y, subpriority).
   *  Our simplified version: assigns the next OAM slot, configures it, returns spriteId.
   *  The template must contain: tileId, paletteBank, shape, size, priority, paletteMode, affineMode. */
  /** Delegates to `CreateSpriteAtOam` (game/sprite.ts, E2.3d) — sprite creation
   *  primitive. Method kept transitionally (112 call-sites `rt.CreateSpriteAtOam`). */
  CreateSpriteAtOam(cfg: Parameters<typeof _CreateSpriteAtOam_1to1>[1]): { spriteId: number, oamIndex: number } {
    return _CreateSpriteAtOam_1to1(this, cfg);
  }

  /** 1:1 decomp `CreateCopySpriteAt(struct Sprite *sprite, s16 x, s16 y, u8 subpriority)`
   *  (event_object_movement.c:2343-2359): copies an existing sprite into a free slot
   *  (scan from the end = `CreateSpriteAtEnd`) at the position (x, y), with the
   *  given subpriority. Used by `SetUpReflection` (reflections) which copies the sprite
   *  of the object. Returns spriteId, or MAX_SPRITES(64) if full.
   *
   *  Decomp: `gSprites[i] = *sprite` copies the ENTIRE struct. Our model separates
   *  the OAM (gba.oam[oamIndex]) → we allocate a new OAM slot via CreateSpriteAtOam
   *  (which also scans from the end with fromEnd), then copy the rendering/anim/
   *  sheet state of the source sprite + the source OAM. x/y/subpriority are overwritten (1:1). */
  createCopySpriteAt(source: DecompSprite, x: number, y: number, subpriority: number): number {
    const srcOam = this.gba.oam[source.oamIndex];
    const { spriteId, oamIndex } = this.CreateSpriteAtOam({
      tileId: srcOam.tileId, paletteBank: srcOam.paletteBank,
      x, y,
      shape: source.shape, size: source.size,
      priority: srcOam.priority,
      paletteMode: srcOam.paletteMode,
      affineMode: source.affineMode,
      affineParamIndex: source.matrixNum,
      fromEnd: true,
    });
    if (spriteId === 64) return 64;
    const copy = this.gSprites[spriteId]!;
    const dstOam = this.gba.oam[oamIndex];
    // Copy the state of the source sprite (= `gSprites[i] = *sprite`), except identity
    // (oamIndex/spriteId/data already new).
    copy.images = source.images;
    copy.anims = source.anims;
    copy.animNum = source.animNum;
    copy.animCmdIndex = source.animCmdIndex;
    copy.tileBase = source.tileBase;
    copy.usingSheet = source.usingSheet;
    copy.sheetTileStart = source.sheetTileStart;
    copy.centerToCornerVecX = source.centerToCornerVecX;
    copy.centerToCornerVecY = source.centerToCornerVecY;
    copy.objMode = source.objMode;
    copy.subspriteMode = source.subspriteMode;
    copy.coordOffsetEnabled = source.coordOffsetEnabled;
    copy.hFlip = source.hFlip;
    copy.vFlip = source.vFlip;
    // Copy the source OAM (tileId/palette/shape/size/flip/affine), then override pos.
    dstOam.tileId = srcOam.tileId;
    dstOam.flipH = srcOam.flipH;
    dstOam.flipV = srcOam.flipV;
    dstOam.objMode = srcOam.objMode;
    // 1:1 : x/y/subpriority overridden.
    copy.x = x;
    copy.y = y;
    copy.subpriority = subpriority;
    return spriteId;
  }

  // (CreateSpriteInline removed — B3 2026-06-22: the call-sites (battle anims placeholders
  //  `images:[]`, clones, pokeball healthbox) now call the free-fn bridge `CreateSprite`
  //  which routes the inline path to game/sprite.ts CreateSprite. No more pass-through method.)

  /** Gets a sprite by its ID. */
  getSprite(spriteId: number): DecompSprite | undefined {
    return this.gSprites[spriteId];
  }

  // OAM matrix allocation: the ONLY state = `gOamMatrixAllocBitmap` (1:1 decomp),
  // managed by Alloc/FreeOamMatrix in game/sprite.ts. Former `_matrixUsed` Set removed (E2.3c:
  // a 2nd allocator with separate state = possible collision). Slot 0 reserved = identity matrix
  // of the affineMode=OFF sprites, never allocated (scan from 1).

  /** Set sprite visibility — sets sprite.invisible, syncSpritesToOam propagates it to oam. */
  setSpriteInvisible(spriteId: number, invisible: boolean): void {
    const s = this.gSprites[spriteId];
    if (!s) return;
    s.invisible = invisible;
    this.gba.oam[s.oamIndex].visible = !invisible;  // immediate too (before next sync)
  }

  /** Attaches a callback to a sprite (1:1 decomp `sprite->callback = SpriteCB_X`). */
  setSpriteCallback(spriteId: number, cb: ((sprite: DecompSprite, rt: DecompRuntime) => void) | null): void {
    const s = this.gSprites[spriteId];
    if (s) s.callback = cb;
  }

  /** 1:1 decomp `SetMainCallback2(cb)` — swaps the current scene.
   *  Resets gMain.state to 0 (= the new scene restarts from case 0 of its
   *  state machine). Preserved: gIntroFrameCounter, gTasks, gSprites
   *  (= the Tasks created by the previous scene keep running until DestroyTask).
   *
   *  Typical usage: at the end of a Task (e.g. Task_Scene2_End), call
   *  `rt.SetMainCallback2(CB2_InitTitleScreen)` to go to the title. */
  SetMainCallback2(cb: CB2Callback | null): void {
    this.gMain.callback2 = cb;
    this.gMain.state = 0;
  }

  /** 1:1 decomp `SetMainCallback1(cb)` — installs the callback1.
   *  Decomp main loop CallCallbacks: `if (gMain.callback1) gMain.callback1();`
   *  BEFORE callback2. Used by the overworld (CB2_NewGame line 1546 sets
   *  CB1_Overworld). Pre-VBlank logic: object events tick + map scroll.
   *  Set to NULL during the transitions (CB2_LoadMap line 1577). */
  SetMainCallback1(cb: CB1Callback | null): void {
    this.gMain.callback1 = cb;
  }

  /** 1:1 decomp `SetVBlankCallback(cb)` — installs a VBlank callback.
   *  Our engine: no-op for now (the VBlank effects go through tickFixed
   *  or gba.addVBlankCallback). Kept for compat with transcribed code. */
  SetVBlankCallback(_cb: (() => void) | null): void {
    this.gMain.vblankCallback = _cb;
  }

  /** 1:1 decomp StartSpriteAffineAnim(sprite, animNum) — delegated to sprite-engine-impl. */
  StartSpriteAffineAnim(spriteId: number, animNum: number): void {
    const sprite = this.gSprites[spriteId];
    if (!sprite) return;
    _StartSpriteAffineAnim(sprite, animNum);
  }

  /** 1:1 decomp CpuCopy16(src, dst, sizeBytes): 16-bit aligned memcpy.
   *  Source: Uint16Array (e.g. extraPalettes.get('gIntroGameFreakTextFade_Pal')).
   *  Dst: flatIdx in gPlttBufferFaded/Unfaded (256 BG + 256 OBJ).
   *  Count: number of u16 entries to copy (= sizeBytes / 2).
   *
   *  HEURISTIC: decomp differentiates `&gPlttBufferUnfaded[X]` (bulk init,
   *  count > 1) vs `&gPlttBufferFaded[X]` (dynamic sprite cb, count == 1).
   *  We can't see the dst symbol at runtime, but we can use the count:
   *   - count == 1   → write FADED ONLY (= dynamic effect, Unfaded preserved
   *     so future BlendPalette restores from original — critical for the
   *     SpriteCB_Lightning / Orb attack flow on Scene 3).
   *   - count >= 2   → write BOTH (= bulk palette load, Unfaded set as
   *     reference + Faded set immediately for current display).
   *
   *  Usage callback: rt.CpuCopy16(textPal, srcOffset, dstFlat, count) */
  CpuCopy16(src: ArrayLike<number>, srcOffset: number, dstFlat: number, count: number): void {
    if (count <= 1) {
      // Dynamic sprite-cb effect (write Faded only, preserve Unfaded for fade restore).
      this.gPlttBufferFaded.cpuCopy16(src, srcOffset, dstFlat, count);
    } else {
      // Bulk palette load (init or full bank copy): both buffers.
      this.gPlttBufferUnfaded.cpuCopy16(src, srcOffset, dstFlat, count);
      this.gPlttBufferFaded.cpuCopy16(src, srcOffset, dstFlat, count);
    }
  }

  /** Loads a .pal file and stores it in extraPalettes for use by CpuCopy16
   *  in the callbacks (e.g. SpriteCB_LogoLetter which copies from text.pal). */
  async LoadExtraPalette(symbolName: string, palUrl: string): Promise<void> {
    const pal = await loadGbaPal(palUrl);
    this.extraPalettes.set(symbolName, pal);
    if (RT_DEBUG) console.log(`[runtime] extraPalette ${symbolName} loaded (${pal.length} colors)`);
  }

  /** Registers a preloaded palette (sync, for data already in assetCache). */
  setExtraPalette(symbolName: string, pal: Uint16Array): void {
    this.extraPalettes.set(symbolName, pal);
  }

  /** Gets an additional palette (1:1 decomp `gXxx_Pal[N]` access). */
  getExtraPalette(symbolName: string): Uint16Array | null {
    return this.extraPalettes.get(symbolName) ?? null;
  }

  // ============================================================================
  // CreateTask + DestroyTask (1:1 decomp task system)
  // ============================================================================

  /** 1:1 decomp `task.c:27 CreateTask(func, priority)`: 1st inactive slot (0..15),
   *  sets func/priority, InsertTask (priority order), memset data, isActive=TRUE.
   *  Returns 0 if no free slot (decomp quirk: 0 is a valid taskId). */
  CreateTask(func: (task: DecompTask) => void, priority: number): number {
    for (let i = 0; i < NUM_TASKS; i++) {
      if (!this.gTasks[i].isActive) {
        this.gTasks[i].func = func;
        this.gTasks[i].priority = priority & 0xFF;
        this.InsertTask(i);
        // memset data (native s16 wrap via Int16Array — critical for `data[N]+=K`).
        const d = this.gTasks[i].data;
        for (let k = 0; k < NUM_TASK_DATA; k++) d[k] = 0;
        this.gTasks[i].followupFunc = null;
        this.gTasks[i].isActive = true;
        if (RT_DEBUG) console.log('[CreateTask] taskId=', i, 'prio=', priority, 'count=', this.GetTaskCount());
        return i;
      }
    }
    return 0;
  }

  /** 1:1 decomp `task.c:47 InsertTask` — inserts `newTaskId` into the linked list
   *  by its priority (before the 1st task of STRICTLY higher priority; otherwise
   *  at the tail → equal priorities are appended at the end). */
  private InsertTask(newTaskId: number): void {
    let taskId = this.FindFirstActiveTask();
    if (taskId === NUM_TASKS) {
      this.gTasks[newTaskId].prev = HEAD_SENTINEL;
      this.gTasks[newTaskId].next = TAIL_SENTINEL;
      return;
    }
    for (;;) {
      if (this.gTasks[newTaskId].priority < this.gTasks[taskId].priority) {
        this.gTasks[newTaskId].prev = this.gTasks[taskId].prev;
        this.gTasks[newTaskId].next = taskId;
        if (this.gTasks[taskId].prev !== HEAD_SENTINEL)
          this.gTasks[this.gTasks[taskId].prev].next = newTaskId;
        this.gTasks[taskId].prev = newTaskId;
        return;
      }
      if (this.gTasks[taskId].next === TAIL_SENTINEL) {
        this.gTasks[newTaskId].prev = taskId;
        this.gTasks[newTaskId].next = this.gTasks[taskId].next;
        this.gTasks[taskId].next = newTaskId;
        return;
      }
      taskId = this.gTasks[taskId].next;
    }
  }

  /** 1:1 decomp `task.c:124 FindFirstActiveTask`: 1st active slot whose prev==HEAD_SENTINEL
   *  (= the head of the linked list). Returns NUM_TASKS if no task is active. */
  private FindFirstActiveTask(): number {
    let taskId: number;
    for (taskId = 0; taskId < NUM_TASKS; taskId++)
      if (this.gTasks[taskId].isActive === true && this.gTasks[taskId].prev === HEAD_SENTINEL)
        break;
    return taskId;
  }

  /** 1:1 decomp `task.c:84 DestroyTask`: isActive=FALSE + removes from the linked list. */
  DestroyTask(taskId: number): void {
    const t = this.gTasks[taskId];
    if (!t || !t.isActive) return;
    t.isActive = false;
    if (t.prev === HEAD_SENTINEL) {
      if (t.next !== TAIL_SENTINEL)
        this.gTasks[t.next].prev = HEAD_SENTINEL;
    } else if (t.next === TAIL_SENTINEL) {
      this.gTasks[t.prev].next = TAIL_SENTINEL;
    } else {
      this.gTasks[t.prev].next = t.next;
      this.gTasks[t.next].prev = t.prev;
    }
  }

  /** 1:1 decomp `task.c:9 ResetTasks` — resets the 16 slots + links the list. */
  ResetTasks(): void {
    for (let i = 0; i < NUM_TASKS; i++) {
      const t = this.gTasks[i];
      t.isActive = false;
      t.func = TaskDummy;
      t.prev = i;
      t.next = i + 1;
      t.priority = -1;
      t.followupFunc = null;
      for (let k = 0; k < NUM_TASK_DATA; k++) t.data[k] = 0;
    }
    this.gTasks[0].prev = HEAD_SENTINEL;
    this.gTasks[NUM_TASKS - 1].next = TAIL_SENTINEL;
  }

  /** 1:1 decomp `task.c:155 FuncIsActiveTask`. */
  FuncIsActiveTask(func: (task: DecompTask) => void): boolean {
    for (let i = 0; i < NUM_TASKS; i++)
      if (this.gTasks[i].isActive === true && this.gTasks[i].func === func) return true;
    return false;
  }

  /** 1:1 decomp `task.c:166 FindTaskIdByFunc` — TASK_NONE if absent. */
  FindTaskIdByFunc(func: (task: DecompTask) => void): number {
    for (let i = 0; i < NUM_TASKS; i++)
      if (this.gTasks[i].isActive === true && this.gTasks[i].func === func) return i;
    return TASK_NONE;
  }

  /** 1:1 decomp `task.c:177 GetTaskCount`. */
  GetTaskCount(): number {
    let count = 0;
    for (let i = 0; i < NUM_TASKS; i++) if (this.gTasks[i].isActive === true) count++;
    return count;
  }

  /** 1:1 decomp `task.c:189 SetWordTaskArg` — packs u32 into 2 s16 halfwords. */
  SetWordTaskArg(taskId: number, dataElem: number, value: number): void {
    if (dataElem < NUM_TASK_DATA - 1) {
      this.gTasks[taskId].data[dataElem] = value;          // Int16Array truncates (= s16)
      this.gTasks[taskId].data[dataElem + 1] = value >>> 16;
    }
  }

  /** 1:1 decomp `task.c:198 GetWordTaskArg` — recomposes the u32. */
  GetWordTaskArg(taskId: number, dataElem: number): number {
    if (dataElem < NUM_TASK_DATA - 1)
      return ((this.gTasks[taskId].data[dataElem] & 0xFFFF) | (this.gTasks[taskId].data[dataElem + 1] << 16)) >>> 0;
    return 0;
  }

  /** 1:1 decomp src/task.c:139 `SetTaskFuncWithFollowupFunc`.
   *  Decomp: packs the 32-bit pointer into data[NUM_TASK_DATA-2..-1] (s16 halfwords).
   *  TS: stores into `task.followupFunc` (dedicated field, 1:1 semantics).
   *  Read later by `SwitchTaskToFollowupFunc`. */
  SetTaskFuncWithFollowupFunc(
    taskId: number,
    func: (task: DecompTask) => void,
    followupFunc: (task: DecompTask) => void,
  ): void {
    const task = this.gTasks[taskId];
    if (!task) return;
    task.followupFunc = followupFunc;
    task.func = func;
  }

  /** 1:1 decomp src/task.c:148 `SwitchTaskToFollowupFunc`.
   *  Restores `task.func` from the followup stored by `SetTaskFuncWithFollowupFunc`.
   *  The decomp does NOT clear data[14]/data[15] after the swap (= allows
   *  re-switch). We preserve the semantics: `followupFunc` stays set. */
  SwitchTaskToFollowupFunc(taskId: number): void {
    const task = this.gTasks[taskId];
    if (!task) return;
    if (task.followupFunc) task.func = task.followupFunc;
  }

  /** Engine guard B.2 — DEDUPLICATED log policy for task/callback throws.
   *  Neither kills nor disables the task (execution behaviour 1:1 STRICTLY unchanged):
   *  only the LOG POLICY changes. 1st occurrence of a message → full console.error
   *  (Error object = full stack) + mention `[see __taskErrors]`. Following occurrences →
   *  silent counter + short re-log `(xN since frame F)` at most 1×/300 frames per key.
   *  Dedup key = message (the stacks of the repeats are identical → no need to
   *  re-log them). All UNIQUE errors are kept in globalThis.__taskErrors
   *  (ring 50: {frame, fn, message, stack} — full stack for the post-mortem diagnosis). */
  private _logTaskError(tag: string, err: unknown, fnName?: string): void {
    const frame = this.gMain?.vblankCounter1 ?? -1;
    const message = err instanceof Error ? err.message : String(err);
    const stack = err instanceof Error ? (err.stack ?? '') : '';
    const fn = fnName && fnName.length ? fnName : '?';
    const g = globalThis as any;
    const seen: Map<string, { count: number; firstFrame: number; lastLoggedFrame: number }> =
      g.__taskErrorSeen ?? (g.__taskErrorSeen = new Map());
    const prev = seen.get(message);
    if (!prev) {
      seen.set(message, { count: 1, firstFrame: frame, lastLoggedFrame: frame });
      const ring: Array<{ frame: number; fn: string; message: string; stack: string }> =
        g.__taskErrors ?? (g.__taskErrors = []);
      ring.push({ frame, fn, message, stack });
      if (ring.length > 50) ring.shift();
      console.error(`${tag} (frame ${frame}, fn=${fn}) — [see __taskErrors]:`, err);
    } else {
      prev.count++;
      if (frame - prev.lastLoggedFrame >= 300) {
        prev.lastLoggedFrame = frame;
        console.error(`${tag} (x${prev.count} since frame ${prev.firstFrame})`);
      }
    }
  }

  /** 1:1 decomp `task.c:110 RunTasks` — runs the tasks in PRIORITY ORDER.
   *  FindFirstActiveTask (list head) then follows the `.next` chain until
   *  TAIL_SENTINEL. A task that creates/destroys itself during the iteration is handled 1:1
   *  (we re-read `gTasks[taskId].next` AFTER the func call — DestroyTask does not touch
   *  the `.next` of the current slot, so the iteration continues to its former successor).
   *
   *  Idempotence guard (skips the 2nd call per frame): the auto-decomp MainCB2_* call
   *  `RunTasks()` in their body (option_menu.c:138) AND the runtime calls it again as a backup
   *  for the manual TS MainCB2_* — without the flag, tasks run 2× (double DPAD). Reset
   *  at the end of runOneFrame. Anti-loop guard (corrupted list) = NUM_TASKS*4. */
  runTasks(): void {
    if (this._runTasksCalledThisFrame) return;
    this._runTasksCalledThisFrame = true;
    let taskId = this.FindFirstActiveTask();
    if (taskId !== NUM_TASKS) {
      let guard = 0;
      do {
        const t = this.gTasks[taskId];
        try { t.func?.(t); } catch (e) { this._logTaskError('[runTasks] task threw', e, t.func?.name); }
        taskId = this.gTasks[taskId].next;
      } while (taskId !== TAIL_SENTINEL && ++guard < NUM_TASKS * 4);
    }
  }

  /** Full tick: UpdatePaletteFade + runTasks + increment frameCounter.
   *  To call after bridge.tick() each update(). */
  tick(): void {
    this.UpdatePaletteFade();
    this.runTasks();
    this.gIntroFrameCounter++;
  }

  // ============================================================================
  // Reset helpers (to skip / re-enter a scene)
  // ============================================================================

  reset(): void {
    this.gIntroFrameCounter = 0;
    this.gMain = new MainStruct();
    // Exposed for the low-level gates that do not have the runtime (e.g. flash-mask.ts
    // : the cave gloom must only apply in the overworld). Re-exposed here
    // because gMain is recreated at each reset().
    (globalThis as Record<string, unknown>).gMain = this.gMain;
    this.gPaletteFade = new PaletteFade();
    this.ResetTasks();  // 1:1 task.c:9 — resets the 16 slots (≠ Map.clear).
    this.gSprites.fill(undefined);
    this.nextOamSlot = 0;
    this.nextSpriteId = 0;
    // Reset the OAM matrix allocation (single state = bitmap, formerly `_matrixUsed.clear()`, E2.3c).
    (globalThis as Record<string, unknown>).gOamMatrixAllocBitmap = 0;
  }

  /** IntroResetGpuRegs: resets DISPCNT and BG/blend regs (mimics decomp intro.c). */
  IntroResetGpuRegs(): void {
    this.SetGpuReg(REG_OFFSET_DISPCNT, 0);
    for (let i = 0; i < 4; i++) {
      this.SetGpuReg(REG_OFFSET_BG0CNT + i * 2, 0);
      this.gba.bg(i as 0 | 1 | 2 | 3).config.hofs = 0;
      this.gba.bg(i as 0 | 1 | 2 | 3).config.vofs = 0;
    }
    this.SetGpuReg(REG_OFFSET_BLDCNT, 0);
    this.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
    this.SetGpuReg(REG_OFFSET_BLDY, 0);
  }

  // ============================================================================
  // SPRITE-SYSTEM helpers: uses the data extracted from the decomp
  // (sprite-system.ts) to automate palette slots, sprite sheets, templates,
  // anims. No more hardcoded tileId/paletteBank on the scene side.
  // ============================================================================

  // LoadSpritePalettesFromTable + LoadCompressedSpriteSheetsFromTable REMOVED (2026-06-30,
  // decomp-data dissolution): their only caller (starter_choose) now loads its sheets/
  // palettes DIRECTLY via the 1:1 sprite.ts LoadSpriteSheet/LoadSpritePalette fns (objects, no more
  // registry lookup). → sprite-system.ts loses SPRITE_PALETTES + SPRITE_SHEETS.

  // CreateSpriteFromTemplate + parseAffineMode/parseObjMode REMOVED (2026-06-30, decomp-data
  // dissolution): the by-name path (template/oam/anims resolution via the sprite-system.ts registry
  // SPRITE_TEMPLATES/OAM_DATAS/SPRITE_ANIM_TABLES/SPRITE_ANIMS) has no caller left — all the
  // templates are direct OBJECTS created via game/sprite.ts `CreateSprite`/`_CreateSpriteAtTemplate`
  // (intro/title/starter/credits/combat). → sprite-system.ts is fully dissolved.

  /** Manually changes a sprite's active anim (1:1 decomp StartSpriteAnim). */
  StartSpriteAnim(spriteId: number, animIdx: number): void {
    // ─── 1:1 inline system (sprite with an `.anims` table: ball, battle anim sprites) ──
    // 1:1 decomp sprite.c `StartSpriteAnim` = set animNum + reset the flags; at the
    // next tick, _AnimateSprite_1to1 (tickSpriteAnims) sees animBeginning=true →
    // BeginAnim applies frame 0 of the new anim (sprite-animation.ts).
    // BEFORE this wiring, StartSpriteAnim was a NO-OP for these sprites (early-return
    // below because they were absent from spriteAnimStates) → the opening of the Poké Ball
    // (SpriteCB_Ball_Arc → StartSpriteAnim(sprite, 1)) NEVER started: the ball
    // stayed on the closed frame (anim 0) for the whole capture (bug #1).
    const inlineSprite = this.gSprites[spriteId];
    if (inlineSprite && inlineSprite.anims) {
      // Delegates to the 1:1 STRICT `StartSpriteAnim` function (sprite-animation.ts:363 =
      // sprite.c:1346: animNum + animBeginning=true + animEnded=false, WITHOUT reset of
      // animCmdIndex/animDelayCounter — BeginAnim takes care of it). ONLY source, no copy.
      _StartSpriteAnimInline(inlineSprite as never, animIdx);
      return;
    }
    // sprite without `.anims` → no-op (the legacy spriteAnimStates state machine is REMOVED;
    // convergence 2026-06-22, all the families set `sprite.anims` via setSpriteAnims).
  }

  /** 1:1 decomp `src/sprite.c AnimateSprite(&gSprites[id])` — advances the sprite's anim frame by ONE step
   *  (BeginAnim/ContinueAnim + RequestSpriteFrameImageCopy). Per-id API that delegates to the 1:1
   *  STRICT `AnimateSprite` function (sprite-animation.ts); the DecompSprite→AnimDispatchSprite bridge (anims
   *  `unknown[][]`) is encapsulated here, like `StartSpriteAnim`/`tickSpriteAnims`. For the manual
   *  drivers (e.g. `AlignFishingAnimationFrames` which animates the player sprite during fishing). */
  AnimateSprite(spriteId: number): void {
    const sprite = this.gSprites[spriteId];
    if (sprite && sprite.anims)
      _AnimateSprite_1to1(this, sprite as never);
  }

  /** 1:1 decomp `src/sprite.c:1359 SeekSpriteAnim(sprite, animCmdIndex)` — advances the anim to the
   *  given cmd index + applies the corresponding frame immediately (= the sprite advances to a
   *  precise point of its sequence, e.g. FldEff_SandPile starts on the "sand fallen" frame).
   *  Symmetric to StartSpriteAnim: delegates to the 1:1 STRICT function (sprite-animation.ts)
   *  for the sprites with an `.anims` table (field effects, ball, battle anims). */
  SeekSpriteAnim(spriteId: number, animCmdIndex: number): void {
    const inlineSprite = this.gSprites[spriteId];
    if (inlineSprite && inlineSprite.anims) {
      _SeekSpriteAnimInline(this, inlineSprite as never, animCmdIndex);
    }
  }

  /** Public wrappers for AnimateSprites/BuildOamBuffer global helpers
   *  (= called by the non-MainCB2 CB2s, e.g. CB2_MainMenu, which must
   *  tick the sprites themselves 1:1 decomp). */
  tickSpriteAnimsPublic(): void { this.tickSpriteAnims(); }
  tickAllAffineAnimsPublic(): void { tickAllAffineAnims(this); }
  runSpriteCallbacksPublic(): void { this.runSpriteCallbacks(); }
  syncSpritesToOamPublic(): void { this.syncSpritesToOam(); }

  /** 1:1 decomp `AnimateSprites()` (sprite.c) — sprite callbacks THEN advance the
   *  anims + affine matrices. Idempotent per frame (guard _animateSpritesCalledThisFrame,
   *  same pattern as runTasks). Called by the CB2s that own their rendering
   *  sequence (= MainCB2_Overworld in its AnimateSprites slot of `OverworldBasic`);
   *  tickFixed calls it again as a no-op fallback. */
  animateSprites(): void {
    if (this._animateSpritesCalledThisFrame) return;
    this._animateSpritesCalledThisFrame = true;
    this.runSpriteCallbacks();
    this.tickSpriteAnims();
    tickAllAffineAnims(this);
  }

  /** 1:1 decomp `BuildOamBuffer()` (sprite.c:1671) — sprite state → OAM. Idempotent
   *  per frame (guard _buildOamCalledThisFrame). Called by MainCB2_Overworld in
   *  its BuildOamBuffer slot; tickFixed calls it again as a no-op fallback. */
  buildOamBuffer(): void {
    if (this._buildOamCalledThisFrame) return;
    this._buildOamCalledThisFrame = true;
    this.syncSpritesToOam();
  }

  /** Delegates to the sprite.c 1:1 function relocated to game/sprite.ts (workstream A2).
   *  Method kept (called by runOneFrame + tickSpriteAnimsPublic). */
  private tickSpriteAnims(): void {
    _tickSpriteAnims_1to1(this);
  }

  // ============================================================================
  // FIXED 60Hz TIMER: throttles the update to exactly 16.67ms (= GBA framerate)
  // ============================================================================

  /** Fixed-step 60Hz tick. Phaser update can run at >60Hz depending on the screen refresh rate;
   *  we accumulate deltaMs and only process frames of 16.67ms.
   *
   *  Execution order each frame (1:1 decomp `AgbMain` main loop):
   *    1. gMain.callback2(rt)         — state machine of the current scene (CB2_*)
   *    2. UpdatePaletteFade           — fade in progress
   *    3. tickSpriteAnims             — tileNum cycle + set animEnded
   *    4. tickAllAffineAnims          — ContinueAffineAnim for each sprite
   *    5. runSpriteCallbacks          — each sprite.callback (SpriteCB_X)
   *    6. runTasks                    — the scene-level Task_X
   *    7. syncSpritesToOam            — propagates sprite.x+x2 → oam.x etc.
   *    8. gMain.vblankCallback?.()    — stub VBlank effects (scanline, etc.)
   *    9. gIntroFrameCounter++
   */
  /** Devtools — paused = stop tickFixed entirely. stepBudget = number of frames to
   *  run in pause mode (consumed 1 per frame). speedMultiplier = 1.0
   *  by default, higher for fast-forward, lower for slow-mo. */
  public paused = false;
  public stepBudget = 0;
  public speedMultiplier = 1.0;

  tickFixed(deltaMs: number): number {
    let framesProcessed = 0;
    // Devtools step mode: runs stepBudget frames immediately (= burst).
    if (this.paused) {
      let safety = 1000;
      while (this.stepBudget > 0 && safety-- > 0) {
        this.runOneFrame();
        framesProcessed++;
        this.stepBudget--;
      }
      return framesProcessed;
    }
    this.accumulatorMs += deltaMs * this.speedMultiplier;
    let safety = 5;
    while (this.accumulatorMs >= this.FRAME_TIME_MS && safety-- > 0) {
      this.accumulatorMs -= this.FRAME_TIME_MS;
      this.runOneFrame();
      framesProcessed++;
    }
    if (this.accumulatorMs > 10 * this.FRAME_TIME_MS) this.accumulatorMs = 0;
    return framesProcessed;
  }

  /** A single frame of the decomp main loop, extracted so it can be called
   *  manually by devtools (step). */
  private runOneFrame(): void {
    // 0. Input: computes the rising edge (newKeys) + auto-repeat
    // 1:1 decomp src/main.c:ReadKeys (lines 243-268). newAndRepeatedKeys =
    // newKeys + repeat fire after gKeyRepeatStartDelay, then every
    // gKeyRepeatContinueDelay while the same key is held.
    const heldKeys = this.gMain.heldKeys;
    const prevHeld = this.prevHeldKeys;
    const newKeys = heldKeys & ~prevHeld;
    this.gMain.newKeys = newKeys;
    this.gMain.newAndRepeatedKeys = newKeys;
    if (heldKeys !== 0 && heldKeys === prevHeld) {
      // Same key(s) held this frame as last → countdown for repeat fire.
      // Read via `gKeyRepeat.continueDelay` (mutable runtime, init via
      // InitKeys, changed by scenes — naming_screen=16, union_chat=20).
      this.gMain.keyRepeatCounter--;
      if (this.gMain.keyRepeatCounter <= 0) {
        this.gMain.newAndRepeatedKeys = heldKeys;
        this.gMain.keyRepeatCounter = gKeyRepeat.continueDelay;
      }
    } else {
      // No input or input changed → reset counter to start delay (mutable).
      this.gMain.keyRepeatCounter = gKeyRepeat.startDelay;
    }
    // 1:1 decomp src/main.c:273-281 ReadKeys L=A button remap.
    // If optionsButtonMode == OPTIONS_BUTTON_MODE_L_EQUALS_A, pressing L
    // also triggers A. Decomp BUG note: `newAndRepeatedKeys` is NOT
    // remapped (see the main.c comment), only newKeys + heldKeys.
    // 1:1 decomp `gSaveBlock2Ptr->optionsButtonMode`. Foundation
    // `save-block-state` allows the direct import (= eliminates the globalThis pattern).
    if (gSaveBlock2Ptr.optionsButtonMode === 2 /* OPTIONS_BUTTON_MODE_L_EQUALS_A */) {
      const L_BUTTON = 0x200;
      const A_BUTTON = 0x001;
      if (this.gMain.newKeys & L_BUTTON) this.gMain.newKeys |= A_BUTTON;
      if (this.gMain.heldKeys & L_BUTTON) this.gMain.heldKeys |= A_BUTTON;
    }
    this.prevHeldKeys = heldKeys;
    // 1. Main callback1: pre-callback2 logic (= overworld object events tick,
    //    map scroll, etc.). 1:1 decomp src/main.c:181-188 CallCallbacks:
    //    `if (gMain.callback1) gMain.callback1(); if (gMain.callback2) gMain.callback2();`
    //    Set by SetMainCallback1 (CB1_Overworld for Phase 4). NULL for the
    //    pre-overworld scenes (intro/title/main_menu/birch/naming) → no-op.
    if (this.gMain.callback1) this.gMain.callback1(this);
    // 2. Main callback2: dispatches the current scene (= what the decomp calls
    //    via `gMain.callback2()`. Most CB2s in turn call
    //    RunTasks/AnimateSprites/BuildOamBuffer/UpdatePaletteFade in THIS
    //    ORDER — see MainCB2_Intro src/intro.c:1042-1052).
    if (this.gMain.callback2) this.gMain.callback2(this);
    // 1:1 decomp `PlayTimeCounter_Update()` (main.c:181, AgbMain VBlank loop).
    // Audit session 126 (post-test user): before this call, playTimeVBlanks stayed
    // at 0 → TIME "0:00" forever. Now it ticks each logical frame
    // → playTimeSeconds increments every 60 frames (= 1 sec @ 60Hz).
    // The RUNNING state is set by PlayTimeCounter_Start() at the overworld boot.
    // Lookup via globalThis to avoid an import cycle decomp-runtime ↔ save-system.
    const playTimeUpdate = (globalThis as Record<string, unknown>).PlayTimeCounter_Update as
      (() => void) | undefined;
    playTimeUpdate?.();
    // 1:1 decomp `MapMusicMain()` (main.c:159, right AFTER PlayTimeCounter_Update
    // in the AgbMain loop): ticks the map-music state machine (sound.c:64) —
    // EVERY frame, whatever the scene (the evolution scene relies on it
    // for its deferred PlayNewMapMusic). Lookup globalThis (home file src/sound.ts),
    // anti-cycle decomp-runtime ↔ src.
    const mapMusicMain = (globalThis as Record<string, unknown>).MapMusicMain as
      (() => void) | undefined;
    mapMusicMain?.();
    // 1:1 decomp: only the `MainCB2*` callbacks (= scene main loops)
    // call RunTasks + AnimateSprites + BuildOamBuffer (see intro.c:1042).
    // The transition CB2s (CB2_GoTo*) and init CB2s (CB2_Init*) only run
    // their own logic (UpdatePaletteFade + state machine). Without this
    // distinction, the Tasks of the outgoing scene keep running
    // during the transitions → BeginNormalPaletteFade re-triggered in a loop,
    // tasks created by CB2_Init* that start before SetMainCallback2(MainCB2),
    // etc.
    // Our architecture: `gMain.callback2.name` indicates whether runTasks() must
    // run (= MainCB2* only). UpdatePaletteFade is still always called
    // (= see the bottom of the frame).
    const cbName = this.gMain.callback2?.name ?? '';
    const isMainCB2 = cbName.startsWith('MainCB2');
    if (isMainCB2) {
      // ─── 1:1 decomp MainCB2_Intro order ───────────────────────────────────
      // 2. RunTasks() — Tasks BEFORE any sprite tick. Critical: the creation
      //    of a sprite + StartSpriteAffineAnim MUST precede the AnimateSprite
      //    of the same frame, otherwise the OAM matrix keeps its stale value
      //    (= 1-frame flicker of the Game Freak logo with random scale/rot).
      this.runTasks();
      // 3. AnimateSprites() — sprite callbacks + advance anims + affine. Idempotent
      //    (no-op if a CB2 owner such as MainCB2_Overworld already called it this frame).
      this.animateSprites();
    }
    // RunTextPrinters render text into window pixel buffers,
    // then flushDirtyWindows copies modified buffers to VRAM.
    const globalRunTextPrinters = (globalThis as any).RunTextPrinters;
    if (typeof globalRunTextPrinters === 'function') globalRunTextPrinters();
    const globalFlushDirty = (globalThis as any).flushDirtyWindows;
    if (typeof globalFlushDirty === 'function') globalFlushDirty();
    // 4. BuildOamBuffer() — copies gOamMatrices + sprite state → OAM. Idempotent
    //    (no-op if a CB2 owner already called it this frame via buildOamBuffer()).
    this.buildOamBuffer();
    // 4b. Subsprite OAM sync — naming screen, summary screen, etc. install
    //     a globalThis._syncSubspriteOam hook that re-pins subsprite child
    //     OAMs + re-hides primary OAM after syncSpritesToOam clobbered them.
    //     Foundation pattern : any scene with multi-OAM-per-logical-sprite
    //     registers this hook (= 1:1 decomp `AddSubspritesToOamBuffer` path
    //     in src/sprite.c:1683 which runs as part of BuildOamBuffer).
    const globalSyncSubsprite = (globalThis as any)._syncSubspriteOam;
    if (typeof globalSyncSubsprite === 'function') globalSyncSubsprite();
    // 5. UpdatePaletteFade() — AFTER the sprite rendering (decomp order).
    // Session 89 bug fix: before, UpdatePaletteFade was called HERE unconditionally
    // AND via the CB2_MainMenu body → fade advanced 2× per frame → the flash lasted 8 frames
    // instead of 16 (= 1:1 decomp). User feedback "flash too short".
    //
    // 1:1 decomp: UpdatePaletteFade is called ONCE per frame, by the
    // active CB2. CB2_MainMenu/MainCB2_Intro/etc. call it in their body.
    // Here we call it ONLY if the active CB2 has not already done so — detection
    // via a flag tracked in UpdatePaletteFade itself (= idempotent per frame).
    if (!this._paletteFadeCalledThisFrame) {
      this.UpdatePaletteFade();
    }
    this._paletteFadeCalledThisFrame = false;  // reset for next frame
    this._runTasksCalledThisFrame = false;     // reset for next frame
    this._animateSpritesCalledThisFrame = false; // reset for next frame
    this._buildOamCalledThisFrame = false;       // reset for next frame
    // VBlank callbacks (= VBlankCB_Intro etc) : ScanlineEffect tick + TransferPlttBuffer.
    // 1:1 decomp: each scene's VBlankCB calls TransferPlttBuffer. IF vblankCallback
    // is NULL (= scene init via `SetVBlankCallback(NULL)`), NO transfer
    // runs → the PLTT register stays frozen. This is the mechanism that prevents the flash
    // during the init CB2s (= states 0-10 LoadPalette modifies gPlttBufferFaded but
    // PLTT stays BLACK since the DmaClear16(PLTT) at state 1, until
    // SetVBlankCallback(VBlankCB) is called at state 11).
    if (this.gMain.vblankCallback) {
      this.gMain.vblankCallback();
      // Simulate VBlankCB → TransferPlttBuffer (= each scene does it, we factor it here).
      if (!this.gPaletteFade.bufferTransferDisabled) {
        this.gPlttBufferFaded.flushTo();
      }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const scanlineTick = (globalThis as any).__scanlineEffectTick;
    if (typeof scanlineTick === 'function') scanlineTick();
    this.gIntroFrameCounter++;
    this.gMain.vblankCounter1++; // 1:1 decomp VBlank free-running counter (never reset).
    // 1:1 decomp main.c:358-359 (VBlankIntr): the RNG ADVANCES at each VBlank except in
    // link/frontier/recorded battle — this is the frame-timing entropy of the WHOLE solo game
    // (encounters, AI, captures depend on the MOMENT of the press). It was missing → RNG frozen between
    // two logical draws (engine audit 2026-07-16, runtime-core.md + misc-engine.md).
    // BATTLE_TYPE_LINK|FRONTIER|RECORDED = 0x2|0x80000|0x1000000 (battle.h).
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const btf = ((globalThis as any).gBattleTypeFlags ?? 0) as number;
    if (!this.gMain.inBattle || !(btf & 0x1080002)) {
      Random();
    }
    // Devtools: auto-pause condition poll (= dev.pauseAt). Cheap no-op if not armed.
    // Set on globalThis by engine-devtools.ts so it works everywhere.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const enginePauseCb = (globalThis as any).__enginePauseCondition;
    if (typeof enginePauseCb === 'function') enginePauseCb();
    // Devtools: warp coord-offset tracer (= scope.coordTrace). Samples
    // gSpriteCoordOffset + the player's screen position each logical frame to
    // catch the transient "spawns too high on warp". Cheap no-op if not armed.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const warpRec = (globalThis as any).__warpFrameRecorder;
    if (typeof warpRec === 'function') warpRec();
  }

  /** Runs all the sprite callbacks (1:1 decomp main loop sprite update). */
  /** Delegates to the sprite.c 1:1 function relocated to game/sprite.ts (workstream A1).
   *  Method kept (called by runOneFrame + runSpriteCallbacksPublic). */
  private runSpriteCallbacks(): void {
    _runSpriteCallbacks_1to1(this);
  }

  /** Delegates to the sprite.c 1:1 function relocated to game/sprite.ts (workstream A1).
   *  Method kept (called by runOneFrame + syncSpritesToOamPublic). */
  private syncSpritesToOam(): void {
    _syncSpritesToOam_1to1(this);
  }

  /** Additional reset for new maps (sprite-system).
   *  1:1 STRICT: delegates to sprite.ts FreeSpriteTileRanges + FreeAllSprite
   *  Palettes (= reset of the primary arrays). nextSpriteSheetByteOffset kept for
   *  the legacy sites (A2 migration to come). */
  resetSpriteSystem(): void {
    // DIRECT sprite.ts imports (formerly `__sprite`): reset of the primary arrays 1:1 decomp.
    _sSpriteTileRangeTags_1to1.fill(0xFFFF);
    _sSpriteTileRanges_1to1.fill(0);
    _sSpritePaletteTags_1to1.fill(0xFFFF);
    _sSpriteTileAllocBitmap_1to1.fill(0);
    this.freedSpriteTileRanges.length = 0;
    this.accumulatorMs = 0;
  }
}
