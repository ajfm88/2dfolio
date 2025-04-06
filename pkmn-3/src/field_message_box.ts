/**
 * field_message_box.ts — overworld dialog box state machine, 1:1 mirror of `field_message_box.c`.
 *
 * 1:1 decomp `refs/pokeemeraude/src/field_message_box.c`:
 *   - sFieldMessageBoxMode (HIDDEN | NORMAL | AUTO_SCROLL)
 *   - InitFieldMessageBox / ShowFieldMessage / IsFieldMessageBoxHidden /
 *     HideFieldMessageBox
 *   - Task_DrawFieldMessage state machine (load gfx → draw frame → run printer)
 *
 * Phase 4.5 MVP: only NORMAL mode (= player-paced). AUTO_SCROLL and Pokenav
 * messages not implemented.
 *
 * Architecture:
 *   - sStandardTextBoxWindow = fixed WindowTemplate (BG0, 26×4 tiles bottom).
 *   - Tick state machine driven by MainCB2_Overworld → TickFieldMessageBox.
 *   - Text rendered via gba-text-system / gba-text-printer (1:1 ROM font).
 */

import {
  ClearDialogWindowAndFrame,
  DrawDialogueFrame,
  DLG_WINDOW_BASE_TILE_NUM,
  DLG_WINDOW_PALETTE_NUM,
} from './window';
import { LoadMessageBoxGfx, LoadUserWindowBorderGfx } from './text_window';
import { BG_PLTT_ID } from '../harness/runtime/decomp-runtime';
import { IsTextPrinterActive } from './text';
import {
  AddTextPrinterParameterized3,
} from './menu';

import { gStringVar4, StringExpandPlaceholders } from '../include/string_util';
import { decodeOwBytes } from '../include/text';
import { gTextFlags } from './text';
import { getRuntime } from '../harness/runtime/decomp-globals';

// ─── Constants 1:1 decomp ────────────────────────────────────────────────────

export const FIELD_MESSAGE_BOX_HIDDEN = 0;
export const FIELD_MESSAGE_BOX_NORMAL = 1;

/** 1:1 decomp menu.c:25-27: STD_WINDOW_BASE_TILE_NUM = 0x214, _PALETTE_NUM = 14.
 *  Std window border shared by the YES/NO sub-windows, multichoice, etc.
 *  (loaded by LoadMessageBoxAndBorderGfx). */
const STD_WINDOW_BASE_TILE_NUM = 0x214;
const STD_WINDOW_PALETTE_NUM = 14;
export const FIELD_MESSAGE_BOX_AUTO_SCROLL = 2;

/** Flat palette index for LoadMessageBoxGfx (= palette 15 × 16 colors = 240). */
const FRAME_PALETTE_FLAT_IDX = DLG_WINDOW_PALETTE_NUM * 16;

// ─── Module state ────────────────────────────────────────────────────────────

let sFieldMessageBoxMode = FIELD_MESSAGE_BOX_HIDDEN;
/** State step of Task_DrawFieldMessage (0 = load gfx, 1 = draw frame + start
 *  printer, 2 = wait printer done). */
let sStateStep = 0;
// 1:1 decomp field_message_box.c: the field msgbox IS window 0 — the one from
// `InitStandardTextBoxWindows` (menu.c:143, template 27×4 @0x194), recreated at
// each InitOverworldBgs (overworld.c:1413). NO private window here:
// the former lazy `AddWindow(STANDARD_TEXT_BOX_TEMPLATE)` made a DUPLICATE at the same
// baseBlock 0x194 → two pixelBuffers flushed the same VRAM tiles 404-511
// (ghost/corrupted windows in the PC menu, user bug 2026-07-17).

// ─── Public API 1:1 decomp ───────────────────────────────────────────────────

/** No-op placeholder: since the palette swap 13→15 (= same as Birch dialog),
 *  we no longer need gStandardMenuPalette; gMessageBox_Pal covers everything
 *  (= frame border colors at idx 11-14, text bg/fg/shadow at idx 1-3). */
export async function preloadStandardMenuPalette(): Promise<void> {
  /* no-op — kept for backward compat with OverworldScene boot */
}

/** Strict 1:1 decomp `InitFieldMessageBox(void)` (field_message_box.c:14-21):
 *    sFieldMessageBoxMode = FIELD_MESSAGE_BOX_HIDDEN;
 *    gTextFlags.canABSpeedUpPrint = FALSE;
 *    gTextFlags.useAlternateDownArrow = FALSE;
 *    gTextFlags.autoScroll = FALSE;
 *    gTextFlags.forceMidTextSpeed = FALSE; */
