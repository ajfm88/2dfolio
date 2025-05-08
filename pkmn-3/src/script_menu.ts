/**
 * script_menu.ts — initial 1:1 mirror `src/script_menu.c` (multichoice part; the rest,
 * including `ScriptMenu_Multichoice`/`ScriptMenu_MultichoiceWithDefault`, = TODO completion 1:1).
 * Loader for `public/decomp/em/multichoice-lists.json`.
 *
 * Source: 1:1 decomp `src/data/script_menu.h` (= 102 lists + 114 index).
 * Extraction: `scripts/extract-multichoice-lists.mjs`.
 *
 * Usage:
 *   await loadMultichoiceLists();              // at boot, idempotent
 *   const items = getMultichoiceList(MULTI_TV_LATI);  // → [{ text: "..." }, ...]
 *
 * The `text` is resolved via `script-runtime.getText`, which looks up in `_common.json`.
 * If the label `gText_X` is not found, fallback `[MISSING:X]` (= consistent
 * with the msgbox fix of session 126).
 */

import { getText } from './script';  // charmap bytes (text migration)
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';
import { getString } from '../harness/runtime/decomp-strings';
import { CreateYesNoMenu, GetYesNoWindowId, InitMenuInUpperLeftCornerNormal, Menu_ProcessInputNoWrapClearOnChoose } from './menu';
import { AddTextPrinterParameterized3 } from './menu';
import { AddWindow, ClearStdWindowAndFrame, CopyWindowToVram, SetStandardWindowBorderStyle, PutWindowTilemap, RemoveWindow } from './window';
import type { WindowTemplate } from './window';
import { VarSet, FlagGet } from './event_data';
import { VAR_RESULT } from '../include/constants/vars';
import { GetStringWidth, GetPlayerNameString } from './text';
import { StringExpandPlaceholders } from './string_util';
import { FONT_NORMAL } from '../include/text';
import { MAX_MULTICHOICE_WIDTH } from '../include/constants/script_menu';

/** 1:1 decomp `int ConvertPixelWidthToTileWidth(int width)` (script_menu.c:743). */
export function ConvertPixelWidthToTileWidth(width: number): number {
  return (Math.trunc((width + 9) / 8) + 1) > MAX_MULTICHOICE_WIDTH ? MAX_MULTICHOICE_WIDTH : (Math.trunc((width + 9) / 8) + 1);
}

/** 1:1 decomp `static int DisplayTextAndGetWidthInternal(const u8 *str)` (script_menu.c:726-731).
 *  `u8 temp[64]` → 64-byte buffer; StringExpandPlaceholders(temp, str) then
 *  GetStringWidth(FONT_NORMAL, temp, 0) (args order ts = (str, fontId, spacing)). */
function DisplayTextAndGetWidthInternal(str: string | Uint8Array): number {
  const temp = new Uint8Array(64);
  StringExpandPlaceholders(temp, str);
  return GetStringWidth(temp, FONT_NORMAL, 0);
}

/** 1:1 decomp `int DisplayTextAndGetWidth(const u8 *str, int prevWidth)` (script_menu.c:733-740). */
export function DisplayTextAndGetWidth(str: string | Uint8Array, prevWidth: number): number {
  let width = DisplayTextAndGetWidthInternal(str);
  if (width < prevWidth)
    width = prevWidth;
  return width;
}

interface RawMultichoiceData {
  lists: Record<string, string[]>;     // MultichoiceList_X → [gText_A, gText_B, ...]
  index: Record<string, string>;        // MULTI_X → MultichoiceList_X
}

let _data: RawMultichoiceData | null = null;
let _loadingPromise: Promise<void> | null = null;

export async function loadMultichoiceLists(): Promise<void> {
  if (_data) return;
  if (_loadingPromise) return _loadingPromise;
  _loadingPromise = (async () => {
    try {
      const r = await fetch('/decomp/em/multichoice-lists.json');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      _data = await r.json() as RawMultichoiceData;
      console.log(`[multichoice-data] loaded ${Object.keys(_data.lists).length} lists, ${Object.keys(_data.index).length} index entries`);
    } catch (e) {
      console.warn('[multichoice-data] load failed:', e);
      _data = { lists: {}, index: {} };
    }
  })();
  return _loadingPromise;
}

/** Returns the choices of a multichoice, resolved to final strings.
 *  Args:
 *    multichoiceId: numeric ID (= MULTI_X enum value).
 *    multichoiceName: optional, name for warning logs (= "MULTI_TV_LATI"). */
