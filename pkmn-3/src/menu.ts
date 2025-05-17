/**
 * menu.ts — 1:1 mirror of `decomp/src/menu.c` (2147 lines), ported IN WAVES.
 *
 * WAVE 1 (text-speed / run): `sTextSpeedFrameDelays` + `GetPlayerTextSpeed` +
 * `GetPlayerTextSpeedDelay` + `RunTextPrintersAndIsPrinter0Active`. Relocated
 * from `engine/ui/gba-text-system` (where they were temporarily) to their
 * 1:1 decomp home file. The HW (RunTextPrinters tick, gSaveBlock2/gTextFlags) stays
 * provided by engine, imported.
 *
 * Cycle `menu.ts ↔ text.ts` (menu uses IsTextPrinterActive; text/RenderText
 * uses GetPlayerTextSpeed for scrolling) = 1:1 decomp (text.c calls
 * GetPlayerTextSpeed from menu.c). Runtime-safe (uses inside functions).
 *
 * REST of menu.c (later waves): AddTextPrinterParameterized2/3/4 +
 * AddTextPrinterForMessage* (AddTextPrinter chain, text.c:271); window frames
 * (DrawDialogueFrame/WindowFunc_* — HW tilemap); YesNo menus; Menu_*; start menu.
 */
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import { RunTextPrinters } from './text';
import { gTextFlags, TEXT_COLOR, type TextPrinter } from './text';
import {
  IsTextPrinterActive, AddTextPrinter, AddTextPrinterParameterized, GetFontAttribute,
  GetMenuCursorDimensionByFont, FONT_NORMAL, TEXT_SKIP_DRAW,
  FONTATTR_LETTER_SPACING, FONTATTR_LINE_SPACING, DeactivateAllTextPrinters,
  FONTATTR_MAX_LETTER_WIDTH, FONTATTR_MAX_LETTER_HEIGHT,
  FONTATTR_COLOR_FOREGROUND, FONTATTR_COLOR_BACKGROUND, FONTATTR_COLOR_SHADOW,
} from './text';
import { gStringVar4 } from '../include/string_util';
import {
  CallWindowFunction, FillWindowPixelBuffer, FillWindowPixelRect, PutWindowTilemap, ClearWindowTilemap,
  CopyWindowToVram, FillBgTilemapBufferRect, GetWindowAttribute, WINDOW_PALETTE_NUM,
  AddWindow, RemoveWindow, InitWindows, FreeAllWindowBuffers, ChangeBgX, ChangeBgY,
  COPYWIN_FULL, COPYWIN_GFX, PIXEL_FILL, type WindowTemplate,
} from './window';
import { LoadPalette, getAsset, JOY_NEW, JOY_REPEAT, PlaySE } from '../harness/runtime/decomp-globals';
import { PLTT_SIZE_4BPP } from '../harness/runtime/decomp-bridge';
import { BG_PLTT_ID } from '../harness/runtime/decomp-runtime';
import { LoadMessageBoxGfx, LoadUserWindowBorderGfx } from './text_window';
import { getString } from '../harness/runtime/decomp-strings';
import {
  A_BUTTON, B_BUTTON, DPAD_UP, DPAD_DOWN, DPAD_LEFT, DPAD_RIGHT,
} from '../include/gba/io_reg';
import { MENU_NOTHING_CHOSEN, MENU_B_PRESSED, MENU_CURSOR_DELTA_NONE } from '../include/menu';
import { SE_SELECT } from '../include/constants/songs';
import { MENU_L_PRESSED, MENU_R_PRESSED } from '../include/menu_helpers';

// 1:1 decomp `include/constants/options.h` (values of optionsTextSpeed).
const OPTIONS_TEXT_SPEED_SLOW = 0;
const OPTIONS_TEXT_SPEED_MID = 1;
const OPTIONS_TEXT_SPEED_FAST = 2;

/** 1:1 decomp `src/menu.c:77 sTextSpeedFrameDelays[]` — frames/char per speed
 *  (SLOW=8, MID=4, FAST=1). Indexed by OPTIONS_TEXT_SPEED_*. */
const sTextSpeedFrameDelays: readonly number[] = [
  /* [SLOW] */ 8,
  /* [MID]  */ 4,
  /* [FAST] */ 1,
];

/** 1:1 decomp `src/menu.c:474 GetPlayerTextSpeed(void)` : `forceMidTextSpeed` →
 *  MID, otherwise the player's option `gSaveBlock2Ptr->optionsTextSpeed`. */
export function GetPlayerTextSpeed(): number {
  if (gTextFlags.forceMidTextSpeed) return OPTIONS_TEXT_SPEED_MID;
  return ((gSaveBlock2Ptr.optionsTextSpeed as number | undefined) ?? OPTIONS_TEXT_SPEED_MID) | 0;
}

/** 1:1 decomp `src/menu.c:481 GetPlayerTextSpeedDelay(void)` : clamps the option if
 *  > FAST (→ MID), then `sTextSpeedFrameDelays[GetPlayerTextSpeed()]`. */
export function GetPlayerTextSpeedDelay(): number {
  if (((gSaveBlock2Ptr.optionsTextSpeed as number | undefined) ?? OPTIONS_TEXT_SPEED_MID) > OPTIONS_TEXT_SPEED_FAST)
    gSaveBlock2Ptr.optionsTextSpeed = OPTIONS_TEXT_SPEED_MID;
  const speed = GetPlayerTextSpeed();
  return sTextSpeedFrameDelays[speed] ?? sTextSpeedFrameDelays[OPTIONS_TEXT_SPEED_MID];
}

/** 1:1 decomp `src/menu.c:163 RunTextPrintersAndIsPrinter0Active(void)` :
 *  `RunTextPrinters(); return IsTextPrinterActive(0);`. */
export function RunTextPrintersAndIsPrinter0Active(): boolean {
  RunTextPrinters();
  return IsTextPrinterActive(0);
}

// ─── WAVE 2: AddTextPrinter chain (menu.c) ──────────────────────────────────
// P2/P3/P4 fill a `struct TextPrinterTemplate` + call `AddTextPrinter`
// (text.c:271, core in the mirror text.ts). ForMessage* = P2 on window 0 / gStringVar4.

/** 1:1 decomp `src/menu.c:169 AddTextPrinterParameterized2`. */
export function AddTextPrinterParameterized2(
  windowId: number, fontId: number, str: string | Uint8Array, speed: number,
  callback: ((printer: TextPrinter, lastByte: number) => void) | null,
  fgColor: number, bgColor: number, shadowColor: number,
): boolean {
  gTextFlags.useAlternateDownArrow = false;
  return AddTextPrinter(
    { str, windowId, fontId, x: 0, y: 1, letterSpacing: 0, lineSpacing: 0, fgColor, bgColor, shadowColor },
    speed, callback,
  );
}

/** 1:1 decomp `src/menu.c:1917 AddTextPrinterParameterized3` : letterSpacing/lineSpacing
 *  = GetFontAttribute; `color` = [bg, fg, shadow]. ⚠️ `speed < 0` = player's option
 *  (extension for our field-message-box; the decomp passes a concrete speed). */
export function AddTextPrinterParameterized3(
  windowId: number, fontId: number, left: number, top: number,
  color: readonly number[], speed: number, str: string | Uint8Array,
): boolean {
  return AddTextPrinter(
    {
      str, windowId, fontId, x: left, y: top,
      letterSpacing: GetFontAttribute(fontId, FONTATTR_LETTER_SPACING),
      lineSpacing: GetFontAttribute(fontId, FONTATTR_LINE_SPACING),
      fgColor: color[1] ?? 2, bgColor: color[0] ?? 1, shadowColor: color[2] ?? 3,
    },
    speed < 0 ? GetPlayerTextSpeedDelay() : speed, null,
  );
}

/** 1:1 decomp `src/menu.c:1938 AddTextPrinterParameterized4` : letterSpacing/lineSpacing
 *  EXPLICIT (list_menu.c passes template.lettersSpacing). */
export function AddTextPrinterParameterized4(
  windowId: number, fontId: number, left: number, top: number,
  letterSpacing: number, lineSpacing: number,
  color: readonly number[], speed: number, str: string | Uint8Array,
): boolean {
  return AddTextPrinter(
    {
      str, windowId, fontId, x: left, y: top, letterSpacing, lineSpacing,
      fgColor: color[1] ?? 2, bgColor: color[0] ?? 1, shadowColor: color[2] ?? 3,
    },
    speed < 0 ? GetPlayerTextSpeedDelay() : speed, null,
  );
}

/** 1:1 decomp `src/menu.c:1959 AddTextPrinterParameterized5` : letterSpacing/
 *  lineSpacing EXPLICIT, colors = the font's attributes (≠ the 4, which receives
 *  color[]), callback passed through. */