export function InitFieldMessageBox(): void {
  sFieldMessageBoxMode = FIELD_MESSAGE_BOX_HIDDEN;
  // Strict 1:1 decomp: reset gTextFlags.
  gTextFlags.canABSpeedUpPrint = false;
  gTextFlags.useAlternateDownArrow = false;
  gTextFlags.autoScroll = false;
  gTextFlags.forceMidTextSpeed = false;
  sStateStep = 0;
}

/** 1:1 decomp `ShowFieldMessage(const u8 *str)`. Returns FALSE if already in progress.
 *  The argument `str` is the RAW text from the JSON (= with `\n` `\p` `\l` literals).
 *  encodeStringForFont handles the escape sequences. */
export function ShowFieldMessage(str: Uint8Array): boolean {
  if (sFieldMessageBoxMode !== FIELD_MESSAGE_BOX_HIDDEN) return false;
  // 1:1 decomp `StringExpandPlaceholders(gStringVar4, str)` (field_message_box.c):
  // resolves the byte placeholders (0xFD + id: {PLAYER}/{RIVAL}/{STR_VAR_1..3}) IN
  // gStringVar4. `str` = charmap bytes (getText), EOS-terminated (the source `$` was
  // stripped by the `encodeOwText` encoding).
  StringExpandPlaceholders(gStringVar4, str);
  sFieldMessageBoxMode = FIELD_MESSAGE_BOX_NORMAL;
  sStateStep = 0;
  return true;
}

/** 1:1 decomp `IsFieldMessageBoxHidden(void)`. */
export function IsFieldMessageBoxHidden(): boolean {
  return sFieldMessageBoxMode === FIELD_MESSAGE_BOX_HIDDEN;
}

/** 1:1 decomp `HideFieldMessageBox(void)`:
 *    DestroyTask_DrawFieldMessage();
 *    ClearDialogWindowAndFrame(0, TRUE);
 *    sFieldMessageBoxMode = HIDDEN;
 *
 *  Critical to use `ClearDialogWindowAndFrame` (= clear a large rect covering
 *  the 2 border columns on each side) and NOT `ClearStdWindowAndFrame`
 *  (= clears only 1 col around) because the dialog frame is wider. */
export function HideFieldMessageBox(): void {
  // 1:1 decomp: ClearDialogWindowAndFrame(0, TRUE) — the field window 0.
  ClearDialogWindowAndFrame(0, true);
  sFieldMessageBoxMode = FIELD_MESSAGE_BOX_HIDDEN;
  sStateStep = 0;
}

/** 1:1 decomp `GetFieldMessageBoxMode(void)`. */
export function GetFieldMessageBoxMode(): number {
  return sFieldMessageBoxMode;
}

/** Strict 1:1 decomp `StopFieldMessage(void)` (field_message_box.c:157-161):
 *    DestroyTask_DrawFieldMessage();
 *    sFieldMessageBoxMode = FIELD_MESSAGE_BOX_HIDDEN;
 *  Differs from HideFieldMessageBox: does NOT clear the visual dialog frame
 *  (= the caller does that separately if needed). Used by the `closemessage`
 *  opcode variants that want to stop the print without clearing the window. */
export function StopFieldMessage(): void {
  sFieldMessageBoxMode = FIELD_MESSAGE_BOX_HIDDEN;
  sStateStep = 0;
}

/** Strict 1:1 decomp `ShowFieldMessageFromBuffer(void)` (field_message_box.c:109-116):
 *    if (sFieldMessageBoxMode != FIELD_MESSAGE_BOX_HIDDEN) return FALSE;
 *    sFieldMessageBoxMode = FIELD_MESSAGE_BOX_NORMAL;
 *    StartDrawFieldMessage();   ← AddTextPrinterForMessage(TRUE) + CreateTask
 *    return TRUE;
 *  Same as ShowFieldMessage but uses gStringVar4 directly (= already set
 *  by the script via preparation/buffer). */
export function ShowFieldMessageFromBuffer(): boolean {
  if (sFieldMessageBoxMode !== FIELD_MESSAGE_BOX_HIDDEN) return false;
  // gStringVar4 already holds the text (bytes, = set by the caller).
  sFieldMessageBoxMode = FIELD_MESSAGE_BOX_NORMAL;
  sStateStep = 0;
  return true;
}

/** Not in the decomp — devtools helper (= dev-scope.ts) to read the text
 *  currently rendered in the field message box. Returns '' if the box is hidden.
 *  Decodes gStringVar4 (charmap bytes) → readable string (best-effort, debug). */
