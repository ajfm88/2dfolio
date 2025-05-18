/**
 * option_menu.ts  (= 1:1 decomp src/option_menu.c)
 * --------------------
 * Complete 1:1 port of `src/option_menu.c`: render helpers (Draw, Process,
 * Highlight) AND the state machine CB2_InitOptionMenu + Task_Option + MainCB2 +
 * VBlankCB (merged here, former `option_menu-callbacks-auto.ts` removed). The whole
 * render architecture goes through our GBA-style engine (LoadBgTiles /
 * FillBgTilemapBufferRect / AddTextPrinterParameterized3 / SetGpuReg). ZERO
 * Phaser-canvas hack here (vs legacy `OptionMenuScene.ts`, which composed a PNG).
 *
 * Architecture:
 *   - WIN_HEADER : BG1, 26×2 tiles, baseBlock=2, palette=1 (= "OPTION" header)
 *   - WIN_OPTIONS : BG0, 26×14 tiles, baseBlock=0x36, palette=1 (= 7 lines)
 *   - Frame tiles : 9 tiles loaded at VRAM offset 0x1A2 on BG1 charBase=1
 *     (= LoadBgTiles(1, gFrameXTiles, 0x120, 0x1A2)).
 *   - Highlight : SetGpuReg WIN0H/V → BG0 darken via BLDY=4 in the window.
 *
 * Dependencies:
 *   - `gTextWindowFrameN_Gfx/Pal` cached (= preloadOptionMenuAssets).
 *   - `gSaveBlock2Ptr` augmented with optionsTextSpeed/Sound/etc.
 *   - Helpers exposed on globalThis for the auto file (= ts-nocheck eval scope).
 */
import { getRuntime as _getRt, getAsset, assetCache } from '../harness/runtime/decomp-globals';
import {
  LoadBgTiles, LoadPalette, FillBgTilemapBufferRect, CopyWindowToVram, PutWindowTilemap,
  AddTextPrinterParameterized3, FillWindowPixelBuffer,
} from '../harness/runtime/decomp-globals';
import { FillWindowPixelRect } from './window';
import { GetStringRightAlignXOffset } from './text';
import { WINDOW_FRAMES_COUNT, GetWindowFrameTilesPal, preloadTextWindowFrames } from './text_window';
import { BG_PLTT_ID, REG_OFFSET_WIN0H, REG_OFFSET_WIN0V, BLDCNT_TGT1_BG0 } from '../harness/runtime/decomp-runtime';
import type { DecompRuntime, DecompTask } from '../harness/runtime/decomp-runtime';
import { PLTT_SIZE_4BPP, WIN_RANGE } from '../harness/runtime/decomp-helpers';
import { JOY_NEW } from '../harness/runtime/decomp-globals';
import { SetPokemonCryStereo } from './sound';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import { loadGbaPal } from '../harness/gba/png-loader';
// State machine 1:1 decomp option_menu.c (CB2_InitOptionMenu + Task_*) — engine helpers
// merged from the former callbacks-auto (removed in this commit, see bottom of the file).
import {
  gMain, ResetBgsAndClearDma3BusyFlags, InitBgsFromTemplates, InitWindows,
  DeactivateAllTextPrinters, ChangeBgX, ChangeBgY, ShowBg, ResetPaletteFade,
  ScanlineEffect_Stop, ResetTasks, FreeAllWindowBuffers, DmaClear16,
  VRAM, VRAM_SIZE, OAM, OAM_SIZE, WINOUT_WIN01_BG0, WINOUT_WIN01_CLR,
} from '../harness/runtime/decomp-globals';
import { ResetSpriteData } from './sprite';

// ─── State globals ───────────────────────────────────────────────────────────

/** 1:1 decomp `EWRAM_DATA bool8 sArrowPressed`. Set by *_ProcessInput,
 *  consumed by Task_OptionMenuProcessInput for CopyWindowToVram. */
let sArrowPressed = false;
export function getSArrowPressed(): boolean { return sArrowPressed; }
export function setSArrowPressed(v: boolean): void { sArrowPressed = v; }

// ─── Const layout (1:1 decomp option_menu.c:90-111 + helpers) ───────────────

// 1:1 strict A8 audit: import GBA keys from decomp-data.
import {
  A_BUTTON, B_BUTTON, DPAD_LEFT, DPAD_RIGHT, DPAD_UP, DPAD_DOWN,
  REG_OFFSET_DISPCNT, REG_OFFSET_WININ, REG_OFFSET_WINOUT,
  REG_OFFSET_BLDCNT, REG_OFFSET_BLDALPHA, REG_OFFSET_BLDY,
  DISPCNT_WIN0_ON, DISPCNT_OBJ_ON, DISPCNT_OBJ_1D_MAP,
} from '../include/gba/io_reg';
const WIN_HEADER = 0;
const WIN_OPTIONS = 1;

// WINDOW_FRAMES_COUNT imported from gba-text-window (= shared foundation).

// 1:1 decomp option_menu.c YPOS macros = MENUITEM * 16
const Y_TEXTSPEED = 0;
const Y_BATTLESCENE = 1 * 16;
const Y_BATTLESTYLE = 2 * 16;
const Y_SOUND = 3 * 16;
const Y_BUTTONMODE = 4 * 16;
const Y_FRAMETYPE = 5 * 16;

// 1:1 decomp option_menu.c:374-378 HighlightOptionMenuItem
const HIGHLIGHT_X_LEFT = 16;
const HIGHLIGHT_X_RIGHT = 240 - 16;
const HIGHLIGHT_Y_OFFSET = 40;
const HIGHLIGHT_ROW_HEIGHT = 16;

// 1:1 decomp option_menu.c:380-396 DrawOptionMenuChoice color codes — imported
// from decomp-data (= 1:1 decomp constants/characters.h:234+).
import {
  TEXT_COLOR_WHITE,
  TEXT_COLOR_DARK_GRAY,
  TEXT_COLOR_LIGHT_GRAY,
  TEXT_COLOR_RED,
  TEXT_COLOR_LIGHT_RED,
} from '../include/constants/characters';

/** 1:1 decomp option_menu.c FONT_NORMAL default :
 *  [bgColor, fgColor, shadowColor] = [WHITE, DARK_GRAY, LIGHT_GRAY] = [1, 2, 3]
 *  (cf. text.c:131 sFontInfos[FONT_NORMAL]).
 *
 *  ⚠️ IMPORTANT : bgColor=WHITE (1), not TRANSPARENT (0). Otherwise the pixels idx 3
 *  of the glyphs (= "BOX_FILL" around the glyph) show as TRANSPARENT →
 *  fall-through to the backdrop (= lavender) → "lavender boxes visible around
 *  each glyph". With bg=WHITE, idx 3 = WHITE = matches FillWindowPixelBuffer(1)
 *  → invisible (= no boxes). Cf. decomp uses `AddTextPrinterParameterized`
 *  (without 3) in option_menu, which takes bgColor=1 from the FONT_NORMAL default. */
const TEXT_COLOR_NORMAL: readonly number[] = [TEXT_COLOR_WHITE, TEXT_COLOR_DARK_GRAY, TEXT_COLOR_LIGHT_GRAY];
/** Highlight (red) variant — used when style=1 in DrawOptionMenuChoice. */
const TEXT_COLOR_HIGHLIGHT: readonly number[] = [TEXT_COLOR_WHITE, TEXT_COLOR_RED, TEXT_COLOR_LIGHT_RED];

// 1:1 decomp option_menu.c:79-88 sOptionMenuItemsNames
const ITEM_LABEL_KEYS = [
  'gText_TextSpeed',         // 0 MENUITEM_TEXTSPEED
  'gText_BattleScene',       // 1 MENUITEM_BATTLESCENE
  'gText_BattleStyle',       // 2 MENUITEM_BATTLESTYLE
  'gText_Sound',             // 3 MENUITEM_SOUND
  'gText_ButtonMode',        // 4 MENUITEM_BUTTONMODE
  'gText_Frame',             // 5 MENUITEM_FRAMETYPE
  'gText_OptionMenuCancel',  // 6 MENUITEM_CANCEL
];