export function AddTextPrinterParameterized5(
  windowId: number, fontId: number, str: string | Uint8Array,
  left: number, top: number, speed: number,
  callback: ((printer: TextPrinter, lastByte: number) => void) | null,
  letterSpacing: number, lineSpacing: number,
): boolean {
  return AddTextPrinter(
    {
      str, windowId, fontId, x: left, y: top, letterSpacing, lineSpacing,
      fgColor: GetFontAttribute(fontId, FONTATTR_COLOR_FOREGROUND),
      bgColor: GetFontAttribute(fontId, FONTATTR_COLOR_BACKGROUND),
      shadowColor: GetFontAttribute(fontId, FONTATTR_COLOR_SHADOW),
    },
    speed, callback,
  );
}

/** 1:1 decomp `src/menu.c:191 AddTextPrinterForMessage` : window 0, gStringVar4,
 *  speed = player option, dialogue colors (DARK_GRAY/WHITE/LIGHT_GRAY). */
export function AddTextPrinterForMessage(allowSkippingDelayWithButtonPress: boolean): void {
  gTextFlags.canABSpeedUpPrint = allowSkippingDelayWithButtonPress;
  AddTextPrinterParameterized2(0, FONT_NORMAL, gStringVar4, GetPlayerTextSpeedDelay(), null,
    TEXT_COLOR.DARK_GRAY, TEXT_COLOR.WHITE, TEXT_COLOR.LIGHT_GRAY);
}

/** 1:1 decomp `src/menu.c:198 AddTextPrinterForMessage_2` (same, callback NULL). */
export function AddTextPrinterForMessage_2(allowSkippingDelayWithButtonPress: boolean): void {
  gTextFlags.canABSpeedUpPrint = allowSkippingDelayWithButtonPress;
  AddTextPrinterParameterized2(0, FONT_NORMAL, gStringVar4, GetPlayerTextSpeedDelay(), null,
    TEXT_COLOR.DARK_GRAY, TEXT_COLOR.WHITE, TEXT_COLOR.LIGHT_GRAY);
}

/** 1:1 decomp `src/menu.c:204 AddTextPrinterWithCustomSpeedForMessage`. */
export function AddTextPrinterWithCustomSpeedForMessage(allowSkippingDelayWithButtonPress: boolean, speed: number): void {
  gTextFlags.canABSpeedUpPrint = allowSkippingDelayWithButtonPress;
  AddTextPrinterParameterized2(0, FONT_NORMAL, gStringVar4, speed, null,
    TEXT_COLOR.DARK_GRAY, TEXT_COLOR.WHITE, TEXT_COLOR.LIGHT_GRAY);
}

/** Per-char variant (Birch sync on EXT_CTRL_CODE_PAUSE) — EXTENSION (not a separate
 *  decomp menu.c fn): P2 on window 0 with a per-char callback. */
export function AddTextPrinterWithCallbackForMessage(
  allowSkippingDelayWithButtonPress: boolean,
  callback: (printer: TextPrinter, lastByte: number) => void,
): void {
  gTextFlags.canABSpeedUpPrint = allowSkippingDelayWithButtonPress;
  AddTextPrinterParameterized2(0, FONT_NORMAL, gStringVar4, GetPlayerTextSpeedDelay(), callback,
    TEXT_COLOR.DARK_GRAY, TEXT_COLOR.WHITE, TEXT_COLOR.LIGHT_GRAY);
}

// ─── WAVE 3: window frames (menu.c:23-455 + 555-782) ───────────────────────
// The Draw*Frame/Clear*Frame family composes a window's border tiles
// into the BG tilemap (via CallWindowFunction → WindowFunc_*) + fills the pixel
// buffer + flushes VRAM. Relocated from engine/ui/gba-window-system (where it
// lived temporarily) to its 1:1 decomp home file. The HW (FillBgTilemapBufferRect,
// FillWindowPixelBuffer, CopyWindowToVram, InitWindows…) stays provided by engine.
//
// 1:1 decomp constants `menu.c:23-27` (#define locals to the file). The tile bases
// (0x200/0x214) = EXACT decomp VRAM layout: the sStandardTextBox window
// (baseBlock 0x194, 27×4=108 tiles) ends exactly at 0x200 → the dialog border
// fits right after it, contiguous (cf. field-message-box). 32KB/BG holds them.

// Exported (the gba-window-system hub re-exposes them for field-message-box /
// start-menu / bedroom-pc, which imported them from the engine).
// DLG_WINDOW_* : single source include/menu.ts (header mirror, TDZ hotfix).
import { DLG_WINDOW_PALETTE_NUM, DLG_WINDOW_BASE_TILE_NUM } from '../include/menu';
export { DLG_WINDOW_PALETTE_NUM, DLG_WINDOW_BASE_TILE_NUM };
// 1:1: DisplayItemMessageOnField (menu.c:457) delegates to menu_helpers.c:124 — same
// edge as the decomp (menu_helpers does NOT import src/menu: no cycle).
import { DisplayMessageAndContinueTask } from './menu_helpers';
import type { DecompTask } from '../harness/runtime/decomp-runtime';
const STD_WINDOW_PALETTE_NUM = 14;
/** 1:1 `PLTT_SIZEOF(n)` (palette.h) = n colors × sizeof(u16). */
const STD_WINDOW_PALETTE_SIZE = 10 * 2;
const STD_WINDOW_BASE_TILE_NUM = 0x214;

// PIXEL_FILL: imported from './window' (home file window.h:6) — former local duplicate dissolved.
/** 1:1 `bg.h BG_TILE_V_FLIP(n)` = `((n) | (1 << 11))` (vflip bit of the tilemap entry). */
const BG_TILE_V_FLIP = (n: number): number => n | (1 << 11);
/** 1:1 `bg.h` — "set" mode (vs ADD/SUB) for ChangeBgX/ChangeBgY. */
const BG_COORD_SET = 0;
/** 1:1 `window.h WINDOW_NONE`. */
const WINDOW_NONE = 0xFF;
/** 1:1 `window.h DUMMY_WIN_TEMPLATE` (end-of-array sentinel bg=0xFF). */
const DUMMY_WIN_TEMPLATE: WindowTemplate = {
  bg: 0xFF, tilemapLeft: 0, tilemapTop: 0, width: 0, height: 0, paletteNum: 0, baseBlock: 0,
};

// 1:1 decomp `menu.c:66-67` — side-channel statics to pass tile/palette to
// WindowFunc_*WithCustomTileAndPalette (CallWindowFunction signature fixed at 6 args).
let sTileNum = 0;
let sPaletteNum = 0;
// 1:1 decomp `menu.c:63-64` — OW window IDs (set by InitStandardTextBoxWindows;
// consumed by the start menu / map-name popup in later waves).
let sStartMenuWindowId = WINDOW_NONE;
let sMapNamePopupWindowId = WINDOW_NONE;
void sStartMenuWindowId; void sMapNamePopupWindowId; // (read in V4)

/** 1:1 decomp `menu.c:84 sStandardTextBox_WindowTemplates[]`: the standard OW
 *  dialog box (BG0, (2,15), 27×4, palette 15, baseBlock 0x194) + end DUMMY. */
const sStandardTextBox_WindowTemplates: readonly WindowTemplate[] = [
  { bg: 0, tilemapLeft: 2, tilemapTop: 15, width: 27, height: 4, paletteNum: 15, baseBlock: 0x194 },
  DUMMY_WIN_TEMPLATE,
];

/** 1:1 decomp `menu.c:98 sYesNo_WindowTemplates` (BG0, (21,9), 5×4, palette 15,
 *  baseBlock 0x125). Consumed by CreateYesNoMenu* (wave 4). */
export const sYesNo_WindowTemplates: WindowTemplate =
  { bg: 0, tilemapLeft: 21, tilemapTop: 9, width: 5, height: 4, paletteNum: 15, baseBlock: 0x125 };
void sYesNo_WindowTemplates;

/** 1:1 decomp `menu.c:75 gStandardMenuPalette[] = INCGFX_U16("graphics/interface/std_menu.pal")`.
 *  Compiled data → resolved from the assetCache (engine mechanism for INCGFX).
 *  Preloaded by `preloadStdMenuPalette` (asset bridge). */
function gStandardMenuPalette(): Uint16Array {
  return (getAsset('gStandardMenuPalette') as Uint16Array | undefined) ?? new Uint16Array(16);
}

// ─── Init textbox windows (menu.c:143-161) ───────────────────────────────────