export function GetCurrentFieldMessageText(): string {
  return sFieldMessageBoxMode === FIELD_MESSAGE_BOX_HIDDEN ? '' : decodeOwBytes(gStringVar4);
}

// ─── Tick state machine (= 1:1 decomp Task_DrawFieldMessage) ────────────────

/** Called every frame from MainCB2_Overworld AFTER PlayerStep.
 *  Drives the state machine of Task_DrawFieldMessage:
 *    state 0: LoadMessageBoxAndBorderGfx (= load tiles + palette)
 *    state 1: DrawDialogueFrame + AddTextPrinter (= start text rendering)
 *    state 2: Wait until printer done → mode = HIDDEN (= waitmessage exit)
 *
 *  The RunTextPrinters() that ticks the printers each frame is itself called
 *  by DecompRuntime.tickFixed (cf. decomp-runtime.ts:1948). */
export function TickFieldMessageBox(): void {
  if (sFieldMessageBoxMode === FIELD_MESSAGE_BOX_HIDDEN) return;

  switch (sStateStep) {
    case 0: {
      // Strict 1:1 decomp `LoadMessageBoxAndBorderGfx` (menu.c:210) — TWO loads:
      //   LoadMessageBoxGfx(0, DLG_WINDOW_BASE_TILE_NUM, BG_PLTT_ID(DLG_WINDOW_PALETTE_NUM));
      //   LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, BG_PLTT_ID(STD_WINDOW_PALETTE_NUM));
      LoadMessageBoxGfx(0, DLG_WINDOW_BASE_TILE_NUM, FRAME_PALETTE_FLAT_IDX);
      // The 2nd load was OMITTED → the YES/NO sub-windows / multichoice draw
      // their frame via DrawStdFrameWithCustomTileAndPalette(…, STD_WINDOW_BASE_TILE_NUM=
      // 0x214, palette 14) referencing tiles NEVER loaded into VRAM → invisible frame
      // (YES/NO box without border). STD_WINDOW_PALETTE_NUM=14, BASE=0x214
      // (menu.c:25-27).
      LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, BG_PLTT_ID(STD_WINDOW_PALETTE_NUM));
      sStateStep++;
      break;
    }
    case 1: {
      // 1:1 decomp `DrawDialogueFrame(0, TRUE)` (field_message_box.c:36) — THE
      // field window 0 (InitStandardTextBoxWindows), not a private window.
      DrawDialogueFrame(0, true);
      // 1:1 decomp `AddTextPrinterForMessage(TRUE)` (field_message_box.c) which reads gStringVar4:
      //   gTextFlags.canABSpeedUpPrint = allowSkippingDelayWithButtonPress (= TRUE) ;
      //   AddTextPrinterParameterized2 with FONT_NORMAL, color=[1,2,3] (= bg/fg/shadow),
      //   speed=playerOption (= 1 frame/char in FAST).
      // ⚠️ The `canABSpeedUpPrint = true` was OMITTED: InitFieldMessageBox sets it FALSE
      // (global), and without setting it back to TRUE per message, HOLDING A no longer speeds up ANY
      // text (field + battle, because gTextFlags is global). Strict 1:1 = the set here.
      gTextFlags.canABSpeedUpPrint = true;
      // Our AddTextPrinterParameterized3 takes a negative speed for the player option.
      AddTextPrinterParameterized3(0, 1 /* FONT_NORMAL = 1 */, 0, 1,
        [1, 2, 3], -1 /* = player option speed */, gStringVar4);
      sStateStep++;
      break;
    }
    case 2: {
      // 1:1 decomp `if (RunTextPrintersAndIsPrinter0Active() != TRUE)`
      // If the printer of window 0 is no longer active (= text fully rendered),
      // the "task" is done: sFieldMessageBoxMode = HIDDEN.
      // Note: the window/text STAYS visible. ScrCmd_release will call
      // HideFieldMessageBox later to clean up.
      if (!IsTextPrinterActive(0)) {
        sFieldMessageBoxMode = FIELD_MESSAGE_BOX_HIDDEN;
      }
      break;
    }
  }
}

// ─── Expose for debugging / scripts ─────────────────────────────────────────

(globalThis as Record<string, unknown>).ShowFieldMessage = ShowFieldMessage;
(globalThis as Record<string, unknown>).IsFieldMessageBoxHidden = IsFieldMessageBoxHidden;
(globalThis as Record<string, unknown>).HideFieldMessageBox = HideFieldMessageBox;