/** sOptionMenuItemsNames Proxy: array of strings resolved from globalThis
 *  at the moment the decomp accesses it (= after initStringsFromDecomp).
 *  Matches the decomp `static const u8 *const sOptionMenuItemsNames[]` which
 *  holds pointers to the actual strings. */
const sOptionMenuItemsNames = new Proxy([] as unknown as string[], {
  get(_t, prop) {
    if (typeof prop !== 'string') return undefined;
    if (prop === 'length') return ITEM_LABEL_KEYS.length;
    const idx = Number(prop);
    if (!Number.isInteger(idx) || idx < 0 || idx >= ITEM_LABEL_KEYS.length) return undefined;
    return String((globalThis as Record<string, unknown>)[ITEM_LABEL_KEYS[idx]] ?? ITEM_LABEL_KEYS[idx]);
  },
});

// ─── Asset preload ───────────────────────────────────────────────────────────

/** Preloads the assets specific to the option menu (= just the text palette,
 *  apart from the shared frame tiles). The 20 frames are loaded via
 *  preloadTextWindowFrames() (= shared gba-text-window foundation). */
export async function preloadOptionMenuAssets(): Promise<void> {
  const tasks: Promise<void>[] = [];
  // sOptionMenuText_Pal (= 16 colors RGB15) — specific to the option menu.
  if (!assetCache.has('sOptionMenuText_Pal')) {
    tasks.push(
      loadGbaPal('/decomp/em/ui/interface/option_menu_text.pal').then(p => {
        assetCache.set('sOptionMenuText_Pal', p);
      }).catch(e => console.warn('[option-menu] sOptionMenuText_Pal load failed:', e))
    );
  }
  // Shared frame tiles (= main menu, dialogues, etc. use them too).
  tasks.push(preloadTextWindowFrames());
  // gText_* strings (= if not already loaded by another boot path such as
  // GameScene/BirchRuntime). Test modes like `?nointro=1` do not load them.
  if (typeof (globalThis as { gText_Option?: string }).gText_Option === 'undefined') {
    const { initStringsFromDecomp } = await import('../harness/runtime/decomp-strings');
    tasks.push(initStringsFromDecomp());
  }
  await Promise.all(tasks);
  // Install the Task_X signature hooks after exposeGbaGlobals() has set
  // globalThis.CreateTask (= otherwise our wrapper gets overwritten).
  installAutoTaskHooks();
  // Flatten barrel auto-files onto globalThis (= 1:1 decomp C scope visibility
  // for the CB2_ReturnToFieldWithOpenMenu chain). Lazy here so as not to pollute
  // globalThis before the menu opens — otherwise the barrel's SpriteCB_* override
  // the manual versions that GameScene registered.
  flattenBarrelOnGlobalThis();
}

// ─── Render helpers ──────────────────────────────────────────────────────────

/** 1:1 decomp option_menu.c:621-626 DrawHeaderText. */
export function DrawHeaderText(): void {
  // FillWindowPixelBuffer(WIN_HEADER, PIXEL_FILL(1)) — fill window BG color 1
  FillWindowPixelBuffer(WIN_HEADER, 0x11); // PIXEL_FILL(1) = (1<<4)|1 = 0x11 (4bpp packed)
  const text = String((globalThis as any).gText_Option ?? "OPTION");
  AddTextPrinterParameterized3(WIN_HEADER, 1 /* FONT_NORMAL = 1 */, 8, 1, TEXT_COLOR_NORMAL, 255, text);
  PutWindowTilemap(WIN_HEADER);
  CopyWindowToVram(WIN_HEADER, 3);
}

/** 1:1 decomp option_menu.c:628-636 DrawOptionMenuTexts.
 *  Renders the 7 labels in the left column (= ITEM_LABEL_X=8). */
export function DrawOptionMenuTexts(): void {
  // FillWindowPixelBuffer(WIN_OPTIONS, PIXEL_FILL(1))
  FillWindowPixelBuffer(WIN_OPTIONS, 0x11);
  for (let i = 0; i < ITEM_LABEL_KEYS.length; i++) {
    const labelText = String((globalThis as any)[ITEM_LABEL_KEYS[i]] ?? ITEM_LABEL_KEYS[i]);
    AddTextPrinterParameterized3(WIN_OPTIONS, 1 /* FONT_NORMAL = 1 */, 8, i * 16 + 1, TEXT_COLOR_NORMAL, 255, labelText);
  }
  CopyWindowToVram(WIN_OPTIONS, 3);
}

/** 1:1 decomp option_menu.c:647-671 DrawBgWindowFrames.
 *  Sets 9 border tiles (TL/T/TR/L/R/BL/B/BR) on the BG1 tilemap for HEADER + OPTIONS. */
export function DrawBgWindowFrames(): void {
  // Tiles indices: 0x1A2-0x1AA (= 418-426). LoadBgTiles placed 9 tiles at
  // these indices in BG1 charBase=1. Now we fill the BG1 tilemap (= mapBase=30)
  // with these tile IDs.
  const TL = 0x1A2, T = 0x1A3, TR = 0x1A4;
  const L  = 0x1A5,           R  = 0x1A7;
  const BL = 0x1A8, B = 0x1A9, BR = 0x1AA;
  // Palette bank 7 (= where GetWindowFrameTilesPal()->pal was loaded).
  const PAL = 7;
  const BG1 = 1;

  // Frame HEADER: tiles (1,0)-(28,3), inner (2,1)-(27,2)
  // Frame OPTIONS: tiles (1,4)-(28,19), inner (2,5)-(27,18)
  const headers = [
    { tileL: 1, tileT: 0,  tileR: 28, tileB: 3  },
    { tileL: 1, tileT: 4,  tileR: 28, tileB: 19 },
  ];
  for (const f of headers) {
    const innerW = (f.tileR - f.tileL - 1);
    const innerH = (f.tileB - f.tileT - 1);
    // Top row
    FillBgTilemapBufferRect(BG1, TL, f.tileL,         f.tileT, 1, 1, PAL);
    FillBgTilemapBufferRect(BG1, T,  f.tileL + 1,     f.tileT, innerW, 1, PAL);
    FillBgTilemapBufferRect(BG1, TR, f.tileL + innerW + 1, f.tileT, 1, 1, PAL);
    // Middle rows (left + right edges)
    FillBgTilemapBufferRect(BG1, L,  f.tileL,                 f.tileT + 1, 1, innerH, PAL);
    FillBgTilemapBufferRect(BG1, R,  f.tileL + innerW + 1,    f.tileT + 1, 1, innerH, PAL);
    // Bottom row
    FillBgTilemapBufferRect(BG1, BL, f.tileL,                 f.tileB, 1, 1, PAL);
    FillBgTilemapBufferRect(BG1, B,  f.tileL + 1,             f.tileB, innerW, 1, PAL);
    FillBgTilemapBufferRect(BG1, BR, f.tileL + innerW + 1,    f.tileB, 1, 1, PAL);
  }
  // CopyBgTilemapBufferToVram for BG1 — for now, direct writes via
  // FillBgTilemapBufferRect (no intermediate buffer).
}

/** 1:1 decomp option_menu.c:374-378 HighlightOptionMenuItem.
 *  WIN0H = (16, 224), WIN0V = (idx*16+40, idx*16+56). */