/** 1:1 decomp `menu.c:143 InitStandardTextBoxWindows(void)`. */
export function InitStandardTextBoxWindows(): void {
  InitWindows(sStandardTextBox_WindowTemplates);
  sStartMenuWindowId = WINDOW_NONE;
  sMapNamePopupWindowId = WINDOW_NONE;
}

/** 1:1 decomp `menu.c:150 FreeAllOverworldWindowBuffers(void)`. */
export function FreeAllOverworldWindowBuffers(): void {
  FreeAllWindowBuffers();
}

/** 1:1 decomp `menu.c:155 InitTextBoxGfxAndPrinters(void)`. */
export function InitTextBoxGfxAndPrinters(): void {
  ChangeBgX(0, 0, BG_COORD_SET);
  ChangeBgY(0, 0, BG_COORD_SET);
  DeactivateAllTextPrinters();
  LoadMessageBoxAndBorderGfx();
}

/** 1:1 decomp `menu.c:210 LoadMessageBoxAndBorderGfx(void)`. */
export function LoadMessageBoxAndBorderGfx(): void {
  LoadMessageBoxGfx(0, DLG_WINDOW_BASE_TILE_NUM, BG_PLTT_ID(DLG_WINDOW_PALETTE_NUM));
  LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, BG_PLTT_ID(STD_WINDOW_PALETTE_NUM));
}

/** 1:1 decomp `menu.c:457 DisplayItemMessageOnField(taskId, string, callback)` —
 *  THE « overworld object message » primitive (~43 decomp call sites: player_pc,
 *  decoration, item_use, shop, secret_base — until now re-inlined screen by
 *  screen, Phase C debt). Dialogue frame + animated message + continuation via
 *  DisplayMessageAndContinueTask (menu_helpers.c:124, ported). */
export function DisplayItemMessageOnField(
  taskId: number, str: string | Uint8Array, callback: (task: DecompTask) => void,
): void {
  LoadMessageBoxAndBorderGfx();
  DisplayMessageAndContinueTask(taskId, 0, DLG_WINDOW_BASE_TILE_NUM, DLG_WINDOW_PALETTE_NUM,
    FONT_NORMAL, GetPlayerTextSpeedDelay(), str, callback);
  CopyWindowToVram(0, COPYWIN_FULL);
}

// ─── Draw / Clear frame (menu.c:216-422) ─────────────────────────────────────

/** 1:1 decomp `menu.c:216 DrawDialogueFrame(u8 windowId, bool8 copyToVram)`. */
export function DrawDialogueFrame(windowId: number, copyToVram: boolean): void {
  CallWindowFunction(windowId, WindowFunc_DrawDialogueFrame);
  FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
  PutWindowTilemap(windowId);
  if (copyToVram === true)
    CopyWindowToVram(windowId, COPYWIN_FULL);
}

/** 1:1 decomp `menu.c:225 DrawStdWindowFrame(u8 windowId, bool8 copyToVram)`. */
export function DrawStdWindowFrame(windowId: number, copyToVram: boolean): void {
  CallWindowFunction(windowId, WindowFunc_DrawStandardFrame);
  FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
  PutWindowTilemap(windowId);
  if (copyToVram === true)
    CopyWindowToVram(windowId, COPYWIN_FULL);
}

/** 1:1 decomp `menu.c:234 ClearDialogWindowAndFrame(u8 windowId, bool8 copyToVram)`. */
export function ClearDialogWindowAndFrame(windowId: number, copyToVram: boolean): void {
  CallWindowFunction(windowId, WindowFunc_ClearDialogWindowAndFrame);
  FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
  ClearWindowTilemap(windowId);
  if (copyToVram === true)
    CopyWindowToVram(windowId, COPYWIN_FULL);
}

/** 1:1 decomp `menu.c:243 ClearStdWindowAndFrame(u8 windowId, bool8 copyToVram)`. */
export function ClearStdWindowAndFrame(windowId: number, copyToVram: boolean): void {
  CallWindowFunction(windowId, WindowFunc_ClearStdWindowAndFrame);
  FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
  ClearWindowTilemap(windowId);
  if (copyToVram === true)
    CopyWindowToVram(windowId, COPYWIN_FULL);
}

/** 1:1 decomp `menu.c:252 WindowFunc_DrawStandardFrame` (9 tiles: 4 corners + 4 edges). */
function WindowFunc_DrawStandardFrame(bg: number, tilemapLeft: number, tilemapTop: number, width: number, height: number, _paletteNum: number): void {
  FillBgTilemapBufferRect(bg, STD_WINDOW_BASE_TILE_NUM + 0, tilemapLeft - 1, tilemapTop - 1, 1, 1, STD_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, STD_WINDOW_BASE_TILE_NUM + 1, tilemapLeft, tilemapTop - 1, width, 1, STD_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, STD_WINDOW_BASE_TILE_NUM + 2, tilemapLeft + width, tilemapTop - 1, 1, 1, STD_WINDOW_PALETTE_NUM);
  for (let i = tilemapTop; i < tilemapTop + height; i++) {
    FillBgTilemapBufferRect(bg, STD_WINDOW_BASE_TILE_NUM + 3, tilemapLeft - 1, i, 1, 1, STD_WINDOW_PALETTE_NUM);
    FillBgTilemapBufferRect(bg, STD_WINDOW_BASE_TILE_NUM + 5, tilemapLeft + width, i, 1, 1, STD_WINDOW_PALETTE_NUM);
  }
  FillBgTilemapBufferRect(bg, STD_WINDOW_BASE_TILE_NUM + 6, tilemapLeft - 1, tilemapTop + height, 1, 1, STD_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, STD_WINDOW_BASE_TILE_NUM + 7, tilemapLeft, tilemapTop + height, width, 1, STD_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, STD_WINDOW_BASE_TILE_NUM + 8, tilemapLeft + width, tilemapTop + height, 1, 1, STD_WINDOW_PALETTE_NUM);
}

/** 1:1 decomp `menu.c:319 WindowFunc_DrawDialogueFrame` (dialog border, top+bottom v-flipped). */
function WindowFunc_DrawDialogueFrame(bg: number, tilemapLeft: number, tilemapTop: number, width: number, height: number, _paletteNum: number): void {
  FillBgTilemapBufferRect(bg, DLG_WINDOW_BASE_TILE_NUM + 1, tilemapLeft - 2, tilemapTop - 1, 1, 1, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, DLG_WINDOW_BASE_TILE_NUM + 3, tilemapLeft - 1, tilemapTop - 1, 1, 1, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, DLG_WINDOW_BASE_TILE_NUM + 4, tilemapLeft, tilemapTop - 1, width - 1, 1, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, DLG_WINDOW_BASE_TILE_NUM + 5, tilemapLeft + width - 1, tilemapTop - 1, 1, 1, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, DLG_WINDOW_BASE_TILE_NUM + 6, tilemapLeft + width, tilemapTop - 1, 1, 1, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, DLG_WINDOW_BASE_TILE_NUM + 7, tilemapLeft - 2, tilemapTop, 1, 5, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, DLG_WINDOW_BASE_TILE_NUM + 9, tilemapLeft - 1, tilemapTop, width + 1, 5, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, DLG_WINDOW_BASE_TILE_NUM + 10, tilemapLeft + width, tilemapTop, 1, 5, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, BG_TILE_V_FLIP(DLG_WINDOW_BASE_TILE_NUM + 1), tilemapLeft - 2, tilemapTop + height, 1, 1, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, BG_TILE_V_FLIP(DLG_WINDOW_BASE_TILE_NUM + 3), tilemapLeft - 1, tilemapTop + height, 1, 1, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, BG_TILE_V_FLIP(DLG_WINDOW_BASE_TILE_NUM + 4), tilemapLeft, tilemapTop + height, width - 1, 1, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, BG_TILE_V_FLIP(DLG_WINDOW_BASE_TILE_NUM + 5), tilemapLeft + width - 1, tilemapTop + height, 1, 1, DLG_WINDOW_PALETTE_NUM);
  FillBgTilemapBufferRect(bg, BG_TILE_V_FLIP(DLG_WINDOW_BASE_TILE_NUM + 6), tilemapLeft + width, tilemapTop + height, 1, 1, DLG_WINDOW_PALETTE_NUM);
}

/** 1:1 decomp `menu.c:414 WindowFunc_ClearStdWindowAndFrame`. */
function WindowFunc_ClearStdWindowAndFrame(bg: number, tilemapLeft: number, tilemapTop: number, width: number, height: number, _paletteNum: number): void {
  FillBgTilemapBufferRect(bg, 0, tilemapLeft - 1, tilemapTop - 1, width + 2, height + 2, STD_WINDOW_PALETTE_NUM);
}