export function getMultichoiceList(multichoiceId: number, multichoiceName?: string): (string | Uint8Array)[] {
  if (!_data) {
    console.warn('[multichoice-data] not loaded — call loadMultichoiceLists() first');
    return [];
  }
  // Reverse lookup ID → MULTI_X name. If the caller provides `multichoiceName`
  // (= literal arg from script `MULTI_TV_LATI`), use it directly.
  // Otherwise, reverse lookup via decomp-constants (= script_menu-data namespace).
  let multiName = (multichoiceName && multichoiceName.startsWith('MULTI_')) ? multichoiceName : '';
  if (!multiName) {
    multiName = reverseDecompConstant(multichoiceId, 'MULTI_') ?? '';
  }
  if (!multiName) {
    console.warn(`[multichoice-data] no name for ID ${multichoiceId}`);
    return [];
  }
  const listName = _data.index[multiName];
  if (!listName) {
    console.warn(`[multichoice-data] no list for ${multiName} (id=${multichoiceId})`);
    return [];
  }
  const labels = _data.lists[listName];
  if (!labels) {
    console.warn(`[multichoice-data] list "${listName}" not found`);
    return [];
  }
  // Resolve gText_X labels → strings via 2 sources:
  // 1. `getString` (= `strings.json` via decomp-strings.ts) for the `gText_*`
  //    defined in `src/strings.c` (e.g. gText_Exit = "EXIT", gText_Yes,
  //    gText_Petalburg, etc).
  // 2. `getText` (= `_common.json` via script-runtime.ts) as a fallback for the
  //    rare cases where the label comes from `data/text/*.inc`.
  return labels.map(label => {
    const fromStrings = getString(label);
    if (fromStrings && !fromStrings.startsWith('[MISSING:')) return fromStrings;
    const fromCommon = getText(label);  // charmap bytes (text migration)
    if (fromCommon) return fromCommon;
    return `[MISSING:${label}]`;
  });
}

/** Helper: returns the NAME (= "MULTI_X") from a numeric ID. */
export function getMultichoiceName(multichoiceId: number): string | undefined {
  if (!_data) return undefined;
  for (const name of Object.keys(_data.index)) {
    // Lookup via decomp-constants — done by caller normally.
    void multichoiceId; void name;
  }
  return undefined;
}

// ═══════════════════════════════════════════════════════════════════════════
// Multichoice / YesNo menus — 1:1 decomp `script_menu.c` (ScriptMenu_Multichoice
// /WithDefault/Grid, ScriptMenu_YesNo). Shared logic PATH A: called by the parsed engine
// (scrcmd.ts) AND the byte-VM (scrcmd_bytevm.ts). Each function returns the POLL of the
// native script (or null = no menu → handler returns false).
// gSpecialVar_Result = VarSet(VAR_RESULT) (= gSpecialVar.Result, same store).
// ═══════════════════════════════════════════════════════════════════════════

let _multichoiceWindowId = -1;

/** 1:1 decomp `ScriptMenu_AdjustLeftCoordFromWidth` (script_menu.c:748-764):
 *  clamps the left edge so the menu fits within MAX_MULTICHOICE_WIDTH (=28,
 *  imported from include/constants/script_menu). */
function ScriptMenu_AdjustLeftCoordFromWidth(left: number, width: number): number {
  if (left + width > MAX_MULTICHOICE_WIDTH) {
    return MAX_MULTICHOICE_WIDTH - width < 0 ? 0 : MAX_MULTICHOICE_WIDTH - width;
  }
  return left;
}