export function HighlightOptionMenuItem(idx: number): void {
  const r = _getRt();
  if (!r) return;
  r.SetGpuReg(REG_OFFSET_WIN0H, WIN_RANGE(HIGHLIGHT_X_LEFT, HIGHLIGHT_X_RIGHT));
  r.SetGpuReg(REG_OFFSET_WIN0V, WIN_RANGE(idx * HIGHLIGHT_ROW_HEIGHT + HIGHLIGHT_Y_OFFSET, idx * HIGHLIGHT_ROW_HEIGHT + HIGHLIGHT_Y_OFFSET + HIGHLIGHT_ROW_HEIGHT));
}

/** 1:1 decomp option_menu.c:380-396 DrawOptionMenuChoice.
 *  Decomp logic: copies the text byte-by-byte into a buffer dst[16], then
 *  if style==1 patches dst[2]=TEXT_COLOR_RED and dst[5]=TEXT_COLOR_LIGHT_RED.
 *  This assumes the text starts with `[FC, 01, COLOR, FC, 03, SHADOW, …]`
 *  (= prefix `{COLOR X}{SHADOW Y}` 6 encoded bytes).
 *
 *  Our version: we work with non-encoded strings, so we string-replace
 *  `{COLOR X}{SHADOW Y}` with `{COLOR RED}{SHADOW LIGHT_RED}` when style=1.
 *  Same visual effect (= the inline codes override the printer's colorArray). */
export function DrawOptionMenuChoice(text: unknown, x: number, y: number, style: number): void {
  // Accept string (= our FR style) OR u8 array (= auto-file via patched
  // delegate, which passes the decomp's raw buffer). If array, decode to string
  // via charCode (= the inline codes stay intact because the strings.json entries are
  // already decoded to UTF-8).
  //
  // 1:1 decomp charmap.h fix: the auto-file `FrameType_DrawChoices` hardcodes
  // `(0xA1)` (= CHAR_0 decomp GBA charmap) and `(0x77)` (= CHAR_SPACER). Our
  // text-system decodes to ASCII, so these bytes would be mis-mapped (= 0xA3 →
  // glyph 'j' instead of '2'). Remap at runtime: 0xA1-0xAA → 0x30-0x39
  // (ASCII digits), 0x77 → 0x20 (ASCII space). This mapping does NOT touch the
  // string bytes (= the strings do not contain 0xA1-0xAA because the
  // gText_* entries are already ASCII-decoded from strings.json).
  let renderText: string;
  if (typeof text === 'string') {
    renderText = text;
  } else if (Array.isArray(text)) {
    const remapped: number[] = [];
    for (const c of text as unknown[]) {
      if (typeof c !== 'number') {
        // String chars from gText_FrameTypeNumber prefix : convert via charCodeAt.
        if (typeof c === 'string' && c.length > 0) {
          remapped.push(c.charCodeAt(0));
        }
        // Skip null/undefined entries (= sparse initialization of the auto array).
        continue;
      }
      if (c === 0xFF) continue;            // EOS — skip
      if (c >= 0xA1 && c <= 0xAA) {        // CHAR_0..CHAR_9 decomp → ASCII '0'..'9'
        remapped.push(0x30 + (c - 0xA1));
      } else if (c === 0x77) {             // CHAR_SPACER decomp → ASCII space
        remapped.push(0x20);
      } else {
        remapped.push(c);
      }
    }
    renderText = String.fromCharCode(...remapped);
  } else {
    renderText = String(text ?? '');
  }
  if (style === 1) {
    // Patch the first {COLOR …}/{SHADOW …} to switch to RED/LIGHT_RED.
    renderText = renderText
      .replace(/\{COLOR\s+\w+\}/, '{COLOR RED}')
      .replace(/\{SHADOW\s+\w+\}/, '{SHADOW LIGHT_RED}');
  }
  AddTextPrinterParameterized3(WIN_OPTIONS, 1 /* FONT_NORMAL = 1 */, x, y + 1, TEXT_COLOR_NORMAL, 255, renderText);
}

// ─── Per-option Draw + Process helpers ──────────────────────────────────────

/** Helper: fetches the decomp string from the globalThis populated by initStringsFromDecomp. */
function gs(key: string): string {
  return String((globalThis as any)[key] ?? key);
}

// Phase B audit session 83: delegation to GetStringRightAlignXOffset (=
// true pixel width via glyphWidths loaded from font-widths.json) instead
// of the old `~6px/char` approximation. Removes the visual offset on
// strings such as "STEREO" / "L=A" / "FAST" that are wider or narrower than expected.
//
// Local wrapper to stay close to the signature of the decomp (= GetStringRightAlignXOffset
// takes FONT_NORMAL implicitly; we only have FONT_NORMAL for now).
function rightAlignX(text: string, rightX: number): number {
  return GetStringRightAlignXOffset(text, rightX);
}

/** 1:1 decomp option_menu.c:421-442 TextSpeed_DrawChoices.
 *
 *      DrawOptionMenuChoice(gText_TextSpeedSlow, 104, YPOS_TEXTSPEED, styles[0]);
 *      widthSlow = GetStringWidth(FONT_NORMAL, gText_TextSpeedSlow, 0);
 *      widthMid  = GetStringWidth(FONT_NORMAL, gText_TextSpeedMid, 0);
 *      widthFast = GetStringWidth(FONT_NORMAL, gText_TextSpeedFast, 0);
 *      widthMid -= 94;
 *      xMid = (widthSlow - widthMid - widthFast) / 2 + 104;
 *      DrawOptionMenuChoice(gText_TextSpeedMid, xMid, YPOS_TEXTSPEED, styles[1]);
 *      DrawOptionMenuChoice(gText_TextSpeedFast,
 *          GetStringRightAlignXOffset(FONT_NORMAL, gText_TextSpeedFast, 198),
 *          YPOS_TEXTSPEED, styles[2]);
 */
export function TextSpeed_DrawChoices(selection: number): void {
  const styles = [0, 0, 0]; styles[selection] = 1;
  const slow = gs('gText_TextSpeedSlow');
  const mid  = gs('gText_TextSpeedMid');
  const fast = gs('gText_TextSpeedFast');
  DrawOptionMenuChoice(slow, 104, Y_TEXTSPEED, styles[0]);
  // 1:1 decomp xMid calc: pixel widths via GetStringWidth (= our
  // measureStringWidth). rightAlignX does `198 - width(fast)` (= equivalent to
  // GetStringRightAlignXOffset). For xMid, we reproduce the formula literally.
  const widthSlow = GetStringRightAlignXOffset(slow, 0) * -1;
  const widthMid  = GetStringRightAlignXOffset(mid, 0) * -1;
  const widthFast = GetStringRightAlignXOffset(fast, 0) * -1;
  const widthMidAdj = widthMid - 94;
  const xMid = Math.floor((widthSlow - widthMidAdj - widthFast) / 2) + 104;
  DrawOptionMenuChoice(mid, xMid, Y_TEXTSPEED, styles[1]);
  DrawOptionMenuChoice(fast, rightAlignX(fast, 198), Y_TEXTSPEED, styles[2]);
}

/** 1:1 decomp option_menu.c:455-465 BattleScene_DrawChoices. */
export function BattleScene_DrawChoices(selection: number): void {
  const styles = [0, 0]; styles[selection] = 1;
  const on = gs('gText_BattleSceneOn');
  const off = gs('gText_BattleSceneOff');
  DrawOptionMenuChoice(on,  104, Y_BATTLESCENE, styles[0]);
  DrawOptionMenuChoice(off, rightAlignX(off, 198), Y_BATTLESCENE, styles[1]);
}

/** 1:1 decomp option_menu.c:478-488 BattleStyle_DrawChoices. */
export function BattleStyle_DrawChoices(selection: number): void {
  const styles = [0, 0]; styles[selection] = 1;
  const shift = gs('gText_BattleStyleShift');
  const set = gs('gText_BattleStyleSet');
  DrawOptionMenuChoice(shift, 104, Y_BATTLESTYLE, styles[0]);
  DrawOptionMenuChoice(set, rightAlignX(set, 198), Y_BATTLESTYLE, styles[1]);
}