/** 1:1 decomp `menu.c:419 WindowFunc_ClearDialogWindowAndFrame`. */
function WindowFunc_ClearDialogWindowAndFrame(bg: number, tilemapLeft: number, tilemapTop: number, width: number, height: number, _paletteNum: number): void {
  FillBgTilemapBufferRect(bg, 0, tilemapLeft - 3, tilemapTop - 1, width + 6, height + 2, STD_WINDOW_PALETTE_NUM);
}

// ─── Custom tile/palette variants (menu.c:424-432, 555-782) ──────────────────

/** 1:1 decomp `menu.c:424 SetStandardWindowBorderStyle(u8 windowId, bool8 copyToVram)`. */
export function SetStandardWindowBorderStyle(windowId: number, copyToVram: boolean): void {
  DrawStdFrameWithCustomTileAndPalette(windowId, copyToVram, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM);
}

/** 1:1 decomp `menu.c:429 LoadMessageBoxAndFrameGfx(u8 windowId, bool8 copyToVram)`. */
export function LoadMessageBoxAndFrameGfx(windowId: number, copyToVram: boolean): void {
  LoadMessageBoxGfx(windowId, DLG_WINDOW_BASE_TILE_NUM, BG_PLTT_ID(DLG_WINDOW_PALETTE_NUM));
  DrawDialogFrameWithCustomTileAndPalette(windowId, copyToVram, DLG_WINDOW_BASE_TILE_NUM, DLG_WINDOW_PALETTE_NUM);
}

/** 1:1 decomp `menu.c:555 DrawDialogFrameWithCustomTileAndPalette`. */
export function DrawDialogFrameWithCustomTileAndPalette(windowId: number, copyToVram: boolean, tileNum: number, paletteNum: number): void {
  sTileNum = tileNum;
  sPaletteNum = paletteNum;
  CallWindowFunction(windowId, WindowFunc_DrawDialogFrameWithCustomTileAndPalette);
  FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
  PutWindowTilemap(windowId);
  if (copyToVram === true)
    CopyWindowToVram(windowId, COPYWIN_FULL);
}

/** 1:1 decomp `menu.c:566 DrawDialogFrameWithCustomTile` (UNUSED). */
function DrawDialogFrameWithCustomTile(windowId: number, copyToVram: boolean, tileNum: number): void {
  sTileNum = tileNum;
  sPaletteNum = GetWindowAttribute(windowId, WINDOW_PALETTE_NUM);
  CallWindowFunction(windowId, WindowFunc_DrawDialogFrameWithCustomTileAndPalette);
  FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
  PutWindowTilemap(windowId);
  if (copyToVram === true)
    CopyWindowToVram(windowId, COPYWIN_FULL);
}
void DrawDialogFrameWithCustomTile;

/** 1:1 decomp `menu.c:577 WindowFunc_DrawDialogFrameWithCustomTileAndPalette`. */
function WindowFunc_DrawDialogFrameWithCustomTileAndPalette(bg: number, tilemapLeft: number, tilemapTop: number, width: number, height: number, _paletteNum: number): void {
  FillBgTilemapBufferRect(bg, sTileNum + 1, tilemapLeft - 2, tilemapTop - 1, 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 3, tilemapLeft - 1, tilemapTop - 1, 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 4, tilemapLeft, tilemapTop - 1, width - 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 5, tilemapLeft + width - 1, tilemapTop - 1, 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 6, tilemapLeft + width, tilemapTop - 1, 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 7, tilemapLeft - 2, tilemapTop, 1, 5, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 9, tilemapLeft - 1, tilemapTop, width + 1, 5, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 10, tilemapLeft + width, tilemapTop, 1, 5, sPaletteNum);
  FillBgTilemapBufferRect(bg, BG_TILE_V_FLIP(sTileNum + 1), tilemapLeft - 2, tilemapTop + height, 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, BG_TILE_V_FLIP(sTileNum + 3), tilemapLeft - 1, tilemapTop + height, 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, BG_TILE_V_FLIP(sTileNum + 4), tilemapLeft, tilemapTop + height, width - 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, BG_TILE_V_FLIP(sTileNum + 5), tilemapLeft + width - 1, tilemapTop + height, 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, BG_TILE_V_FLIP(sTileNum + 6), tilemapLeft + width, tilemapTop + height, 1, 1, sPaletteNum);
}

/** 1:1 decomp `menu.c:672 ClearDialogWindowAndFrameToTransparent`. */
export function ClearDialogWindowAndFrameToTransparent(windowId: number, copyToVram: boolean): void {
  CallWindowFunction(windowId, WindowFunc_ClearDialogWindowAndFrameNullPalette);
  FillWindowPixelBuffer(windowId, PIXEL_FILL(0));
  ClearWindowTilemap(windowId);
  if (copyToVram === true)
    CopyWindowToVram(windowId, COPYWIN_FULL);
}

/** 1:1 decomp `menu.c:682 WindowFunc_ClearDialogWindowAndFrameNullPalette` (palette 0). */
function WindowFunc_ClearDialogWindowAndFrameNullPalette(bg: number, tilemapLeft: number, tilemapTop: number, width: number, height: number, _paletteNum: number): void {
  FillBgTilemapBufferRect(bg, 0, tilemapLeft - 3, tilemapTop - 1, width + 6, height + 2, 0);
}

/** 1:1 decomp `menu.c:687 DrawStdFrameWithCustomTileAndPalette`. */
export function DrawStdFrameWithCustomTileAndPalette(windowId: number, copyToVram: boolean, baseTileNum: number, paletteNum: number): void {
  sTileNum = baseTileNum;
  sPaletteNum = paletteNum;
  CallWindowFunction(windowId, WindowFunc_DrawStdFrameWithCustomTileAndPalette);
  FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
  PutWindowTilemap(windowId);
  if (copyToVram === true)
    CopyWindowToVram(windowId, COPYWIN_FULL);
}

/** 1:1 decomp `menu.c:699 DrawStdFrameWithCustomTile` (UNUSED). */
function DrawStdFrameWithCustomTile(windowId: number, copyToVram: boolean, baseTileNum: number): void {
  sTileNum = baseTileNum;
  sPaletteNum = GetWindowAttribute(windowId, WINDOW_PALETTE_NUM);
  CallWindowFunction(windowId, WindowFunc_DrawStdFrameWithCustomTileAndPalette);
  FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
  PutWindowTilemap(windowId);
  if (copyToVram === true)
    CopyWindowToVram(windowId, COPYWIN_FULL);
}
void DrawStdFrameWithCustomTile;

/** 1:1 decomp `menu.c:710 WindowFunc_DrawStdFrameWithCustomTileAndPalette`. */
function WindowFunc_DrawStdFrameWithCustomTileAndPalette(bg: number, tilemapLeft: number, tilemapTop: number, width: number, height: number, _paletteNum: number): void {
  FillBgTilemapBufferRect(bg, sTileNum + 0, tilemapLeft - 1, tilemapTop - 1, 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 1, tilemapLeft, tilemapTop - 1, width, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 2, tilemapLeft + width, tilemapTop - 1, 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 3, tilemapLeft - 1, tilemapTop, 1, height, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 5, tilemapLeft + width, tilemapTop, 1, height, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 6, tilemapLeft - 1, tilemapTop + height, 1, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 7, tilemapLeft, tilemapTop + height, width, 1, sPaletteNum);
  FillBgTilemapBufferRect(bg, sTileNum + 8, tilemapLeft + width, tilemapTop + height, 1, 1, sPaletteNum);
}

/** 1:1 decomp `menu.c:770 ClearStdWindowAndFrameToTransparent`. */
export function ClearStdWindowAndFrameToTransparent(windowId: number, copyToVram: boolean): void {
  CallWindowFunction(windowId, WindowFunc_ClearStdWindowAndFrameToTransparent);
  FillWindowPixelBuffer(windowId, PIXEL_FILL(0));
  ClearWindowTilemap(windowId);
  if (copyToVram === true)
    CopyWindowToVram(windowId, COPYWIN_FULL);
}

/** 1:1 decomp `menu.c:779 WindowFunc_ClearStdWindowAndFrameToTransparent` (palette 0). */
function WindowFunc_ClearStdWindowAndFrameToTransparent(bg: number, tilemapLeft: number, tilemapTop: number, width: number, height: number, _paletteNum: number): void {
  FillBgTilemapBufferRect(bg, 0, tilemapLeft - 1, tilemapTop - 1, width + 2, height + 2, 0);
}

// ─── Palette std menu (menu.c:435-455) ───────────────────────────────────────

/** 1:1 decomp `menu.c:435 Menu_LoadStdPal(void)`. */
export function Menu_LoadStdPal(): void {
  LoadPalette('gStandardMenuPalette', BG_PLTT_ID(STD_WINDOW_PALETTE_NUM), STD_WINDOW_PALETTE_SIZE);
}

