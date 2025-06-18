/**
 * money.ts — STRICT 1:1 port of `refs/pokeemeraude/src/money.c`.
 *
 * Source of truth (= NEVER DIVERGE): `refs/pokeemeraude/src/money.c`
 *
 * TS model adaptation: the decomp uses pointers `u32 *moneyPtr` because
 * `gSaveBlock1Ptr->money` is XOR-encoded with `gSaveBlock2Ptr->encryptionKey`.
 * Here, `gSaveBlock1Ptr.money` is a direct number (= web simplification,
 * no XOR encryption). So the GetMoney/SetMoney functions take a "money holder"
 * object/setter instead of a pointer. AddMoney/RemoveMoney operate directly on
 * `gSaveBlock1Ptr.money` (= simplified signature `(toAdd | toSub)` instead of
 * `(moneyPtr, toAdd|toSub)`, strictly equivalent for our model).
 *
 * Decomp behaviour preserved:
 *   - MAX_MONEY = 999999 (= absolute cap)
 *   - AddMoney: overflow check → MAX_MONEY
 *   - RemoveMoney: underflow check → 0
 *   - IsEnoughMoney: compares with cost
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { getRuntime, assetCache, LoadCompressedSpriteSheet, LoadSpritePalette, FreeSpriteTilesByTag } from '../harness/runtime/decomp-globals';
import { FreeSpritePaletteByTag, DestroySprite, IndexOfSpritePaletteTag, GetSpriteTileStartByTag } from './sprite';
import { loadTileBin, extractPngPlte } from '../harness/gba/png-loader';
import {
  AddWindow, RemoveWindow, FillWindowPixelBuffer, PutWindowTilemap,
  CopyWindowToVram, ClearStdWindowAndFrame, DrawStdFrameWithCustomTileAndPalette,
  type WindowTemplate,
} from './window';
import { CHAR_SPACER_STR } from './text';
import { AddTextPrinterParameterized3 } from './menu';

/** 1:1 decomp `#define MAX_MONEY 999999` (money.c:13). */
export const MAX_MONEY = 999999;

/** 1:1 decomp `u32 GetMoney(u32 *moneyPtr)` (money.c:72-75):
 *  ```c
 *  return *moneyPtr ^ gSaveBlock2Ptr->encryptionKey;
 *  ```
 *  Our model: no XOR encryption (= gSaveBlock1Ptr.money is a direct number).
 *  Simplified signature without a pointer. */
export function GetMoney(): number {
  return gSaveBlock1Ptr.money;
}

/** 1:1 decomp `void SetMoney(u32 *moneyPtr, u32 newValue)` (money.c:77-80). */
export function SetMoney(newValue: number): void {
  gSaveBlock1Ptr.money = newValue;
}

/** 1:1 decomp `bool8 IsEnoughMoney(u32 *moneyPtr, u32 cost)` (money.c:82-88). */
export function IsEnoughMoney(cost: number): boolean {
  return GetMoney() >= cost;
}

/** 1:1 decomp `void AddMoney(u32 *moneyPtr, u32 toAdd)` (money.c:90-108):
 *  ```c
 *  u32 toSet = GetMoney(moneyPtr);
 *  if (toSet + toAdd > MAX_MONEY) {
 *      toSet = MAX_MONEY;
 *  } else {
 *      toSet += toAdd;
 *      if (toSet < GetMoney(moneyPtr))  // overflow check
 *          toSet = MAX_MONEY;
 *  }
 *  SetMoney(moneyPtr, toSet);
 *  ```
 */
export function AddMoney(toAdd: number): void {
  const current = GetMoney();
  let toSet: number;
  if (current + toAdd > MAX_MONEY) {
    toSet = MAX_MONEY;
  } else {
    toSet = current + toAdd;
    // 1:1 :103 overflow check (= u32 wrap in the decomp). A JS number does not overflow
    // but we keep the check to preserve the semantics.
    if (toSet < current) toSet = MAX_MONEY;
  }
  SetMoney(toSet);
}

/** 1:1 decomp `void RemoveMoney(u32 *moneyPtr, u32 toSub)` (money.c:110-118). */
export function RemoveMoney(toSub: number): void {
  const current = GetMoney();
  let toSet: number;
  if (current < toSub) {
    toSet = 0;
  } else {
    toSet = current - toSub;
  }
  SetMoney(toSet);
}

// ─── Money box UI — 1:1 decomp money.c:112-178 ──────────────────────────────
// Money window 10×2 shown at the top during shop transactions. Our port:
// AddWindow + DrawStdFrameWithCustomTileAndPalette + AddTextPrinterParameterized3.

// 1:1 decomp `text.h` enum FontIds: FONT_NORMAL=1. (ROOT BUG « money font »:
// if FONT_NORMAL were 0 = FONT_SMALL, the amount prints small and the half-width CHAR_SPACER
// misses the right alignment. PrintMoneyAmount (money.c:138) → FONT_NORMAL.)
const FONT_NORMAL = 1;
const COLOR_BG_FG_SHADOW: [number, number, number] = [1, 2, 3];