/** 1:1 decomp option_menu.c:502-512 Sound_DrawChoices. */
export function Sound_DrawChoices(selection: number): void {
  const styles = [0, 0]; styles[selection] = 1;
  const mono = gs('gText_SoundMono');
  const stereo = gs('gText_SoundStereo');
  DrawOptionMenuChoice(mono,   104, Y_SOUND, styles[0]);
  DrawOptionMenuChoice(stereo, rightAlignX(stereo, 198), Y_SOUND, styles[1]);
}

/** 1:1 decomp option_menu.c:598-619 ButtonMode_DrawChoices. */
export function ButtonMode_DrawChoices(selection: number): void {
  const styles = [0, 0, 0]; styles[selection] = 1;
  const normal = gs('gText_ButtonTypeNormal');
  const lr = gs('gText_ButtonTypeLR');
  const lea = gs('gText_ButtonTypeLEqualsA');
  DrawOptionMenuChoice(normal, 104, Y_BUTTONMODE, styles[0]);
  DrawOptionMenuChoice(lr,     156, Y_BUTTONMODE, styles[1]);
  DrawOptionMenuChoice(lea,    rightAlignX(lea, 198), Y_BUTTONMODE, styles[2]);
}

/** 1:1 decomp pokeemerald/src/option_menu.c:541-570 FrameType_DrawChoices.
 *  Displays "TYPE " (style 0) + "N" or "NN" (style 1).
 *
 *  ⚠️ Decomp uses `CHAR_SPACER (0x77) = "Empty space"` as padding for
 *  numbers < 10; this glyph FILLs the tile with bgColor, so it erases the
 *  previous digit. Our charmap maps " " ASCII → 0 (transparent, no fill).
 *  Solution: we clear the pixel buffer rect of the num BEFORE redraw, independent
 *  of the char encoding. */
export function FrameType_DrawChoices(selection: number): void {
  const label = gs('gText_FrameType');               // = "TYPE "
  const numberPrefix = gs('gText_FrameTypeNumber');  // = "" (just the COLOR codes)
  const n = selection + 1;
  const digits = n >= 10 ? `${Math.floor(n / 10)}${n % 10}` : `${n}`;
  const numText = numberPrefix + digits;
  const numX = 128;
  // Clear the num rect BEFORE redraw: covers h=16 (= full line, otherwise the
  // bottom of the "0" overflows) and w=20 (= 2 chars × ~10 px max). Color 1 =
  // PIXEL_FILL(1) from the window init.
  FillWindowPixelRect(WIN_OPTIONS, 1, numX, Y_FRAMETYPE, 20, 16);
  // Label style=0 (= GREEN normal), num style=1 (= RED highlight).
  DrawOptionMenuChoice(label, 104, Y_FRAMETYPE, 0);
  DrawOptionMenuChoice(numText, numX, Y_FRAMETYPE, 1);
}

/** 1:1 decomp option_menu.c:404-419 TextSpeed_ProcessInput. Cycle 0-2. */
export function TextSpeed_ProcessInput(selection: number): number {
  if (JOY_NEW(DPAD_RIGHT)) {
    selection = selection === 2 ? 0 : selection + 1;
    sArrowPressed = true;
  } else if (JOY_NEW(DPAD_LEFT)) {
    selection = selection === 0 ? 2 : selection - 1;
    sArrowPressed = true;
  }
  return selection;
}

/** 1:1 decomp option_menu.c:444-453 BattleScene_ProcessInput. Cycle 0-1. */
export function BattleScene_ProcessInput(selection: number): number {
  if (JOY_NEW(DPAD_RIGHT) || JOY_NEW(DPAD_LEFT)) {
    selection = selection ^ 1;
    sArrowPressed = true;
  }
  return selection;
}

/** 1:1 decomp option_menu.c:467-476 BattleStyle_ProcessInput. */
export function BattleStyle_ProcessInput(selection: number): number {
  if (JOY_NEW(DPAD_RIGHT) || JOY_NEW(DPAD_LEFT)) {
    selection = selection ^ 1;
    sArrowPressed = true;
  }
  return selection;
}

/** 1:1 decomp option_menu.c:490-500 Sound_ProcessInput :
 *      if (JOY_NEW(DPAD_LEFT | DPAD_RIGHT)) {
 *          selection ^= 1;
 *          SetPokemonCryStereo(selection);  // ← LIVE toggle audio
 *          sArrowPressed = TRUE;
 *      }
 *      return selection;
 *
 *  `SetPokemonCryStereo` applies the new mode IMMEDIATELY (= without waiting for
 *  Task_OptionMenuSave) so the user hears the preview effect. */
export function Sound_ProcessInput(selection: number): number {
  if (JOY_NEW(DPAD_RIGHT) || JOY_NEW(DPAD_LEFT)) {
    selection = selection ^ 1;
    SetPokemonCryStereo(selection);  // 1:1 decomp live toggle
    sArrowPressed = true;
  }
  return selection;
}

/** 1:1 decomp option_menu.c:580-596 ButtonMode_ProcessInput. Cycle 0-2. */
export function ButtonMode_ProcessInput(selection: number): number {
  if (JOY_NEW(DPAD_RIGHT)) {
    selection = selection === 2 ? 0 : selection + 1;
    sArrowPressed = true;
  } else if (JOY_NEW(DPAD_LEFT)) {
    selection = selection === 0 ? 2 : selection - 1;
    sArrowPressed = true;
  }
  return selection;
}

/** 1:1 decomp option_menu.c:514-539 FrameType_ProcessInput. Cycle 0-19 +
 *  re-load tiles + palette for live preview. */
export function FrameType_ProcessInput(selection: number): number {
  if (JOY_NEW(DPAD_RIGHT)) {
    selection = selection < WINDOW_FRAMES_COUNT - 1 ? selection + 1 : 0;
    const fp = GetWindowFrameTilesPal(selection);
    LoadBgTiles(1, fp.tiles, 0x120, 0x1A2);
    LoadPalette(fp.pal as unknown as Uint16Array, BG_PLTT_ID(7), PLTT_SIZE_4BPP);
    sArrowPressed = true;
  } else if (JOY_NEW(DPAD_LEFT)) {
    selection = selection !== 0 ? selection - 1 : WINDOW_FRAMES_COUNT - 1;
    const fp = GetWindowFrameTilesPal(selection);
    LoadBgTiles(1, fp.tiles, 0x120, 0x1A2);
    LoadPalette(fp.pal as unknown as Uint16Array, BG_PLTT_ID(7), PLTT_SIZE_4BPP);
    sArrowPressed = true;
  }
  return selection;
}

// ─── Bg + text palette helpers ─────────────────────────────────────────────

/** 1:1 decomp option_menu.c:50 sOptionMenuBg_Pal = inline RGB(17,18,31).
 *  As it is inline (not a file), the palette is rebuilt here. */
export const sOptionMenuBg_Pal: Uint16Array = (() => {
  const pal = new Uint16Array(16);
  // Decomp `INCBIN_U16("graphics/interface/option_menu_bg.gbapal")` or inline.
  // option_menu_data.ts says : sOptionMenuBg_Pal_COLORS = [{r:136,g:144,b:248}]
  // RGB(136,144,248) in RGB15 = ((248>>3)<<10) | ((144>>3)<<5) | (136>>3)
  const r = 136 >> 3, g = 144 >> 3, b = 248 >> 3;
  pal[0] = (b << 10) | (g << 5) | r; // RGB15 little-endian
  return pal;
})();

/** sOptionMenuText_Pal helper (= access cached). */
export function getOptionMenuTextPal(): Uint16Array {
  return (getAsset('sOptionMenuText_Pal') as Uint16Array | undefined) ?? new Uint16Array(16);
}