/** 1:1 decomp `menu.c:440 Menu_LoadStdPalAt(u16 offset)`. */
export function Menu_LoadStdPalAt(offset: number): void {
  LoadPalette('gStandardMenuPalette', offset, STD_WINDOW_PALETTE_SIZE);
}

/** 1:1 decomp `menu.c:445 Menu_GetStdPal(void)` (UNUSED). */
function Menu_GetStdPal(): Uint16Array {
  return gStandardMenuPalette();
}
void Menu_GetStdPal;

/** 1:1 decomp `menu.c:450 Menu_GetStdPalColor(u8 colorNum)` (UNUSED). */
function Menu_GetStdPalColor(colorNum: number): number {
  if (colorNum > 15) colorNum = 0;
  return gStandardMenuPalette()[colorNum] ?? 0;
}
void Menu_GetStdPalColor;

// ─── Asset bridge (outside the decomp) ────────────────────────────────────────────────

/** Preloads `graphics/interface/std_menu.pal` into the assetCache under the symbol
 *  `gStandardMenuPalette` (resolved by Menu_LoadStdPal* via LoadPalette). Call
 *  at OW boot. Idempotent. */
export async function preloadStdMenuPalette(): Promise<void> {
  if (getAsset('gStandardMenuPalette')) return;
  const { loadGbaPal } = await import('../harness/gba/png-loader');
  const { assetCache } = await import('../harness/runtime/decomp-globals');
  try {
    const pal = await loadGbaPal('/decomp/em/interface/std_menu.pal');
    assetCache.set('gStandardMenuPalette', pal);
  } catch (e) {
    console.warn('[menu] std_menu.pal load failed:', e);
  }
}

// ─── WAVE 4: generic Menu system (cursor) + YesNo (menu.c) ──────────────────
// `sMenu` (struct Menu, menu.c:36) + InitMenu*/Menu_MoveCursor*/Menu_ProcessInput*
// + the YES/NO menu. Relocated from `gba-window-system`/`gba-menu-system`
// (simplified version `menuCursorPos`/`menuNumItems`) to the 1:1 decomp home file,
// RAISED to the real `sMenu` (min/maxCursorPos, wrap-around, APressMuted). HW (input
// `JOY_NEW`/`JOY_REPEAT`, FillWindowPixelRect, AddTextPrinter) provided by engine.

/** 1:1 `bg.h DPAD_ANY` = sum of the 4 directions. */
const DPAD_ANY = DPAD_UP | DPAD_DOWN | DPAD_LEFT | DPAD_RIGHT;

/** 1:1 decomp `menu.c:945 gText_SelectorArrow3 = _("▶")` — cursor glyph. */
const gText_SelectorArrow3 = '▶';

/** 1:1 decomp `struct Menu` (menu.c:36) — state of the current menu (singleton `sMenu`). */
interface Menu {
  left: number;
  top: number;
  cursorPos: number;
  minCursorPos: number;
  maxCursorPos: number;
  windowId: number;
  fontId: number;
  optionWidth: number;
  optionHeight: number;
  columns: number;
  rows: number;
  APressMuted: boolean;
}

/** 1:1 decomp `static EWRAM_DATA struct Menu sMenu = {0}` (menu.c:65). */
const sMenu: Menu = {
  left: 0, top: 0, cursorPos: 0, minCursorPos: 0, maxCursorPos: 0,
  windowId: 0, fontId: 0, optionWidth: 0, optionHeight: 0, columns: 0, rows: 0, APressMuted: false,
};

// ─── Cursor + Init (menu.c:902-978, 1557-1584) ──────────────────────────────

/** 1:1 decomp `menu.c:902 InitMenu` (static). */
function InitMenu(windowId: number, fontId: number, left: number, top: number, cursorHeight: number, numChoices: number, initialCursorPos: number, muteAPress: boolean): number {
  sMenu.left = left;
  sMenu.top = top;
  sMenu.minCursorPos = 0;
  sMenu.maxCursorPos = numChoices - 1;
  sMenu.windowId = windowId;
  sMenu.fontId = fontId;
  sMenu.optionHeight = cursorHeight;
  sMenu.APressMuted = muteAPress;

  const pos = initialCursorPos;
  if (pos < 0 || pos > sMenu.maxCursorPos)
    sMenu.cursorPos = 0;
  else
    sMenu.cursorPos = pos;

  Menu_MoveCursor(0);
  return sMenu.cursorPos;
}

/** 1:1 decomp `menu.c:927 InitMenuNormal`. */
export function InitMenuNormal(windowId: number, fontId: number, left: number, top: number, cursorHeight: number, numChoices: number, initialCursorPos: number): number {
  return InitMenu(windowId, fontId, left, top, cursorHeight, numChoices, initialCursorPos, false);
}

/** 1:1 decomp `menu.c:938 RedrawMenuCursor`: erases the old cursor (FillWindowPixelRect
 *  PIXEL_FILL(1)) + redraws `gText_SelectorArrow3` at the new position. */
export function RedrawMenuCursor(oldPos: number, newPos: number): void {
  const width = GetMenuCursorDimensionByFont(sMenu.fontId, 0);
  const height = GetMenuCursorDimensionByFont(sMenu.fontId, 1);
  FillWindowPixelRect(sMenu.windowId, PIXEL_FILL(1), sMenu.left, sMenu.optionHeight * oldPos + sMenu.top, width, height);
  AddTextPrinterParameterized(sMenu.windowId, sMenu.fontId, gText_SelectorArrow3, sMenu.left, sMenu.optionHeight * newPos + sMenu.top, 0, null);
}

/** 1:1 decomp `menu.c:948 Menu_MoveCursor` (wrap-around). */
export function Menu_MoveCursor(cursorDelta: number): number {
  const oldPos = sMenu.cursorPos;
  const newPos = sMenu.cursorPos + cursorDelta;
  if (newPos < sMenu.minCursorPos)
    sMenu.cursorPos = sMenu.maxCursorPos;
  else if (newPos > sMenu.maxCursorPos)
    sMenu.cursorPos = sMenu.minCursorPos;
  else
    sMenu.cursorPos += cursorDelta;
  RedrawMenuCursor(oldPos, sMenu.cursorPos);
  return sMenu.cursorPos;
}

/** 1:1 decomp `menu.c:964 Menu_MoveCursorNoWrapAround` (clamp). */
export function Menu_MoveCursorNoWrapAround(cursorDelta: number): number {
  const oldPos = sMenu.cursorPos;
  const newPos = sMenu.cursorPos + cursorDelta;
  if (newPos < sMenu.minCursorPos)
    sMenu.cursorPos = sMenu.minCursorPos;
  else if (newPos > sMenu.maxCursorPos)
    sMenu.cursorPos = sMenu.maxCursorPos;
  else
    sMenu.cursorPos += cursorDelta;
  RedrawMenuCursor(oldPos, sMenu.cursorPos);
  return sMenu.cursorPos;
}

/** 1:1 decomp `menu.c:980 Menu_GetCursorPos`. */
export function Menu_GetCursorPos(): number {
  return sMenu.cursorPos;
}

/** 1:1 decomp `menu.c:985 Menu_ProcessInput` (wrap-around, JOY_NEW). */
export function Menu_ProcessInput(): number {
  if (JOY_NEW(A_BUTTON)) {
    if (!sMenu.APressMuted) PlaySE(SE_SELECT);
    return sMenu.cursorPos;
  } else if (JOY_NEW(B_BUTTON)) {
    return MENU_B_PRESSED;
  } else if (JOY_NEW(DPAD_UP)) {
    PlaySE(SE_SELECT);
    Menu_MoveCursor(-1);
    return MENU_NOTHING_CHOSEN;
  } else if (JOY_NEW(DPAD_DOWN)) {
    PlaySE(SE_SELECT);
    Menu_MoveCursor(1);
    return MENU_NOTHING_CHOSEN;
  }
  return MENU_NOTHING_CHOSEN;
}

/** 1:1 decomp `menu.c:1013 Menu_ProcessInputNoWrap` (clamp, sound only if it moves). */
export function Menu_ProcessInputNoWrap(): number {
  const oldPos = sMenu.cursorPos;
  if (JOY_NEW(A_BUTTON)) {
    if (!sMenu.APressMuted) PlaySE(SE_SELECT);
    return sMenu.cursorPos;
  } else if (JOY_NEW(B_BUTTON)) {
    return MENU_B_PRESSED;
  } else if (JOY_NEW(DPAD_UP)) {
    if (oldPos !== Menu_MoveCursorNoWrapAround(-1)) PlaySE(SE_SELECT);
    return MENU_NOTHING_CHOSEN;
  } else if (JOY_NEW(DPAD_DOWN)) {
    if (oldPos !== Menu_MoveCursorNoWrapAround(1)) PlaySE(SE_SELECT);
    return MENU_NOTHING_CHOSEN;
  }
  return MENU_NOTHING_CHOSEN;
}