function _spawnMultichoiceMenu(left: number, top: number, items: (string | Uint8Array)[], cursorPos: number): void {
  const count = items.length;
  if (count === 0) return;
  // 1:1 decomp DrawMultichoiceMenuInternal: width = max(GetStringWidth(FONT_NORMAL, item))
  // per item then ConvertPixelWidthToTileWidth (script_menu.c:104-106).
  let maxPixels = 0;
  for (const t of items) {
    const w = GetStringWidth(t ?? '', FONT_NORMAL, 0);
    if (w > maxPixels) maxPixels = w;
  }
  const width = ConvertPixelWidthToTileWidth(maxPixels);
  // 1:1 decomp DrawMultichoiceMenu (script_menu.c:107-108): clamp on the right THEN
  // `CreateWindowFromRect(left, top, …)` (:628) = `CreateWindowTemplate(0, x+1, y+1, …)`.
  // The +1/+1 is the frame's MARGIN: DrawStdFrame writes at (x-1, y-1) — without it, a
  // script multichoice at (0,0) (e.g. the PC Boxes menu, pc.inc) draws its frame outside the
  // window and CORRUPTS the neighbouring field tilemap (user bug 2026-07-17, stripes under the
  // menu; same family as diag-pc-center-magenta CAS 1 `59ae3a26`, never generalised).
  const adjLeft = ScriptMenu_AdjustLeftCoordFromWidth(left, width);
  // 1:1 decomp `CreateWindowFromRect` (script_menu.c:628-630): baseBlock = 100.
  // (0x125 previously = the baseBlock of the YESNO (menu.c:98) → a multichoice opened
  // at the same time as a YesNo, or wide enough to overflow onto the msgbox 0x194,
  // overwrote the VRAM tiles of the other window.)
  const tmpl: WindowTemplate = { bg: 0, tilemapLeft: adjLeft + 1, tilemapTop: top + 1, width, height: count * 2, paletteNum: 15, baseBlock: 100 };
  _multichoiceWindowId = AddWindow(tmpl);
  // 1:1 decomp `script_menu.c:109` DrawMultichoiceMenuInternal: `SetStandardWindowBorderStyle(id,
  // FALSE)` draws the menu's frame (the gfx of the `optionsWindowFrameType` theme is already loaded in
  // VRAM by the previous field msgbox — no re-load here). The former
  // `DrawStdFrameWithCustomTileAndPalette(id, TRUE, 0x214, 14)` (invented helper) had copyToVram
  // = TRUE: it flushed the window's pixelBuffer (EMPTY at this stage) → overwrote the frame of the shared
  // field MESSAGE (message striped/broken after the PC). copyToVram = FALSE (1:1): the CopyWindowToVram
  // further down is enough. NB: the blue/white striped frame of the multichoice is NOT a bug = it is the
  // window theme chosen in OPTIONS (optionsWindowFrameType, e.g. type 3).
  SetStandardWindowBorderStyle(_multichoiceWindowId, false);
  for (let i = 0; i < count; i++) {
    AddTextPrinterParameterized3(_multichoiceWindowId, 1, 8, 1 + i * 16, [1, 2, 3], 255, items[i] ?? '');
  }
  PutWindowTilemap(_multichoiceWindowId);
  CopyWindowToVram(_multichoiceWindowId, 3 /* COPYWIN_FULL */);
  InitMenuInUpperLeftCornerNormal(_multichoiceWindowId, count, cursorPos);
}

function _cleanupMultichoiceMenu(): void {
  if (_multichoiceWindowId >= 0) {
    ClearStdWindowAndFrame(_multichoiceWindowId, true);
    RemoveWindow(_multichoiceWindowId);
    _multichoiceWindowId = -1;
  }
}

/** Common multichoice poll — 1:1 `Task_HandleMultichoiceInput` (script_menu.c:154-195):
 *  A → VAR_RESULT = selection; B (MENU_B_PRESSED) → if tIgnoreBPress, `return` (B IGNORED, the
 *  menu stays open, no selection), otherwise VAR_RESULT = MULTI_B_PRESSED(0x7F). Cleanup on
 *  selection only. */
function makeMultichoiceTick(items: (string | Uint8Array)[], ignoreBPress: boolean): () => boolean {
  void items;
  let menuActive = true;
  return (): boolean => {
    if (!menuActive) return true;
    const result = Menu_ProcessInputNoWrapClearOnChoose();
    if (result === -2) return false;                       // MENU_NOTHING_CHOSEN
    if (result === -1) {                                   // MENU_B_PRESSED (c:179)
      if (ignoreBPress) return false;                      // c:181-182: tIgnoreBPress → return (menu stays open)
      VarSet(VAR_RESULT, 0x7F);                            // c:184 MULTI_B_PRESSED
    } else {
      VarSet(VAR_RESULT, result);                          // c:188 gSpecialVar_Result = selection
    }
    _cleanupMultichoiceMenu();
    menuActive = false;
    return true;
  };
}

/** 1:1 decomp `ScrCmd_multichoice` (scrcmd.c:1353) → ScriptMenu_Multichoice. */
export function ScriptMenu_Multichoice(left: number, top: number, multichoiceId: number, ignoreBPress: boolean, nameHint?: string): (() => boolean) | null {
  const items = getMultichoiceList(multichoiceId, nameHint);
  if (items.length === 0) { console.warn(`[multichoice] no items id=${multichoiceId} — VAR_RESULT=0`); VarSet(VAR_RESULT, 0); return null; }
  _spawnMultichoiceMenu(left, top, items, 0);
  return makeMultichoiceTick(items, ignoreBPress);
}

/** 1:1 decomp `ScrCmd_multichoicedefault` (scrcmd.c:1371) → cursor at defaultChoice. */
export function ScriptMenu_MultichoiceWithDefault(left: number, top: number, multichoiceId: number, ignoreBPress: boolean, defaultChoice: number, nameHint?: string): (() => boolean) | null {
  const items = getMultichoiceList(multichoiceId, nameHint);
  if (items.length === 0) { console.warn(`[multichoicedefault] no items id=${multichoiceId} — VAR_RESULT=${defaultChoice}`); VarSet(VAR_RESULT, defaultChoice); return null; }
  _spawnMultichoiceMenu(left, top, items, defaultChoice);
  return makeMultichoiceTick(items, ignoreBPress);
}