// ─── DMA helpers (= real 1:1 decomp functions from decomp-globals) ──────
// Phase D-cleanup audit session 83: removed the local no-op stubs that
// duplicated (while breaking the semantics) the real DmaClearLarge16/DmaClear32
// of decomp-globals.ts. These helpers do the correct dispatch to VRAM/OAM/PLTT.
import { DmaClearLarge16, DmaClear32 } from '../harness/runtime/decomp-globals';

/** 1:1 decomp `static const struct WindowTemplate sOptionMenuWinTemplates[]`
 *  (option_menu.c) : WIN_HEADER (bg1) + WIN_OPTIONS (bg0). */
const sOptionMenuWinTemplates = [
  { bg: 1, tilemapLeft: 2, tilemapTop: 1, width: 26, height: 2, paletteNum: 1, baseBlock: 2 },
  { bg: 0, tilemapLeft: 2, tilemapTop: 5, width: 26, height: 14, paletteNum: 1, baseBlock: 54 },
] as const;

/** 1:1 decomp `static const struct BgTemplate sOptionMenuBgTemplates[]` (option_menu.c). */
const sOptionMenuBgTemplates = [
  { bg: 1, charBaseIndex: 1, mapBaseIndex: 30, screenSize: 0, paletteMode: 0, priority: 0, baseTile: 0 },
  { bg: 0, charBaseIndex: 1, mapBaseIndex: 31, screenSize: 0, paletteMode: 0, priority: 1, baseTile: 0 },
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// State machine 1:1 decomp option_menu.c — CB2_InitOptionMenu + Task_Option* +
// MainCB2/VBlankCB. Merged into THIS file in this commit, from the former file
// `decomp-data/src/option_menu-callbacks-auto.ts` (@ts-nocheck) → now TYPED.
// The helpers (DrawHeaderText, *_DrawChoices, *_ProcessInput, HighlightOptionMenuItem,
// templates, palettes, sArrowPressed) are defined earlier in THIS module →
// direct references (no more resolution via globalThis). The session-82 fixes
// (DmaClear16 on PLTT, SetVBlankCallback at states 0/11, _gt instead of `task`
// in the CB2 scope, SetMainCallback2 transitions) are kept inline. The
// signatures `(task, rt)` / `(rt)` are unchanged → the callers (start_menu,
// main_menu) work without changes; only the import path was rerouted.
// ─────────────────────────────────────────────────────────────────────────────

// Local 1:1 decomp constants (io_reg.h / option_menu.c) not exported elsewhere.
const BG_COORD_SET = 0;
const COPYWIN_GFX = 2;
const COPYWIN_FULL = 3;
const WININ_WIN0_BG0 = 1;          // io_reg.h
const WINOUT_WIN01_BG1 = 2;        // io_reg.h
const BLDCNT_EFFECT_DARKEN = 192;  // io_reg.h
const MENUITEM_TEXTSPEED = 0;
const MENUITEM_BATTLESCENE = 1;
const MENUITEM_BATTLESTYLE = 2;
const MENUITEM_SOUND = 3;
const MENUITEM_BUTTONMODE = 4;
const MENUITEM_FRAMETYPE = 5;
const MENUITEM_CANCEL = 6;

type TaskCallback = (task: DecompTask, rt: DecompRuntime) => void;
type CB2Callback = (rt: DecompRuntime) => void;

// Empty fallback task (never reached in practice: _gt is only called after a
// CreateTask that has just returned a valid slot).
const _emptyTask = {
  taskId: -1, func: null, isActive: false, prev: -1, next: -1, priority: -1,
  data: new Array(16).fill(0), followupFunc: null,
} as unknown as DecompTask;
function _gt(rt: DecompRuntime, id: number): DecompTask {
  return (rt.gTasks[id] as DecompTask | undefined) ?? _emptyTask;
}

/** Source: option_menu.c → Task_OptionMenuFadeIn */
export const Task_OptionMenuFadeIn: TaskCallback = (task, rt) => {
  if (!rt.gPaletteFade.active)
    task.func = (t) => Task_OptionMenuProcessInput(t, rt);
};

/** Source: option_menu.c → Task_OptionMenuProcessInput */
export const Task_OptionMenuProcessInput: TaskCallback = (task, rt) => {
  if (JOY_NEW(A_BUTTON))
  {
      if (task.data[0] == MENUITEM_CANCEL)
          task.func = (t) => Task_OptionMenuSave(t, rt);
  }
  else if (JOY_NEW(B_BUTTON))
  {
      task.func = (t) => Task_OptionMenuSave(t, rt);
  }
  else if (JOY_NEW(DPAD_UP))
  {
      if (task.data[0] > 0)
          task.data[0]--;
      else
          task.data[0] = MENUITEM_CANCEL;
      HighlightOptionMenuItem(task.data[0]);
  }
  else if (JOY_NEW(DPAD_DOWN))
  {
      if (task.data[0] < MENUITEM_CANCEL)
          task.data[0]++;
      else
          task.data[0] = 0;
      HighlightOptionMenuItem(task.data[0]);
  }
  else
  {
      let previousOption = 0;

      switch (task.data[0])
      {
      case MENUITEM_TEXTSPEED:
          previousOption = task.data[1];
          task.data[1] = TextSpeed_ProcessInput(task.data[1]);

          if (previousOption != task.data[1])
              TextSpeed_DrawChoices(task.data[1]);
          break;
      case MENUITEM_BATTLESCENE:
          previousOption = task.data[2];
          task.data[2] = BattleScene_ProcessInput(task.data[2]);

          if (previousOption != task.data[2])
              BattleScene_DrawChoices(task.data[2]);
          break;
      case MENUITEM_BATTLESTYLE:
          previousOption = task.data[3];
          task.data[3] = BattleStyle_ProcessInput(task.data[3]);

          if (previousOption != task.data[3])
              BattleStyle_DrawChoices(task.data[3]);
          break;
      case MENUITEM_SOUND:
          previousOption = task.data[4];
          task.data[4] = Sound_ProcessInput(task.data[4]);

          if (previousOption != task.data[4])
              Sound_DrawChoices(task.data[4]);
          break;
      case MENUITEM_BUTTONMODE:
          previousOption = task.data[5];
          task.data[5] = ButtonMode_ProcessInput(task.data[5]);

          if (previousOption != task.data[5])
              ButtonMode_DrawChoices(task.data[5]);
          break;
      case MENUITEM_FRAMETYPE:
          previousOption = task.data[6];
          task.data[6] = FrameType_ProcessInput(task.data[6]);

          if (previousOption != task.data[6])
              FrameType_DrawChoices(task.data[6]);
          break;
      default:
          return;
      }

      if (sArrowPressed)
      {
          sArrowPressed = false;
          CopyWindowToVram(WIN_OPTIONS, COPYWIN_GFX);
      }
  }
};

/** Source: option_menu.c → Task_OptionMenuSave */
export const Task_OptionMenuSave: TaskCallback = (task, rt) => {
  gSaveBlock2Ptr.optionsTextSpeed = task.data[1];
  gSaveBlock2Ptr.optionsBattleSceneOff = task.data[2];
  gSaveBlock2Ptr.optionsBattleStyle = task.data[3];
  gSaveBlock2Ptr.optionsSound = task.data[4];
  gSaveBlock2Ptr.optionsButtonMode = task.data[5];
  gSaveBlock2Ptr.optionsWindowFrameType = task.data[6];

  rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 0, 16, "RGB_BLACK");
  task.func = (t) => Task_OptionMenuFadeOut(t, rt);
};

/** Source: option_menu.c → Task_OptionMenuFadeOut.
 *  Session 82 fix: the scene-transition TODO (SetMainCallback2 to
 *  gMain.savedCallback) is replaced by the real call — without it the fade-out
 *  finishes but stays stuck on a black screen because callback2 stays on
 *  CB2_InitOptionMenu/MainCB2. */