/** 1:1 decomp `menu.c:1043 ProcessMenuInput_other` (wrap, JOY_REPEAT). */
export function ProcessMenuInput_other(): number {
  if (JOY_NEW(A_BUTTON)) {
    if (!sMenu.APressMuted) PlaySE(SE_SELECT);
    return sMenu.cursorPos;
  } else if (JOY_NEW(B_BUTTON)) {
    return MENU_B_PRESSED;
  } else if (JOY_REPEAT(DPAD_ANY) === DPAD_UP) {
    PlaySE(SE_SELECT);
    Menu_MoveCursor(-1);
    return MENU_NOTHING_CHOSEN;
  } else if (JOY_REPEAT(DPAD_ANY) === DPAD_DOWN) {
    PlaySE(SE_SELECT);
    Menu_MoveCursor(1);
    return MENU_NOTHING_CHOSEN;
  }
  return MENU_NOTHING_CHOSEN;
}

/** 1:1 decomp `menu.c:1071 Menu_ProcessInputNoWrapAround_other` (clamp, JOY_REPEAT). */
export function Menu_ProcessInputNoWrapAround_other(): number {
  const oldPos = sMenu.cursorPos;
  if (JOY_NEW(A_BUTTON)) {
    if (!sMenu.APressMuted) PlaySE(SE_SELECT);
    return sMenu.cursorPos;
  } else if (JOY_NEW(B_BUTTON)) {
    return MENU_B_PRESSED;
  } else if (JOY_REPEAT(DPAD_ANY) === DPAD_UP) {
    if (oldPos !== Menu_MoveCursorNoWrapAround(-1)) PlaySE(SE_SELECT);
    return MENU_NOTHING_CHOSEN;
  } else if (JOY_REPEAT(DPAD_ANY) === DPAD_DOWN) {
    if (oldPos !== Menu_MoveCursorNoWrapAround(1)) PlaySE(SE_SELECT);
    return MENU_NOTHING_CHOSEN;
  }
  return MENU_NOTHING_CHOSEN;
}

/** 1:1 decomp `menu.c:1557 InitMenuInUpperLeftCorner`. */
export function InitMenuInUpperLeftCorner(windowId: number, itemCount: number, initialCursorPos: number, APressMuted: boolean): number {
  sMenu.left = 0;
  sMenu.top = 1;
  sMenu.minCursorPos = 0;
  sMenu.maxCursorPos = itemCount - 1;
  sMenu.windowId = windowId;
  sMenu.fontId = FONT_NORMAL;
  sMenu.optionHeight = 16;
  sMenu.APressMuted = APressMuted;

  const pos = initialCursorPos;
  if (pos < 0 || pos > sMenu.maxCursorPos)
    sMenu.cursorPos = 0;
  else
    sMenu.cursorPos = pos;

  return Menu_MoveCursor(0);
}

/** 1:1 decomp `menu.c:1581 InitMenuInUpperLeftCornerNormal`. */
export function InitMenuInUpperLeftCornerNormal(windowId: number, itemCount: number, initialCursorPos: number): number {
  return InitMenuInUpperLeftCorner(windowId, itemCount, initialCursorPos, false);
}

// ─── YES/NO menu (menu.c:464-471, 1179-1223, 1623-1646) ─────────────────────

// ⚠️ TRANSITIONAL ENGINE glue: the decomp inits `static u8 sYesNoWindowId = 0`
// (menu.c:68) and gates menu creation via the TASK STATES of start_menu.c.
// Our `start-menu.ts` (NOT yet mirrored) gates on `GetYesNoWindowId() < 0`
// (start-menu.ts:856/901) → we keep the engine SENTINEL `-1` (= "no
// window") at init + reset in EraseYesNoWindow, until start_menu.c
// is ported 1:1 (engine window IDs are monotonic ≥ 0, so -1 = free).
let sYesNoWindowId = -1;

/** 1:1 decomp `menu.c:1623 CreateYesNoMenu(window, baseTileNum, paletteNum, initialCursorPos)`. */
export function CreateYesNoMenu(window: WindowTemplate, baseTileNum: number, paletteNum: number, initialCursorPos: number): void {
  sYesNoWindowId = AddWindow(window);
  DrawStdFrameWithCustomTileAndPalette(sYesNoWindowId, true, baseTileNum, paletteNum);

  AddTextPrinter(
    {
      str: getString('gText_YesNo'), windowId: sYesNoWindowId, fontId: FONT_NORMAL,
      x: 8, y: 1, letterSpacing: 0, lineSpacing: 0,
      fgColor: GetFontAttribute(FONT_NORMAL, FONTATTR_COLOR_FOREGROUND),
      bgColor: GetFontAttribute(FONT_NORMAL, FONTATTR_COLOR_BACKGROUND),
      shadowColor: GetFontAttribute(FONT_NORMAL, FONTATTR_COLOR_SHADOW),
    },
    TEXT_SKIP_DRAW, null,
  );
  InitMenuInUpperLeftCornerNormal(sYesNoWindowId, 2, initialCursorPos);
}

/** 1:1 decomp `menu.c:1180 CreateYesNoMenuAtPos` (static — parameterized position). */
function CreateYesNoMenuAtPos(window: WindowTemplate, fontId: number, left: number, top: number, baseTileNum: number, paletteNum: number, initialCursorPos: number): void {
  sYesNoWindowId = AddWindow(window);
  DrawStdFrameWithCustomTileAndPalette(sYesNoWindowId, true, baseTileNum, paletteNum);

  AddTextPrinter(
    {
      str: getString('gText_YesNo'), windowId: sYesNoWindowId, fontId,
      x: GetFontAttribute(fontId, FONTATTR_MAX_LETTER_WIDTH) + left, y: top,
      letterSpacing: GetFontAttribute(fontId, FONTATTR_LETTER_SPACING),
      lineSpacing: GetFontAttribute(fontId, FONTATTR_LINE_SPACING),
      fgColor: GetFontAttribute(fontId, FONTATTR_COLOR_FOREGROUND),
      bgColor: GetFontAttribute(fontId, FONTATTR_COLOR_BACKGROUND),
      shadowColor: GetFontAttribute(fontId, FONTATTR_COLOR_SHADOW),
    },
    TEXT_SKIP_DRAW, null,
  );
  InitMenuNormal(sYesNoWindowId, fontId, left, top, GetFontAttribute(fontId, FONTATTR_MAX_LETTER_HEIGHT), 2, initialCursorPos);
}

/** 1:1 decomp `menu.c:1206 CreateYesNoMenuInTopLeft` (UNUSED). */
function CreateYesNoMenuInTopLeft(window: WindowTemplate, fontId: number, baseTileNum: number, paletteNum: number): void {
  CreateYesNoMenuAtPos(window, fontId, 0, 1, baseTileNum, paletteNum, 0);
}
void CreateYesNoMenuInTopLeft;

/** 1:1 decomp `menu.c:464 DisplayYesNoMenuDefaultYes`. */
export function DisplayYesNoMenuDefaultYes(): void {
  CreateYesNoMenu(sYesNo_WindowTemplates, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM, 0);
}

/** 1:1 decomp `menu.c:469 DisplayYesNoMenuWithDefault`. */
export function DisplayYesNoMenuWithDefault(initialCursorPos: number): void {
  CreateYesNoMenu(sYesNo_WindowTemplates, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM, initialCursorPos);
}

/** 1:1 decomp `menu.c:1211 Menu_ProcessInputNoWrapClearOnChoose`: selection + Erase. */
export function Menu_ProcessInputNoWrapClearOnChoose(): number {
  const result = Menu_ProcessInputNoWrap();
  if (result !== MENU_NOTHING_CHOSEN)
    EraseYesNoWindow();
  return result;
}

/** 1:1 decomp `menu.c:1219 EraseYesNoWindow` (2 lines). The final `sYesNoWindowId = -1`
 *  = ENGINE glue (cf. sYesNoWindowId): re-arms the sentinel so that the
 *  unported start-menu can re-create the YesNo on the next save. To remove
 *  once start_menu.c is mirrored (gating by task-state, not by `< 0`). */
export function EraseYesNoWindow(): void {
  ClearStdWindowAndFrameToTransparent(sYesNoWindowId, true);
  RemoveWindow(sYesNoWindowId);
  sYesNoWindowId = -1;
}

/** Helper (outside the decomp, kept for the engine callers): ID of the YES/NO window. */
export function GetYesNoWindowId(): number {
  return sYesNoWindowId;
}