let _moneyBoxWindowId = -1;

/** 1:1 decomp `DrawMoneyBox(amount, x, y)` (money.c:117).
 *  Add window 10×2 at (x+1, y+1), fill, draw frame border, print amount with ¥. */
export function DrawMoneyBox(amount: number, x: number, y: number): void {
  if (_moneyBoxWindowId >= 0) {
    // Already shown, just refresh content.
    ChangeAmountInMoneyBox(amount);
    return;
  }
  const tmpl: WindowTemplate = {
    bg: 0, tilemapLeft: x + 1, tilemapTop: y + 1,
    width: 10, height: 2, paletteNum: 15 /* std menu */, baseBlock: 0x8,
  };
  _moneyBoxWindowId = AddWindow(tmpl);
  if (_moneyBoxWindowId < 0) return;
  // 1:1 decomp DrawMoneyBox (money.c:166-177): FillWindowPixelBuffer(PIXEL_FILL(0)),
  // PutWindowTilemap, CopyWindowToVram(COPYWIN_MAP), then
  // PrintMoneyAmountInMoneyBoxWithBorder(wid, 0x214, 14, amount), which draws the frame
  // + prints the amount, then AddMoneyLabelObject (MONEY label).
  FillWindowPixelBuffer(_moneyBoxWindowId, 0x00 /* PIXEL_FILL(0) */);
  PutWindowTilemap(_moneyBoxWindowId);
  CopyWindowToVram(_moneyBoxWindowId, 1 /* COPYWIN_MAP */);
  PrintMoneyAmountInMoneyBoxWithBorder(_moneyBoxWindowId, 0x214, 14, amount);
  // 1:1 pokeemerald/src/money.c:176 : (8*x)+19, (8*y)+11.
  AddMoneyLabelObject((8 * x) + 19, (8 * y) + 11);
}

/** 1:1 decomp `HideMoneyBox` (money.c:130). */
export function HideMoneyBox(): void {
  if (_moneyBoxWindowId < 0) return;
  // 1:1 decomp money.c:179: RemoveMoneyLabelObject() first.
  RemoveMoneyLabelObject();
  ClearStdWindowAndFrame(_moneyBoxWindowId, true);
  RemoveWindow(_moneyBoxWindowId);
  _moneyBoxWindowId = -1;
}

/** 1:1 decomp `ChangeAmountInMoneyBox(amount)` (money.c:112). */
export function ChangeAmountInMoneyBox(amount: number): void {
  if (_moneyBoxWindowId < 0) return;
  FillWindowPixelBuffer(_moneyBoxWindowId, 0x11);
  _printAmountInMoneyBox(amount);
  CopyWindowToVram(_moneyBoxWindowId, 2 /* COPYWIN_GFX */);
}

/** 1:1 decomp `PrintMoneyAmount(windowId, x, y, amount, speed)` (money.c:138):
 *  ConvertIntToDecimalStringN(LEFT_ALIGN, 6) → pad `CHAR_SPACER` on the left (6-wide field
 *  = right alignment) → StringExpandPlaceholders(gText_PokedollarVar1 = "{STR_VAR_1}¥").
 *  The currency symbol is **¥** (decomp charmap), NOT `₽` (unmapped Unicode).
 *
 *  Operates on a GIVEN `windowId` (1:1): the shop calls it on its WIN_MONEY window; the
 *  overworld money box passes `_moneyBoxWindowId`. */
export function PrintMoneyAmount(windowId: number, x: number, y: number, amount: number, speed: number): void {
  if (windowId < 0) return;
  const numStr = String(amount >>> 0);
  const pad = Math.max(0, 6 - numStr.length);
  const text = CHAR_SPACER_STR.repeat(pad) + numStr + '¥';
  AddTextPrinterParameterized3(windowId, FONT_NORMAL, x, y, COLOR_BG_FG_SHADOW, speed, text);
}

/** 1:1 decomp `PrintMoneyAmountInMoneyBox(windowId, amount, speed)` (money.c:133). */
export function PrintMoneyAmountInMoneyBox(windowId: number, amount: number, speed: number): void {
  PrintMoneyAmount(windowId, 38, 1, amount, speed);
}

/** 1:1 decomp `PrintMoneyAmountInMoneyBoxWithBorder(windowId, tileStart, pallete, amount)`
 *  (money.c:155). THIS is the function (tile/palette PARAMETERIZED) that the buy menu calls
 *  with (1, 13) on its own WIN_MONEY window. */
export function PrintMoneyAmountInMoneyBoxWithBorder(windowId: number, tileStart: number, pallete: number, amount: number): void {
  DrawStdFrameWithCustomTileAndPalette(windowId, false, tileStart, pallete);
  PrintMoneyAmountInMoneyBox(windowId, amount, 0);
}

/** Overworld money box (= _moneyBoxWindowId) — applies `PrintMoneyAmountInMoneyBox`. */
function _printAmountInMoneyBox(amount: number): void {
  PrintMoneyAmountInMoneyBox(_moneyBoxWindowId, amount, 0);
}