export const Task_OptionMenuFadeOut: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  if (!rt.gPaletteFade.active)
  {
      rt.DestroyTask(taskId);
      FreeAllWindowBuffers();
      // Return to the caller (= main menu CB2_ReinitMainMenu, or field menu).
      // gMain.savedCallback is set by the caller just before SetMainCallback2(CB2_InitOptionMenu).
      rt.SetMainCallback2((gMain.savedCallback ?? null) as unknown as CB2Callback | null);
  }
};

/** Source: option_menu.c → CB2_InitOptionMenu.
 *  Session 82 fixes (in-place on the transpiled body):
 *    - case 0/11 : SetVBlankCallback(null)/(VBlankCB) (1:1 decomp) — avoids the
 *      bright flash between LoadPalette state 4 and fade-in state 11.
 *    - case 1: DmaClear16 on PLTT (0x05000000-0x050003FF) — black screen during
 *      states 1-10 until the fade-in (1:1 option_menu.c:159).
 *    - case 10: `_gt(rt, taskId)` instead of `task` (undefined in the CB2 scope).
 *    - case 11: real SetMainCallback2(MainCB2) (was a transpiler TODO). */
export const CB2_InitOptionMenu: CB2Callback = (rt) => {
  switch (gMain.state)
  {
  default:
  case 0:
      rt.SetVBlankCallback(null);
      gMain.state++;
      break;
  case 1:
      DmaClearLarge16(3, (VRAM), VRAM_SIZE, 0x1000);
      DmaClear32(3, OAM, OAM_SIZE);
      DmaClear16(3, 0x05000000, 0x400);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, 0);
      ResetBgsAndClearDma3BusyFlags(0);
      InitBgsFromTemplates(0, sOptionMenuBgTemplates, ((sOptionMenuBgTemplates)?.length ?? 0));
      ChangeBgX(0, 0, BG_COORD_SET);
      ChangeBgY(0, 0, BG_COORD_SET);
      ChangeBgX(1, 0, BG_COORD_SET);
      ChangeBgY(1, 0, BG_COORD_SET);
      ChangeBgX(2, 0, BG_COORD_SET);
      ChangeBgY(2, 0, BG_COORD_SET);
      ChangeBgX(3, 0, BG_COORD_SET);
      ChangeBgY(3, 0, BG_COORD_SET);
      InitWindows(sOptionMenuWinTemplates);
      DeactivateAllTextPrinters();
      rt.SetGpuReg(REG_OFFSET_WIN0H, 0);
      rt.SetGpuReg(REG_OFFSET_WIN0V, 0);
      rt.SetGpuReg(REG_OFFSET_WININ, WININ_WIN0_BG0);
      rt.SetGpuReg(REG_OFFSET_WINOUT, WINOUT_WIN01_BG0 | WINOUT_WIN01_BG1 | WINOUT_WIN01_CLR);
      rt.SetGpuReg(REG_OFFSET_BLDCNT, BLDCNT_TGT1_BG0 | BLDCNT_EFFECT_DARKEN);
      rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
      rt.SetGpuReg(REG_OFFSET_BLDY, 4);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_WIN0_ON | DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP);
      ShowBg(0);
      ShowBg(1);
      gMain.state++;
      break;
  case 2:
      ResetPaletteFade();
      ScanlineEffect_Stop();
      ResetTasks();
      ResetSpriteData();
      gMain.state++;
      break;
  case 3:
      LoadBgTiles(1, GetWindowFrameTilesPal(gSaveBlock2Ptr.optionsWindowFrameType).tiles, 0x120, 0x1A2);
      gMain.state++;
      break;
  case 4:
      LoadPalette(sOptionMenuBg_Pal, BG_PLTT_ID(0), ((sOptionMenuBg_Pal)?.length ?? 32));
      LoadPalette(GetWindowFrameTilesPal(gSaveBlock2Ptr.optionsWindowFrameType).pal as unknown as Uint16Array, BG_PLTT_ID(7), PLTT_SIZE_4BPP);
      gMain.state++;
      break;
  case 5:
      // sOptionMenuText_Pal = asset loaded async → accessor getOptionMenuTextPal().
      LoadPalette(getOptionMenuTextPal(), BG_PLTT_ID(1), (getOptionMenuTextPal()?.length ?? 32));
      gMain.state++;
      break;
  case 6:
      PutWindowTilemap(WIN_HEADER);
      DrawHeaderText();
      gMain.state++;
      break;
  case 7:
      gMain.state++;
      break;
  case 8:
      PutWindowTilemap(WIN_OPTIONS);
      DrawOptionMenuTexts();
      gMain.state++;
      break;
  case 9:
      DrawBgWindowFrames();
      gMain.state++;
      break;
  case 10:
  {
      const taskId = rt.CreateTask((t) => Task_OptionMenuFadeIn(t, rt), 0);
      const task = _gt(rt, taskId);
      task.data[0] = 0;
      task.data[1] = gSaveBlock2Ptr.optionsTextSpeed;
      task.data[2] = gSaveBlock2Ptr.optionsBattleSceneOff;
      task.data[3] = gSaveBlock2Ptr.optionsBattleStyle;
      task.data[4] = gSaveBlock2Ptr.optionsSound;
      task.data[5] = gSaveBlock2Ptr.optionsButtonMode;
      task.data[6] = gSaveBlock2Ptr.optionsWindowFrameType;

      TextSpeed_DrawChoices(task.data[1]);
      BattleScene_DrawChoices(task.data[2]);
      BattleStyle_DrawChoices(task.data[3]);
      Sound_DrawChoices(task.data[4]);
      ButtonMode_DrawChoices(task.data[5]);
      FrameType_DrawChoices(task.data[6]);
      HighlightOptionMenuItem(task.data[0]);

      CopyWindowToVram(WIN_OPTIONS, COPYWIN_FULL);
      gMain.state++;
      break;
  }
  case 11:
      rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 16, 0, "RGB_BLACK");
      rt.SetVBlankCallback(VBlankCB);
      rt.SetMainCallback2(MainCB2);
      return;
  }
};

/** Source: option_menu.c → MainCB2 (no-op: the runtime drives RunTasks +
 *  UpdatePaletteFade automatically for the MainCB2* callbacks). */
export const MainCB2: CB2Callback = (_rt) => {
  // No-op : runtime drives the rest.
};

/** Source: option_menu.c → VBlankCB. Our runtime calls TransferPlttBuffer()
 *  automatically when gMain.vblankCallback is non-null (a mechanism that prevents
 *  the bright flash during CB2_Init), so a no-op body is enough. */
export const VBlankCB: () => void = () => {
  // No-op: the runtime calls TransferPlttBuffer automatically when vblankCallback is set.
};

// Import of the auto-transpiled functions (Tasks + MainCB2/VBlankCB local to the
// file). They are exposed on globalThis to match the C scope where these
// static symbols are visible everywhere in the file.
// Phase 14b purge: `* as autoOptionMenu` removed. The file `option_menu-all-auto.ts`
// is a broken C-style @ts-nocheck transpile. The real 1:1 impls come from
// `decomp-data/src/option_menu-callbacks-auto.ts` (= clean TS structure) + helpers
// 1:1 strict in this file.
const autoOptionMenu: Record<string, unknown> = {};
// Phase 14b purge: `import * as allAutoBarrel from './engine/decomp-data/auto/src-all/_barrel'`
// removed — the `*-all-auto.ts` files of the barrel are broken C-style @ts-nocheck
// (= cf. AUTO-FILES-AUDIT). The real 1:1 strict impls are imported
// directly in the call sites. flattenBarrelOnGlobalThis() below becomes a no-op.
const allAutoBarrel: Record<string, unknown> = {};