// ─── WAVE 4-bis: MenuAction printers + grid cursor (menu.c) ─────────────────
// Generic primitives for drawing lists/grids of menu actions +
// navigating a grid. ADDITIVE (no engine equivalent). HW = AddTextPrinter*
// / FillWindowPixelRect / CopyWindowToVram engine. Consumed by start_menu.c /
// option_menu.c / others as their ports go in.

/** 1:1 decomp `struct MenuAction` (menu.h): `{ const u8 *text; union {…} func; }`.
 *  The printers use ONLY `.text`; `func` (dispatch) typed loosely. */
export interface MenuAction {
  text: string | Uint8Array;
  func?: unknown;
}

/** 1:1 decomp `menu.c:1101 PrintMenuActionTextsAtPos`. */
export function PrintMenuActionTextsAtPos(windowId: number, fontId: number, left: number, top: number, lineHeight: number, itemCount: number, menuActions: readonly MenuAction[]): void {
  for (let i = 0; i < itemCount; i++)
    AddTextPrinterParameterized(windowId, fontId, menuActions[i].text, left, (lineHeight * i) + top, TEXT_SKIP_DRAW, null);
  CopyWindowToVram(windowId, COPYWIN_GFX);
}

/** 1:1 decomp `menu.c:1122 PrintMenuActionTexts` (by `actionIds` + letterSpacing). */
export function PrintMenuActionTexts(windowId: number, fontId: number, left: number, top: number, letterSpacing: number, lineHeight: number, itemCount: number, menuActions: readonly MenuAction[], actionIds: readonly number[]): void {
  for (let i = 0; i < itemCount; i++) {
    AddTextPrinter(
      {
        str: menuActions[actionIds[i]].text, windowId, fontId, x: left, y: (lineHeight * i) + top,
        letterSpacing, lineSpacing: GetFontAttribute(fontId, FONTATTR_LINE_SPACING),
        fgColor: GetFontAttribute(fontId, FONTATTR_COLOR_FOREGROUND),
        bgColor: GetFontAttribute(fontId, FONTATTR_COLOR_BACKGROUND),
        shadowColor: GetFontAttribute(fontId, FONTATTR_COLOR_SHADOW),
      },
      TEXT_SKIP_DRAW, null,
    );
  }
  CopyWindowToVram(windowId, COPYWIN_GFX);
}

/** 1:1 decomp `menu.c:1586 PrintMenuTable`. */
export function PrintMenuTable(windowId: number, itemCount: number, menuActions: readonly MenuAction[]): void {
  for (let i = 0; i < itemCount; i++)
    AddTextPrinterParameterized(windowId, 1, menuActions[i].text, 8, (i * 16) + 1, TEXT_SKIP_DRAW, null);
  CopyWindowToVram(windowId, COPYWIN_GFX);
}

/** 1:1 decomp `menu.c:1596 PrintMenuActionTextsInUpperLeftCorner` (by `actionIds`). */
export function PrintMenuActionTextsInUpperLeftCorner(windowId: number, itemCount: number, menuActions: readonly MenuAction[], actionIds: readonly number[]): void {
  for (let i = 0; i < itemCount; i++) {
    AddTextPrinter(
      {
        str: menuActions[actionIds[i]].text, windowId, fontId: FONT_NORMAL, x: 8, y: (i * 16) + 1,
        letterSpacing: 0, lineSpacing: 0,
        fgColor: GetFontAttribute(FONT_NORMAL, FONTATTR_COLOR_FOREGROUND),
        bgColor: GetFontAttribute(FONT_NORMAL, FONTATTR_COLOR_BACKGROUND),
        shadowColor: GetFontAttribute(FONT_NORMAL, FONTATTR_COLOR_SHADOW),
      },
      TEXT_SKIP_DRAW, null,
    );
  }
  CopyWindowToVram(windowId, COPYWIN_GFX);
}

/** 1:1 decomp `menu.c:1109 PrintMenuActionTextsWithSpacing` (static UNUSED — ported
 *  for file completeness; the 5 now lives here, menu.c:1959). */
function PrintMenuActionTextsWithSpacing(windowId: number, fontId: number, left: number, top: number, lineHeight: number, itemCount: number, menuActions: readonly MenuAction[], letterSpacing: number, lineSpacing: number): void {
  for (let i = 0; i < itemCount; i++)
    AddTextPrinterParameterized5(windowId, fontId, menuActions[i].text, left, (lineHeight * i) + top, TEXT_SKIP_DRAW, null, letterSpacing, lineSpacing);
  CopyWindowToVram(windowId, COPYWIN_GFX);
}
void PrintMenuActionTextsWithSpacing;  // UNUSED 1:1 (dead reference kept on purpose, no export)

/** 1:1 decomp `menu.c:1225 PrintMenuActionGridText` (static). */
function PrintMenuActionGridText(windowId: number, fontId: number, left: number, top: number, width: number, height: number, columns: number, rows: number, menuActions: readonly MenuAction[]): void {
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < columns; j++)
      AddTextPrinterParameterized(windowId, fontId, menuActions[(i * columns) + j].text, (width * j) + left, (height * i) + top, TEXT_SKIP_DRAW, null);
  CopyWindowToVram(windowId, COPYWIN_GFX);
}
void PrintMenuActionGridText;

/** 1:1 decomp `menu.c:1242 PrintMenuActionGrid` (by `actionIds`). */
export function PrintMenuActionGrid(windowId: number, fontId: number, left: number, top: number, optionWidth: number, horizontalCount: number, verticalCount: number, menuActions: readonly MenuAction[], actionIds: readonly number[]): void {
  for (let i = 0; i < verticalCount; i++) {
    for (let j = 0; j < horizontalCount; j++) {
      AddTextPrinter(
        {
          str: menuActions[actionIds[(horizontalCount * i) + j]].text, windowId, fontId,
          x: (optionWidth * j) + left, y: (GetFontAttribute(fontId, FONTATTR_MAX_LETTER_HEIGHT) * i) + top,
          letterSpacing: GetFontAttribute(fontId, FONTATTR_LETTER_SPACING),
          lineSpacing: GetFontAttribute(fontId, FONTATTR_LINE_SPACING),
          fgColor: GetFontAttribute(fontId, FONTATTR_COLOR_FOREGROUND),
          bgColor: GetFontAttribute(fontId, FONTATTR_COLOR_BACKGROUND),
          shadowColor: GetFontAttribute(fontId, FONTATTR_COLOR_SHADOW),
        },
        TEXT_SKIP_DRAW, null,
      );
    }
  }
  CopyWindowToVram(windowId, COPYWIN_GFX);
}

/** 1:1 decomp `menu.c:1648 PrintMenuGridTable`. */
export function PrintMenuGridTable(windowId: number, optionWidth: number, columns: number, rows: number, menuActions: readonly MenuAction[]): void {
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < columns; j++)
      AddTextPrinterParameterized(windowId, 1, menuActions[(i * columns) + j].text, (optionWidth * j) + 8, (i * 16) + 1, TEXT_SKIP_DRAW, null);
  CopyWindowToVram(windowId, COPYWIN_GFX);
}

// ─── Grid: init + cursor (menu.c:1278-1395, 1691) ────────────────────────────

/** 1:1 decomp `menu.c:1278 InitMenuGrid` (static). */
function InitMenuGrid(windowId: number, fontId: number, left: number, top: number, optionWidth: number, optionHeight: number, columns: number, rows: number, numChoices: number, cursorPos: number): number {
  sMenu.left = left;
  sMenu.top = top;
  sMenu.minCursorPos = 0;
  sMenu.maxCursorPos = numChoices - 1;
  sMenu.windowId = windowId;
  sMenu.fontId = fontId;
  sMenu.optionWidth = optionWidth;
  sMenu.optionHeight = optionHeight;
  sMenu.columns = columns;
  sMenu.rows = rows;

  const pos = cursorPos;
  if (pos < 0 || pos > sMenu.maxCursorPos)
    sMenu.cursorPos = 0;
  else
    sMenu.cursorPos = pos;

  ChangeMenuGridCursorPosition(MENU_CURSOR_DELTA_NONE, MENU_CURSOR_DELTA_NONE);
  return sMenu.cursorPos;
}
void InitMenuGrid;