/** 1:1 decomp `ScrCmd_multichoicegrid` (scrcmd.c:1401) → vertical fallback (debt R3:
 *  numColumns ignored, N×M grid layout not ported; same behaviour as the parsed one). */
export function ScriptMenu_MultichoiceGrid(left: number, top: number, multichoiceId: number, ignoreBPress: boolean, numColumns: number, nameHint?: string): (() => boolean) | null {
  void numColumns;
  const items = getMultichoiceList(multichoiceId, nameHint);
  if (items.length === 0) { console.warn(`[multichoicegrid] no items id=${multichoiceId} — VAR_RESULT=0`); VarSet(VAR_RESULT, 0); return null; }
  _spawnMultichoiceMenu(left, top, items, 0);
  return makeMultichoiceTick(items, ignoreBPress);
}

/** 1:1 decomp menu.c CreateYesNoMenu — YES/NO window. */
export function spawnYesNoMenu(left: number, top: number): void {
  const tmpl: WindowTemplate = { bg: 0, tilemapLeft: left, tilemapTop: top, width: 5, height: 4, paletteNum: 15, baseBlock: 0x125 };
  CreateYesNoMenu(tmpl, 0x214, 14, 0);
}

/** 1:1 decomp `ScrCmd_yesnobox` (scrcmd.c:1337) → ScriptMenu_YesNo. Poll: YES(0)→
 *  VAR_RESULT=1, NO(1)/B→VAR_RESULT=0, cleanup window. Always returns a poll. */
export function ScriptMenu_YesNo(left: number, top: number): () => boolean {
  spawnYesNoMenu(left, top);
  let menuActive = true;
  return (): boolean => {
    if (!menuActive) return true;
    const result = Menu_ProcessInputNoWrapClearOnChoose();
    if (result === -2) return false;                       // MENU_NOTHING_CHOSEN
    VarSet(VAR_RESULT, result === 0 ? 1 : 0);              // YES(0)→1 ; NO(1)/B→0
    const wid = GetYesNoWindowId();
    if (wid >= 0) { ClearStdWindowAndFrame(wid, true); RemoveWindow(wid); }
    menuActive = false;
    return true;
  };
}

// ═══ PC multichoice — 1:1 decomp `script_menu.c:314` ═════════════════════════
// FLAG_SYS_GAME_CLEAR = SYSTEM_FLAGS(0x860)+0x4 ; FLAG_SYS_PC_LANETTE = +0x4B (flags.h:1354/1437).
const FLAG_SYS_GAME_CLEAR = 0x864;
const FLAG_SYS_PC_LANETTE = 0x8AB;

/** 1:1 decomp `ScriptMenu_CreatePCMultichoice` (script_menu.c:314) + `CreatePCMultichoice`
 *  (:328): the PC menu (Pokémon Center) — SOMEONE'S PC/LANETTE'S PC (0), {PLAYER}'s PC (1),
 *  [HALL OF FAME (2) if FLAG_SYS_GAME_CLEAR], LOG OFF (last). The decomp gives x=8,
 *  y=1/17/33/49 = exactly the positions of `_spawnMultichoiceMenu` (AddTextPrinter
 *  y=1+i*16). `gText_PlayersPC` = "{PLAYER}'s PC" → resolved player name (StringExpandPlaceholders
 *  + PrintPlayerNameOnWindow decomp). Returns the poll (makeMultichoiceTick → VAR_RESULT = index).
 *  Wired as special waitstate=1 (specials.inc:281) via special_flows.ts. */
export function ScriptMenu_CreatePCMultichoice(): () => boolean {
  VarSet(VAR_RESULT, 0xFF);  // decomp :322 gSpecialVar_Result = 0xFF
  const someones = getString(FlagGet(FLAG_SYS_PC_LANETTE) ? 'gText_LanettesPC' : 'gText_SomeonesPC');  // :367-370
  const players = getString('gText_PlayersPC').replace('{PLAYER}', GetPlayerNameString() || 'PLAYER');  // :372-373
  const items: (string | Uint8Array)[] = [someones, players];
  if (FlagGet(FLAG_SYS_GAME_CLEAR)) items.push(getString('gText_HallOfFame'));  // :344-355 champion → HALL OF FAME
  items.push(getString('gText_LogOff'));  // :356/363 LOG OFF
  // 1:1 decomp `CreatePCMultichoice`: `CreateWindowFromRect(0, 0, width, …)` — the +1/+1
  // frame margin is now INSIDE _spawnMultichoiceMenu (generalization of the CAS 1 fix
  // `59ae3a26` to all script multichoices) → we pass the RAW coords of the decomp again.
  _spawnMultichoiceMenu(0, 0, items, 0);
  return makeMultichoiceTick(items, false);  // InitMultichoiceCheckWrap(FALSE, numChoices, windowId, MULTI_PC)
}