// ─── Label "MONEY" (sprite) — 1:1 decomp money.c:187-197 ────────────────────
// gSpriteSheet_MoneyLabel = graphics/interface/money.png (WIDE 32×16, 4bpp), tag
// TAG_MONEY (= 2120 here). Asset loaded async (PNG) + cached at module level.
const TAG_MONEY_LABEL = 2120;
let sMoneyLabelSpriteId = -1;            // 1:1 decomp money.c `sMoneyLabelSpriteId`
let _moneyLabelTiles: Uint8Array | null = null;
let _moneyLabelPal: Uint16Array | null = null;
let _moneyLabelLoading = false;

/** Preloads the MONEY label asset (money.png). Idempotent, cached. To be called
 *  before the 1st AddMoneyLabelObject (shop: at asset load; bag: on entering
 *  sell mode). */
export async function PreloadMoneyLabelAsset(): Promise<void> {
  if (_moneyLabelTiles || _moneyLabelLoading) return;
  _moneyLabelLoading = true;
  try {
    const [tiles, pal] = await Promise.all([
      loadTileBin('/decomp/em/shop/money.png', 4),
      extractPngPlte('/decomp/em/shop/money.png'),
    ]);
    _moneyLabelTiles = tiles;
    _moneyLabelPal = pal ?? new Uint16Array(16);
  } finally {
    _moneyLabelLoading = false;
  }
}

/** 1:1 decomp `void AddMoneyLabelObject(u16 x, u16 y)` (money.c:187):
 *  ```c
 *  LoadCompressedSpriteSheet(&sSpriteSheet_MoneyLabel);
 *  LoadCompressedSpritePalette(&sSpritePalette_MoneyLabel);
 *  sMoneyLabelSpriteId = CreateSprite(&sSpriteTemplate_MoneyLabel, x, y, 0);
 *  ```
 *  WIDE 32×16 sprite (shape 1 size 2), priority 0. If the asset is not loaded yet,
 *  we trigger the preload (sprite on the next call). */
export function AddMoneyLabelObject(x: number, y: number): void {
  RemoveMoneyLabelObject();
  if (!_moneyLabelTiles || !_moneyLabelPal) { void PreloadMoneyLabelAsset(); return; }
  const tilesKey = `__moneyLabelTiles_${TAG_MONEY_LABEL}`;
  const palKey = `__moneyLabelPal_${TAG_MONEY_LABEL}`;
  assetCache.set(tilesKey, _moneyLabelTiles);
  assetCache.set(palKey, _moneyLabelPal);
  LoadCompressedSpriteSheet({ data: tilesKey, size: _moneyLabelTiles.length, tag: TAG_MONEY_LABEL });
  LoadSpritePalette({ data: palKey, tag: TAG_MONEY_LABEL });
  const tileStartRaw = GetSpriteTileStartByTag(TAG_MONEY_LABEL);
  const tileStart = tileStartRaw === 0xFFFF ? 0 : tileStartRaw;
  const palBankRaw = IndexOfSpritePaletteTag(TAG_MONEY_LABEL);
  const palBank = palBankRaw === 0xFF ? 0 : palBankRaw;
  const rt = getRuntime() as unknown as {
    CreateSpriteAtOam: (c: Record<string, number>) => { spriteId: number };
    gSprites?: Array<{ oamIndex: number } | undefined>;
    gba?: { oam?: Array<{ priority: number }> };
  } | null;
  if (!rt) return;
  // sOamData_MoneyLabel : shape H_RECTANGLE(1) size 2 = 32×16, 4bpp, priority 0.
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: tileStart, paletteBank: palBank, x, y, shape: 1, size: 2, priority: 0, subpriority: 0,
  });
  sMoneyLabelSpriteId = spriteId;
  const spr = rt.gSprites?.[spriteId];
  if (spr) { const o = rt.gba?.oam?.[spr.oamIndex]; if (o) o.priority = 0; }
}

/** 1:1 decomp `void RemoveMoneyLabelObject(void)` (money.c:194). */
export function RemoveMoneyLabelObject(): void {
  if (sMoneyLabelSpriteId < 0) return;
  FreeSpriteTilesByTag(TAG_MONEY_LABEL);
  FreeSpritePaletteByTag(TAG_MONEY_LABEL);
  DestroySprite(sMoneyLabelSpriteId);
  sMoneyLabelSpriteId = -1;
}

// Registers the money box helpers on globalThis.__moneyBoxUI: read by the money-box opcodes
// of scrcmd.ts via a LAZY globalThis access (anti-cycle pattern scrcmd↔money).
// `??=` + assign → coexists with the coins registration (coins.ts), order-independent.
{
  const api = ((globalThis as Record<string, unknown>).__moneyBoxUI ??= {}) as Record<string, unknown>;
  api.DrawMoneyBox = DrawMoneyBox;
  api.HideMoneyBox = HideMoneyBox;
  api.ChangeAmountInMoneyBox = ChangeAmountInMoneyBox;
  api._getMoney = GetMoney;
}