// Helpers required by CB2_InitOptionMenu / Task_* (= cf. callsTo manifest).
// decomp-globals re-exports everything from gba-window/text/menu-system.
import {
  AnimateSprites, BuildOamBuffer, RunTasks,
  TransferPlttBuffer, ProcessSpriteCopyRequests, LoadOam,
  CopyBgTilemapBufferToVram,
  GetStringWidth,
} from '../harness/runtime/decomp-globals';
// SetPokemonCryStereo: imported from ./gba-menu-system (line 33).

/** AddTextPrinterParameterized — wrapper signature 1:1 decomp text.c :
 *
 *    void AddTextPrinterParameterized(u8 windowId, u8 fontId, const u8 *str,
 *                                      u8 x, u8 y, u8 speed, void (*cb)(...))
 *
 *  Our foundation is `AddTextPrinterParameterized3` (= 7 args with colors
 *  in the middle). We adapt to the FONT_NORMAL colors by default. */
function AddTextPrinterParameterizedDecomp(
  windowId: number, fontId: number, str: unknown,
  x: number, y: number, speed: number, _cb: unknown,
): void {
  const text = typeof str === 'string' ? str
    : Array.isArray(str) ? String.fromCharCode(...(str as number[]).filter(c => c !== 0xFF))
    : String(str ?? '');
  AddTextPrinterParameterized3(windowId, fontId, x, y, TEXT_COLOR_NORMAL, speed, text);
}

/** GetStringWidth — wrapper signature 1:1 decomp text.c :
 *
 *    u32 GetStringWidth(u8 fontId, const u8 *str, s16 letterSpacing)
 *
 *  Our foundation `GetStringWidth(str)` takes only the string. */
function GetStringWidthDecomp(_fontId: number, str: unknown, _letterSpacing: number): number {
  const text = typeof str === 'string' ? str
    : Array.isArray(str) ? String.fromCharCode(...(str as number[]).filter(c => c !== 0xFF))
    : String(str ?? '');
  return GetStringWidth(text);
}

/** GetStringRightAlignXOffset — wrapper signature 1:1 decomp text.c :
 *
 *    u32 GetStringRightAlignXOffset(u8 fontId, const u8 *str, u16 totalWidth)
 *
 *  Our foundation `GetStringRightAlignXOffset(text, rightX)` takes only
 *  the string + the target width. */
function GetStringRightAlignXOffsetDecomp(_fontId: number, str: unknown, totalWidth: number): number {
  const text = typeof str === 'string' ? str
    : Array.isArray(str) ? String.fromCharCode(...(str as number[]).filter(c => c !== 0xFF))
    : String(str ?? '');
  return GetStringRightAlignXOffset(text, totalWidth);
}

// ─── Globals exposure (auto file uses globalThis scope) ─────────────────────

const _globals: Record<string, unknown> = {
  // Templates auto file (= references via bare identifier)
  sOptionMenuBgTemplates,
  sOptionMenuWinTemplates,
  sOptionMenuItemsNames,
  // DMA helpers (= 1:1 decomp from decomp-globals, dispatch VRAM/OAM/PLTT)
  DmaClearLarge16, DmaClear32,
  // State
  sArrowPressed: undefined,  // Will be re-defined below as getter/setter
  // Helpers (GetWindowFrameTilesPal exposed via gba-text-window.ts foundation)
  DrawHeaderText, DrawOptionMenuTexts, DrawBgWindowFrames,
  HighlightOptionMenuItem, DrawOptionMenuChoice,
  TextSpeed_DrawChoices, BattleScene_DrawChoices, BattleStyle_DrawChoices,
  Sound_DrawChoices, ButtonMode_DrawChoices, FrameType_DrawChoices,
  TextSpeed_ProcessInput, BattleScene_ProcessInput, BattleStyle_ProcessInput,
  Sound_ProcessInput, ButtonMode_ProcessInput, FrameType_ProcessInput,
  // Data (inline pal + cached pal accessor pattern)
  sOptionMenuBg_Pal,
  // Constants 1:1 decomp option_menu.c (= referenced via bare identifier in
  // the auto-transpiled body, since the C #define/enum names aren't auto-
  // unwrapped from `ENUM_MENUITEM_0.MENUITEM_TEXTSPEED`).
  MENUITEM_TEXTSPEED: 0,
  MENUITEM_BATTLESCENE: 1,
  MENUITEM_BATTLESTYLE: 2,
  MENUITEM_SOUND: 3,
  MENUITEM_BUTTONMODE: 4,
  MENUITEM_FRAMETYPE: 5,
  MENUITEM_CANCEL: 6,
  MENUITEM_COUNT: 7,
  WIN_HEADER: 0,
  WIN_OPTIONS: 1,
  // YPOS_* = MENUITEM_* * 16 (= rendered Y position).
  YPOS_TEXTSPEED: 0 * 16,
  YPOS_BATTLESCENE: 1 * 16,
  YPOS_BATTLESTYLE: 2 * 16,
  YPOS_SOUND: 3 * 16,
  YPOS_BUTTONMODE: 4 * 16,
  YPOS_FRAMETYPE: 5 * 16,
  // Frame border tile indices (1:1 option_menu.c #defines TILE_*) exposed as
  // bare globals for the scope of the auto-callbacks file.
  TILE_TOP_CORNER_L: 418,
  TILE_TOP_EDGE: 419,
  TILE_TOP_CORNER_R: 420,
  TILE_LEFT_EDGE: 421,
  TILE_RIGHT_EDGE: 423,
  TILE_BOT_CORNER_L: 424,
  TILE_BOT_EDGE: 425,
  TILE_BOT_CORNER_R: 426,
  // Input bits 1:1 decomp `include/gba/io_reg.h` :
  A_BUTTON: 0x1,
  B_BUTTON: 0x2,
  DPAD_RIGHT: 0x10,
  DPAD_LEFT: 0x20,
  DPAD_UP: 0x40,
  DPAD_DOWN: 0x80,
  // Char encoding 1:1 decomp `include/string_util.h`/`charmap.h` :
  // ⚠️ Decomp uses a custom charmap (CHAR_0=0xA1) but our engine
  // string system decodes to ASCII. So that FrameType_DrawChoices auto-file
  // produce "1"/"2"/... and not junk, we expose CHAR_0 as ASCII '0' (0x30).
  CHAR_0: 0x30,           // = '0' ASCII (instead of 0xA1 decomp)
  CHAR_SPACER: 0x20,      // = ' ' ASCII (instead of 0x77 decomp)
  EOS: 0xFF,              // = end of string sentinel (= same as the decomp)
  // Font / text constants 1:1 decomp `include/text.h` :
  FONT_NORMAL: 1,
  TEXT_COLOR_RED: 4,
  TEXT_COLOR_LIGHT_RED: 5,
  TEXT_SKIP_DRAW: 0xFF,   // 1:1 decomp text.c
  WINDOW_FRAMES_COUNT,
  // PIXEL_FILL macro 1:1 decomp `include/window.h` : `((c)<<4)|(c)` (4bpp).
  PIXEL_FILL: (c: number) => ((c << 4) | c) & 0xFF,
};
for (const [k, v] of Object.entries(_globals)) {
  (globalThis as Record<string, unknown>)[k] = v;
}

// Expose the helpers from decomp-globals.ts (= bare identifiers that
// the auto-file references without an import). For `AddTextPrinterParameterized`
// (without the `3`), we alias to `AddTextPrinterParameterized3` (= our
// foundation), same wrapper signature.
const _runtimeHelpers: Record<string, unknown> = {
  AddTextPrinterParameterized: AddTextPrinterParameterizedDecomp,
  GetStringWidth: GetStringWidthDecomp,
  CopyBgTilemapBufferToVram, FillBgTilemapBufferRect,
  AnimateSprites, BuildOamBuffer, RunTasks,
  TransferPlttBuffer, ProcessSpriteCopyRequests, LoadOam,
  SetPokemonCryStereo,
  GetStringRightAlignXOffset: GetStringRightAlignXOffsetDecomp,
};
for (const [k, v] of Object.entries(_runtimeHelpers)) {
  if (typeof (globalThis as Record<string, unknown>)[k] === 'undefined') {
    (globalThis as Record<string, unknown>)[k] = v;
  }
}