/** 1:1 decomp `menu.c:1313 MoveMenuGridCursor` (static): erases the old cursor, draws the new one. */
function MoveMenuGridCursor(oldCursorPos: number, newCursorPos: number): void {
  const cursorWidth = GetMenuCursorDimensionByFont(sMenu.fontId, 0);
  const cursorHeight = GetMenuCursorDimensionByFont(sMenu.fontId, 1);

  let xPos = (oldCursorPos % sMenu.columns) * sMenu.optionWidth + sMenu.left;
  let yPos = Math.floor(oldCursorPos / sMenu.columns) * sMenu.optionHeight + sMenu.top;
  FillWindowPixelRect(sMenu.windowId, PIXEL_FILL(1), xPos, yPos, cursorWidth, cursorHeight);

  xPos = (newCursorPos % sMenu.columns) * sMenu.optionWidth + sMenu.left;
  yPos = Math.floor(newCursorPos / sMenu.columns) * sMenu.optionHeight + sMenu.top;
  AddTextPrinterParameterized(sMenu.windowId, sMenu.fontId, gText_SelectorArrow3, xPos, yPos, 0, null);
}

/** 1:1 decomp `menu.c:1327 ChangeMenuGridCursorPosition` (wrap per row/column). */
export function ChangeMenuGridCursorPosition(deltaX: number, deltaY: number): number {
  const oldPos = sMenu.cursorPos;

  if (deltaX !== 0) {
    if ((sMenu.cursorPos % sMenu.columns) + deltaX < 0)
      sMenu.cursorPos += sMenu.columns - 1;
    else if ((sMenu.cursorPos % sMenu.columns) + deltaX >= sMenu.columns)
      sMenu.cursorPos = Math.floor(sMenu.cursorPos / sMenu.columns) * sMenu.columns;
    else
      sMenu.cursorPos += deltaX;
  }

  if (deltaY !== 0) {
    if (Math.floor(sMenu.cursorPos / sMenu.columns) + deltaY < 0)
      sMenu.cursorPos += sMenu.columns * (sMenu.rows - 1);
    else if (Math.floor(sMenu.cursorPos / sMenu.columns) + deltaY >= sMenu.rows)
      sMenu.cursorPos -= sMenu.columns * (sMenu.rows - 1);
    else
      sMenu.cursorPos += (sMenu.columns * deltaY);
  }

  if (sMenu.cursorPos > sMenu.maxCursorPos) {
    sMenu.cursorPos = oldPos;
    return sMenu.cursorPos;
  } else {
    MoveMenuGridCursor(oldPos, sMenu.cursorPos);
    return sMenu.cursorPos;
  }
}

/** 1:1 decomp `menu.c:1363 ChangeGridMenuCursorPosition` (clamp, no wrap). */
export function ChangeGridMenuCursorPosition(deltaX: number, deltaY: number): number {
  const oldPos = sMenu.cursorPos;

  if (deltaX !== 0) {
    if (((sMenu.cursorPos % sMenu.columns) + deltaX >= 0) && ((sMenu.cursorPos % sMenu.columns) + deltaX < sMenu.columns))
      sMenu.cursorPos += deltaX;
  }

  if (deltaY !== 0) {
    if ((Math.floor(sMenu.cursorPos / sMenu.columns) + deltaY >= 0) && (Math.floor(sMenu.cursorPos / sMenu.columns) + deltaY < sMenu.rows))
      sMenu.cursorPos += (sMenu.columns * deltaY);
  }

  if (sMenu.cursorPos > sMenu.maxCursorPos) {
    sMenu.cursorPos = oldPos;
    return sMenu.cursorPos;
  } else {
    MoveMenuGridCursor(oldPos, sMenu.cursorPos);
    return sMenu.cursorPos;
  }
}

// `GetLRKeysPressed` (1:1 menu_helpers.c:252) as a DEFERRED import: a STATIC import
// of `menu_helpers` would force evaluation of its chain (mail-data → save/pokemon)
// DURING the init of the `menu.ts` foundational module (pulled in by the gba-*-system hubs) → breaks
// the ESM init order (boot without canvas). The dynamic import evaluates menu_helpers AFTER
// the sync phase of boot (as bag-menu/mail do), bindings ready. The grid
// input runs at runtime (well after resolution); before resolution, L/R is inactive.
let _GetLRKeysPressed: (() => number) | null = null;
void import('./menu_helpers').then((m) => { _GetLRKeysPressed = m.GetLRKeysPressed; });

/** 1:1 decomp `menu.c:1436 Menu_ProcessGridInput`. */
export function Menu_ProcessGridInput(): number {
  const oldPos = sMenu.cursorPos;
  if (JOY_NEW(A_BUTTON)) {
    PlaySE(SE_SELECT);
    return sMenu.cursorPos;
  } else if (JOY_NEW(B_BUTTON)) {
    return MENU_B_PRESSED;
  } else if (JOY_NEW(DPAD_UP)) {
    if (oldPos !== ChangeGridMenuCursorPosition(0, -1)) PlaySE(SE_SELECT);
    return MENU_NOTHING_CHOSEN;
  } else if (JOY_NEW(DPAD_DOWN)) {
    if (oldPos !== ChangeGridMenuCursorPosition(0, 1)) PlaySE(SE_SELECT);
    return MENU_NOTHING_CHOSEN;
  } else if (JOY_NEW(DPAD_LEFT) || _GetLRKeysPressed?.() === MENU_L_PRESSED) {
    if (oldPos !== ChangeGridMenuCursorPosition(-1, 0)) PlaySE(SE_SELECT);
    return MENU_NOTHING_CHOSEN;
  } else if (JOY_NEW(DPAD_RIGHT) || _GetLRKeysPressed?.() === MENU_R_PRESSED) {
    if (oldPos !== ChangeGridMenuCursorPosition(1, 0)) PlaySE(SE_SELECT);
    return MENU_NOTHING_CHOSEN;
  }
  return MENU_NOTHING_CHOSEN;
}

/** 1:1 decomp `menu.c:1691 InitMenuActionGrid`. */
export function InitMenuActionGrid(windowId: number, optionWidth: number, columns: number, rows: number, initialCursorPos: number): number {
  sMenu.left = 0;
  sMenu.top = 1;
  sMenu.minCursorPos = 0;
  sMenu.maxCursorPos = (columns * rows) - 1;
  sMenu.windowId = windowId;
  sMenu.fontId = FONT_NORMAL;
  sMenu.optionWidth = optionWidth;
  sMenu.optionHeight = 16;
  sMenu.columns = columns;
  sMenu.rows = rows;

  const pos = initialCursorPos;
  if (pos < 0 || pos > sMenu.maxCursorPos)
    sMenu.cursorPos = 0;
  else
    sMenu.cursorPos = pos;

  ChangeMenuGridCursorPosition(MENU_CURSOR_DELTA_NONE, MENU_CURSOR_DELTA_NONE);
  return sMenu.cursorPos;
}

// ─── Helpers WindowTemplate (menu.c:1154-1177) ───────────────────────────────

/** 1:1 decomp `menu.c:1154 SetWindowTemplateFields`. */
export function SetWindowTemplateFields(template: WindowTemplate, bg: number, left: number, top: number, width: number, height: number, paletteNum: number, baseBlock: number): void {
  template.bg = bg;
  template.tilemapLeft = left;
  template.tilemapTop = top;
  template.width = width;
  template.height = height;
  template.paletteNum = paletteNum;
  template.baseBlock = baseBlock;
}

/** 1:1 decomp `menu.c:1172 AddWindowParameterized`. */
export function AddWindowParameterized(bg: number, left: number, top: number, width: number, height: number, paletteNum: number, baseBlock: number): number {
  const template: WindowTemplate = { bg, tilemapLeft: left, tilemapTop: top, width, height, paletteNum, baseBlock };
  return AddWindow(template);
}

/** 1:1 decomp `ListMenuLoadStdPalAt` (menu.c:2077): palId → gMenuInfoElements{1,2,3}_Pal
 *  → LoadPalette(pal, palOffset, PLTT_SIZE_4BPP). SHARED menu.c function (bag, union
 *  room…). Moved here from gba-menu-system (catch-all dissolved). */
export function ListMenuLoadStdPalAt(palOffset: number, palId: number): void {
  let palette: string;
  switch (palId) {
    case 0:
    default:
      palette = 'gMenuInfoElements1_Pal';
      break;
    case 1:
      palette = 'gMenuInfoElements2_Pal';
      break;
    case 2:
      palette = 'gMenuInfoElements3_Pal';
      break;
  }
  LoadPalette(palette, palOffset, PLTT_SIZE_4BPP);
}

// globalThis bridge for the auto-callbacks (= eval scope @ts-nocheck). Moved here
// from gba-menu-system (catch-all dissolved). GetPlayerTextSpeed* = menu.c (home file here).
(globalThis as Record<string, unknown>).GetPlayerTextSpeed = GetPlayerTextSpeed;
(globalThis as Record<string, unknown>).GetPlayerTextSpeedDelay = GetPlayerTextSpeedDelay;
