/**
 * coins.ts — Port 1:1 STRICT of `refs/pokeemeraude/src/coins.c`
 * (LOGIC accessors only; the UI functions `PrintCoinsString` /
 * `ShowCoinsWindow` / `HideCoinsWindow` are visual → handled separately on the UI side).
 *
 * Source of truth (= NEVER diverge): `refs/pokeemeraude/src/coins.c`
 * + `include/constants/coins.h`.
 *
 * TS model adaptation (identical to money.ts): the decomp encodes
 * `gSaveBlock1Ptr->coins` as XOR with `gSaveBlock2Ptr->encryptionKey`. Here
 * `gSaveBlock1Ptr.coins` is a direct number (`encryptionKey` is always 0
 * in our web runtime) → Get/SetCoins do not apply the XOR (strictly
 * equivalent: `coins ^ 0 === coins`). Cf. the same decision documented in money.ts.
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import {
  AddWindow, RemoveWindow, FillWindowPixelBuffer, PutWindowTilemap,
  CopyWindowToVram, ClearStdWindowAndFrame, DrawStdFrameWithCustomTileAndPalette,
  type WindowTemplate,
} from './window';
import { AddTextPrinterParameterized3 } from './menu';
import { FONT_NORMAL, GetStringRightAlignXOffset } from './text';

/** 1:1 decomp `#define MAX_COINS 9999` (constants/coins.h:4). */
export const MAX_COINS = 9999;

/** 1:1 decomp `u16 GetCoins(void)` (coins.c:47-50):
 *  ```c
 *  return gSaveBlock1Ptr->coins ^ gSaveBlock2Ptr->encryptionKey;
 *  ```
 *  (encryptionKey=0 here → direct read). */
export function GetCoins(): number {
  return gSaveBlock1Ptr.coins ?? 0;
}

/** 1:1 decomp `void SetCoins(u16 coinAmount)` (coins.c:52-55). */
export function SetCoins(coinAmount: number): void {
  gSaveBlock1Ptr.coins = coinAmount;
}

/** 1:1 decomp `bool8 AddCoins(u16 toAdd)` (coins.c:57-77):
 *  ```c
 *  u16 ownedCoins = GetCoins();
 *  if (ownedCoins >= MAX_COINS)
 *      return FALSE;
 *  if (ownedCoins > ownedCoins + toAdd)   // check overflow u16
 *      newAmount = MAX_COINS;
 *  else {
 *      ownedCoins += toAdd;
 *      if (ownedCoins > MAX_COINS) ownedCoins = MAX_COINS;
 *      newAmount = ownedCoins;
 *  }
 *  SetCoins(newAmount);
 *  return TRUE;
 *  ```
 */
export function AddCoins(toAdd: number): boolean {
  const ownedCoins = GetCoins();
  if (ownedCoins >= MAX_COINS) return false;
  let newAmount: number;
  // 1:1 coins.c:64 — check overflow u16 (= wrap in the decomp). A JS number
  // does not overflow, but we keep the check for strict semantics.
  if (ownedCoins > ownedCoins + toAdd) {
    newAmount = MAX_COINS;
  } else {
    let v = ownedCoins + toAdd;
    if (v > MAX_COINS) v = MAX_COINS;
    newAmount = v;
  }
  SetCoins(newAmount);
  return true;
}

/** 1:1 decomp `bool8 RemoveCoins(u16 toSub)` (coins.c:79-88):
 *  ```c
 *  u16 ownedCoins = GetCoins();
 *  if (ownedCoins >= toSub) { SetCoins(ownedCoins - toSub); return TRUE; }
 *  return FALSE;
 *  ```
 */
export function RemoveCoins(toSub: number): boolean {
  const ownedCoins = GetCoins();
  if (ownedCoins >= toSub) {
    SetCoins(ownedCoins - toSub);
    return true;
  }
  return false;
}

// ─── Coins box UI — 1:1 decomp coins.c:22-44 ─────────────────────────────────
// Coins window 8×2 shown at the top during the casino. "<count> COINS" right-aligned in 0x40.
const COLOR_BG_FG_SHADOW: [number, number, number] = [1, 2, 3];

let _coinsBoxWindowId = -1;

/** 1:1 decomp `ShowCoinsWindow(coinAmount, x, y)` (coins.c:33). */
export function ShowCoinsWindow(coinAmount: number, x: number, y: number): void {
  if (_coinsBoxWindowId >= 0) {
    PrintCoinsString(coinAmount);
    return;
  }
  const tmpl: WindowTemplate = {
    bg: 0, tilemapLeft: x + 1, tilemapTop: y + 1,
    width: 8, height: 2, paletteNum: 15, baseBlock: 0x8,
  };
  _coinsBoxWindowId = AddWindow(tmpl);
  if (_coinsBoxWindowId < 0) return;
  DrawStdFrameWithCustomTileAndPalette(_coinsBoxWindowId, false, 0x214, 14);
  FillWindowPixelBuffer(_coinsBoxWindowId, 0x11);
  PutWindowTilemap(_coinsBoxWindowId);
  PrintCoinsString(coinAmount);
  CopyWindowToVram(_coinsBoxWindowId, 3 /* COPYWIN_FULL */);
}

/** 1:1 decomp `HideCoinsWindow` (coins.c:44). */
export function HideCoinsWindow(): void {
  if (_coinsBoxWindowId < 0) return;
  ClearStdWindowAndFrame(_coinsBoxWindowId, true);
  RemoveWindow(_coinsBoxWindowId);
  _coinsBoxWindowId = -1;
}

/** 1:1 decomp `PrintCoinsString(coinAmount)` (pokeemerald/src/coins.c:13-22). Format "<count> COINS"
 *  right-aligned in 0x40 with FONT_NORMAL (decomp: gText_Coins = "{STR_VAR_1} COINS"). */
export function PrintCoinsString(coinAmount: number): void {
  if (_coinsBoxWindowId < 0) return;
  FillWindowPixelBuffer(_coinsBoxWindowId, 0x11);
  const text = `${coinAmount} COINS`;
  const xAlign = GetStringRightAlignXOffset(text, 0x40, FONT_NORMAL);
  AddTextPrinterParameterized3(
    _coinsBoxWindowId, FONT_NORMAL, xAlign, 1, COLOR_BG_FG_SHADOW, 0, text,
  );
  CopyWindowToVram(_coinsBoxWindowId, 2 /* COPYWIN_GFX */);
}

// Registers the coins box helpers on globalThis.__moneyBoxUI (read by the coins-box opcodes
// of scrcmd.ts, LAZY access). `??=` + assign → coexists with money.ts.
{
  const api = ((globalThis as Record<string, unknown>).__moneyBoxUI ??= {}) as Record<string, unknown>;
  api.ShowCoinsWindow = ShowCoinsWindow;
  api.HideCoinsWindow = HideCoinsWindow;
  api.PrintCoinsString = PrintCoinsString;
  api._getCoins = GetCoins;
}