// Expose the option_menu exports with PRIORITY (= overrides barrel for
// functions that have static namesakes in several files).
for (const [k, v] of Object.entries(autoOptionMenu)) {
  if (typeof (globalThis as Record<string, unknown>)[k] === 'undefined') {
    (globalThis as Record<string, unknown>)[k] = v;
  }
}

/** Flatten the barrel auto-files onto globalThis. Lazy-called from
 *  preloadOptionMenuAssets() to avoid polluting globalThis at boot
 *  (= title screen registers `SpriteCB_PokemonLogoShine_Fast` via
 *  rt.spriteCallbacks, but the barrel re-exports the auto/src-all version
 *  which REFERENCES non-imported constants such as SHINE_SPEED).
 *
 *  The "first-seen wins" rule (= `if undefined`) protects the symbols
 *  manually set on globalThis already. */
let _barrelFlattened = false;
function flattenBarrelOnGlobalThis(): void {
  if (_barrelFlattened) return;
  _barrelFlattened = true;
  for (const [, ns] of Object.entries(allAutoBarrel)) {
    if (!ns || typeof ns !== 'object') continue;
    for (const [k, v] of Object.entries(ns as Record<string, unknown>)) {
      if (typeof (globalThis as Record<string, unknown>)[k] === 'undefined') {
        (globalThis as Record<string, unknown>)[k] = v;
      }
    }
  }
}

// Expose the IMPL versions (= 1:1 decomp valid JS) under prefixed names
// so that the post-transpile-patches.mjs patch delegates to them via
// `globalThis.__optionMenuImpl_DrawOptionMenuChoice` etc.
(globalThis as Record<string, unknown>).__optionMenuImpl_DrawOptionMenuChoice = DrawOptionMenuChoice;
(globalThis as Record<string, unknown>).__optionMenuImpl_DrawHeaderText = DrawHeaderText;
(globalThis as Record<string, unknown>).__optionMenuImpl_DrawOptionMenuTexts = DrawOptionMenuTexts;
// 1:1 decomp delegates for the *_DrawChoices: the auto-file `option_menu-all-auto.ts`
// hardcodes `(0xA1)` (CHAR_0 GBA charmap) and `(0x77)` (CHAR_SPACER), which are mis-mapped
// by our ASCII text-system (= the "j" bug for the FRAME TYPE window). Our TS version uses
// CHAR_0 ASCII (0x30) and a correct string concat → "1", "2", etc.
(globalThis as Record<string, unknown>).__optionMenuImpl_TextSpeed_DrawChoices = TextSpeed_DrawChoices;
(globalThis as Record<string, unknown>).__optionMenuImpl_BattleScene_DrawChoices = BattleScene_DrawChoices;
(globalThis as Record<string, unknown>).__optionMenuImpl_BattleStyle_DrawChoices = BattleStyle_DrawChoices;
(globalThis as Record<string, unknown>).__optionMenuImpl_Sound_DrawChoices = Sound_DrawChoices;
(globalThis as Record<string, unknown>).__optionMenuImpl_ButtonMode_DrawChoices = ButtonMode_DrawChoices;
(globalThis as Record<string, unknown>).__optionMenuImpl_FrameType_DrawChoices = FrameType_DrawChoices;

// gPaletteFade + gTasks: dynamic forwarders to the current runtime.
Object.defineProperty(globalThis, 'gPaletteFade', {
  get: () => _getRt().gPaletteFade,
  configurable: true, enumerable: true,
});
// gTasks: the runtime now stores a `DecompTask[16]` (fixed 1:1 task.c array).
// Indexing `gTasks[taskId].tField = X` is therefore NATIVE — no more need for the Proxy
// that translated `[id]`→`.get(id)` on the old Map. We expose the array directly.
Object.defineProperty(globalThis, 'gTasks', {
  get: () => _getRt().gTasks,
  configurable: true, enumerable: true,
});

/** Install hooks for Task_X signature mismatch :
 *
 *  - Our runTasks() calls `task.func(taskObject)` (= engine signature).
 *  - The decomp auto-file signs `Task_X(u8 taskId)` (= primitive number).
 *
 *  When the auto-file does `CreateTask(Task_OptionMenuFadeIn, 0)` or
 *  `gTasks[id].func = Task_OptionMenuProcessInput`, we must wrap the
 *  auto fn with a trampoline `(taskObj) => autoFn(taskObj.taskId)`.
 *
 *  This fn is called AFTER exposeGbaGlobals() (= via preloadOptionMenuAssets)
 *  to make sure we override globalThis.CreateTask post-init. */
function installAutoTaskHooks(): void {
  // 1) Wrap CreateTask: if fn.name starts with Task_, trampoline.
  const _origCreateTask = (globalThis as { CreateTask?: (fn: unknown, prio: number) => number }).CreateTask;
  if (typeof _origCreateTask === 'function' && !(_origCreateTask as { __wrapped?: boolean }).__wrapped) {
    const wrapped = (fn: unknown, prio: number): number => {
      let actual = fn;
      if (typeof fn === 'function' && (fn as { name?: string }).name?.startsWith('Task_')) {
        const autoFn = fn as (id: number) => unknown;
        actual = (taskObj: { taskId: number }): unknown => autoFn(taskObj.taskId);
      }
      return _origCreateTask(actual, prio);
    };
    (wrapped as unknown as { __wrapped: boolean }).__wrapped = true;
    (globalThis as Record<string, unknown>).CreateTask = wrapped;
  }

  // 2) gTasks Proxy: intercepts `gTasks[id].func = Task_X` to trampoline the
  //    auto-decomp signature `Task_X(taskId)` → our `func(taskObj)`. Ported onto the
  //    `DecompTask[16]` array (`target[id]` access, no more Map.get/auto-create).
  Object.defineProperty(globalThis, 'gTasks', {
    get: () => {
      const arr = _getRt().gTasks;
      return new Proxy(arr as unknown as Record<string | symbol, unknown>, {
        get(target, prop) {
          if (typeof prop === 'string' && /^\d+$/.test(prop)) {
            const t = (target as unknown as Record<number, Record<string, unknown>>)[Number(prop)];
            if (!t) return t;
            return new Proxy(t, {
              set(taskTarget, taskProp, value) {
                if (taskProp === 'func' && typeof value === 'function'
                    && (value as { name?: string }).name?.startsWith('Task_')) {
                  const autoFn = value as (id: number) => unknown;
                  taskTarget.func = (taskObj: { taskId: number }): unknown => autoFn(taskObj.taskId);
                  return true;
                }
                taskTarget[taskProp as string] = value;
                return true;
              },
            });
          }
          const v = target[prop];
          return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
        },
      });
    },
    configurable: true, enumerable: true,
  });
}
// sArrowPressed is mutable from the auto file → use getter/setter on globalThis
Object.defineProperty(globalThis, 'sArrowPressed', {
  get: () => sArrowPressed,
  set: (v: boolean) => { sArrowPressed = v; },
  enumerable: true, configurable: true,
});

// sOptionMenuText_Pal as a dynamic getter (= cached at fetch time).
Object.defineProperty(globalThis, 'sOptionMenuText_Pal', {
  get: () => getOptionMenuTextPal(),
  enumerable: true, configurable: true,
});

// gSaveBlock2Ptr fields options* + persistence localStorage : cf.
// `gba-menu-system.ts` (= single source for the save block + auto-persist Proxy).
