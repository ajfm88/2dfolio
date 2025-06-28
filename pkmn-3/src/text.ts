/**
 * text.ts — 1:1 mirror (PARTIAL, in progress) of `decomp/src/text.c` (+ include/text.h).
 *
 * The byte-level RENDERER of text.c (RenderText / RunTextPrinters / AddTextPrinter /
 * DecompressGlyph_* / CopyGlyphToWindow) is ALREADY ported on the `engine/ui` side:
 *   - `gba-text-printer.ts`: `runTextPrinter` (= RenderText, text.c:934), the
 *     `RENDER_STATE_*`, `addTextPrinter` (= AddTextPrinter), `encodeStringForFont`,
 *     the glyphs (HW layer: window/blit/DMA).
 *   - `gba-text-system.ts` : `AddTextPrinterParameterized` / `AddTextPrinterForMessage`.
 * This mirror module will eventually absorb this code (1:1 relocation). For now it carries
 * ONLY what unblocks the 1:1 TEXT migration (cf.
 * docs/TEXT-DATA-1TO1-MIGRATION-PLAN.md):
 *   - the switch flag `__USE_DECOMP_TEXT__` (style `__USE_DECOMP_BATTLE_LOOP__`);
 *   - `encodeOwTextSource` = core of STAGE 1 (source→bytes charmap encoder 1:1),
 *     de-risked by an EQUIVALENCE check against the ASCII path (cf. plan).
 */
import {
  PLACEHOLDER_BEGIN, EOS,
  PLACEHOLDER_ID_STRING_VAR_1, PLACEHOLDER_ID_STRING_VAR_2, PLACEHOLDER_ID_STRING_VAR_3,
  PLACEHOLDER_ID_PLAYER, PLACEHOLDER_ID_RIVAL, PLACEHOLDER_ID_KUN,
  CHAR_NEWLINE, CHAR_DYNAMIC, CHAR_KEYPAD_ICON, CHAR_EXTRA_SYMBOL,
  CHAR_PROMPT_SCROLL, CHAR_PROMPT_CLEAR,
  EXT_CTRL_CODE_BEGIN, EXT_CTRL_CODE_COLOR, EXT_CTRL_CODE_HIGHLIGHT, EXT_CTRL_CODE_SHADOW,
  EXT_CTRL_CODE_COLOR_HIGHLIGHT_SHADOW, EXT_CTRL_CODE_PALETTE, EXT_CTRL_CODE_FONT,
  EXT_CTRL_CODE_PAUSE, EXT_CTRL_CODE_PAUSE_UNTIL_PRESS, EXT_CTRL_CODE_ESCAPE, EXT_CTRL_CODE_SHIFT_RIGHT, EXT_CTRL_CODE_SHIFT_DOWN,
  EXT_CTRL_CODE_PLAY_BGM, EXT_CTRL_CODE_PLAY_SE, EXT_CTRL_CODE_WAIT_SE, EXT_CTRL_CODE_CLEAR, EXT_CTRL_CODE_SKIP,
  EXT_CTRL_CODE_CLEAR_TO, EXT_CTRL_CODE_MIN_LETTER_SPACING, EXT_CTRL_CODE_JPN, EXT_CTRL_CODE_ENG,
} from '../include/constants/characters';
// window.c struct (Window pixel-buffer + primitives) — relocated into window.ts
// (MIRROR Stage 2). The renderer (below) consumes it. text↔window cycle is
// runtime-safe (uses inside functions, never at the top level).
import {
  type Window, scrollWindow, fillWindowPixelBuffer, fillWindowPixelRect,
} from './window';
// 1:1 decomp: GetPlayerTextSpeed (menu.c:474) used by RenderText SCROLL. Home file =
// mirror `menu.ts`. text↔menu cycle is runtime-safe (text.c calls GetPlayerTextSpeed).
import { GetPlayerTextSpeed } from './menu';
import { getWindowById } from './window';
import { gStringVar1, gStringVar2, gStringVar3, gStringVar4, StringCopy } from '../include/string_util';
import { PLAYER_NAME_LENGTH } from '../include/constants/global';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import { DynamicPlaceholderTextUtil_GetPlaceholderPtr } from './dynamic_placeholder_text_util';
// 1:1 decomp: TextPrinterWait*/RENDER_STATE_WAIT_SE call PlaySE(SE_SELECT) /
// IsSEPlaying (sound.c). text.ts↔decomp-globals cycle is runtime-safe (calls inside
// functions, never at the top level). SE_SELECT = constants/songs.h.
import { PlaySE, IsSEPlaying, getRuntime } from '../harness/runtime/decomp-globals';
import { SE_SELECT } from '../include/constants/songs';
// SE_*/MUS_* resolution → numeric id for the encoding of {PLAY_SE X}/{PLAY_BGM X}
// (decomp-constants = leaf: imports only include/constants/* — no cycle).
import { resolveDecompConstant } from '../harness/runtime/decomp-constants';
// Byte TEXT migration: inits the charmap of the strings.ts mirror (gText_ExpandedPlaceholder_*
// FR + EncodePlayerName) — called by loadFontData once the charmap is loaded.
import { InitTextData } from '../include/strings';

// NB: TEXT migration by DIRECT FLIP (user decision 2026-06-06, no flag / 2-path).
// The whole OW text system switches to byte-level 1:1; no `__USE_DECOMP_TEXT__`.

// ════════════════════════════════════════════════════════════════════════════
//  STAGE 1 (core) — source→bytes charmap encoder 1:1 (= runtime equivalent of the
//  decomp's `_("…")` preprocessor + charmap.txt, for the token format of OUR
//  extraction `auto-asm/data/**`). TRANSITIONAL BRIDGE: when the extraction
//  regenerates the data as native bytes (full Stage 1), this build-time encoding
//  will replace this runtime-encode. NON-BREAKING: nothing live calls it.
// ════════════════════════════════════════════════════════════════════════════

/** Placeholder tokens of OUR OW format → `PLACEHOLDER_ID_*` (1:1 decomp).
 *  `{STR_VAR_N}`/`{PLAYER}`/`{RIVAL}`/`{KUN}` = the ones resolved by
 *  `StringExpandPlaceholders` (string_util.ts). The other tokens (`{COLOR}`,
 *  `{LV_2}`…) are NOT placeholders → they stay in the literal segments
 *  (handled by `encodeStringForFont`: ext-ctrl-codes / EXTRA_SYMBOL / glyphs). */
const OW_PLACEHOLDER_TOKENS: Readonly<Record<string, number>> = {
  STR_VAR_1: PLACEHOLDER_ID_STRING_VAR_1,
  STR_VAR_2: PLACEHOLDER_ID_STRING_VAR_2,
  STR_VAR_3: PLACEHOLDER_ID_STRING_VAR_3,
  PLAYER: PLACEHOLDER_ID_PLAYER,
  RIVAL: PLACEHOLDER_ID_RIVAL,
  KUN: PLACEHOLDER_ID_KUN,
};

/**
 * Encodes an OW text source (our format: JS-string + `{…}` tokens + `\n`/`\l`/`\p`)
 * into charmap bytes, 1:1 like the decomp's byte template:
 *   - `{STR_VAR_1}` → `[PLACEHOLDER_BEGIN(0xFD), PLACEHOLDER_ID_STRING_VAR_1]`, etc.
 *   - everything else (glyphs, `\n`→0xFE, `\l`/`\p`, `{COLOR}`/`{LV_2}`/… ext-ctrl)
 *     → delegated to `encodeStringForFont` (= canonical charmap encoder, 0 dup).
 * Ends with EOS (0xFF). The result passed to `StringExpandPlaceholders` (string_util.ts)
 * produces the SAME bytes as the ASCII path (checked by equivalence — cf. plan §Stage 1).
 *
 * Modelled on `encodeTemplate` (battle-message.ts): we scan the placeholder tokens
 * and flush the literal segments to `encodeStringForFont` (stripping its EOS).
 */
export function encodeOwTextSource(src: string, charmap: Record<string, number>): Uint8Array {
  const out: number[] = [];
  let segStart = 0;

  const flushSeg = (end: number): void => {
    if (end <= segStart) return;
    const segBytes = encodeStringForFont(src.slice(segStart, end), charmap);
    for (let k = 0; k < segBytes.length; k++) {
      if (segBytes[k] === EOS) break; // encodeStringForFont appends an EOS → we strip it
      out.push(segBytes[k]);
    }
  };

  let i = 0;
  while (i < src.length) {
    if (src[i] === '{') {
      const close = src.indexOf('}', i + 1);
      if (close > i) {
        const token = src.slice(i + 1, close).trim();
        const id = OW_PLACEHOLDER_TOKENS[token];
        if (id !== undefined) {
          flushSeg(i);                       // encodes the literal before the placeholder
          out.push(PLACEHOLDER_BEGIN, id);   // [0xFD, PLACEHOLDER_ID_*]
          i = close + 1;
          segStart = i;
          continue;
        }
        // {DYNAMIC <n>} → [CHAR_DYNAMIC(0xF7), n] : DYNAMIC placeholder 1:1
        // (dynamic_placeholder_text_util.c). Variable index (≠ fixed STR_VAR). The
        // renderer / DynamicPlaceholderTextUtil_ExpandPlaceholders substitutes the
        // buffer sStringPointers[n]. Only appears in the stats layouts of the summary.
        const dyn = /^DYNAMIC\s+(\d+)$/.exec(token);
        if (dyn) {
          flushSeg(i);
          out.push(CHAR_DYNAMIC, parseInt(dyn[1], 10) & 0xFF);
          i = close + 1;
          segStart = i;
          continue;
        }
        // Non-placeholder token ({COLOR}/{LV_2}/…): stays in the segment → handled
        // by encodeStringForFont at the next flush.
      }
    }
    i++;
  }
  flushSeg(src.length);
  out.push(EOS);
  return new Uint8Array(out);
}

/**
 * Wrapper of `encodeOwTextSource` that resolves the OW charmap (getOwCharmap, loaded
 * at boot) — = our "preproc" at the point of use (getText). Strips the trailing `$`
 * (decomp format EOS; the EOS is re-added by the encoder). If the charmap is not
 * yet loaded, encodes best-effort (empty charmap → spaces); the caller (getText)
 * does NOT cache in that case → clean re-encoding afterwards.
 */
export function encodeOwText(src: string): Uint8Array {
  const cm = getOwCharmap();
  return encodeOwTextSource(src.replace(/\$$/, ''), cm ?? {});
}

/** True if the OW charmap is loaded (= encodeOwText produces valid bytes). */
export function isOwCharmapReady(): boolean {
  return getOwCharmap() !== null;
}

let _reverseCharmap: Map<number, string> | null = null;

/**
 * Decodes charmap bytes → READABLE JS-string (best-effort, for devtools / debug).
 * Skips control sequences (0xFC ext-ctrl + args via GetExtCtrlCodeLength,
 * 0xFD placeholder + id). NOT a 1:1 decomp path — inspection tool only.
 */
export function decodeOwBytes(bytes: Uint8Array): string {
  const cm = getOwCharmap();
  if (!cm) return '';
  if (!_reverseCharmap) {
    _reverseCharmap = new Map();
    // The FR charmap reuses kana byte slots for accented Latin glyphs (e.g. byte 6 = 'É' AND
    // 'か'). A naive last-wins reverse-map rendered 'É' → 'か' (RÉMI → RかMI). Since a kana
    // NEVER appears in French text, we PROTECT a Latin glyph (codepoint < 0x3000) already
    // mapped against being overwritten by a kana; everything else keeps the original
    // last-wins behaviour.
    for (const ch of Object.keys(cm)) {
      const b = cm[ch];
      const existing = _reverseCharmap.get(b);
      if (existing !== undefined) {
        const oldIsLatin = (existing.codePointAt(0) ?? 0) < 0x3000;
        const newIsLatin = (ch.codePointAt(0) ?? 0) < 0x3000;
        if (oldIsLatin && !newIsLatin) continue;  // do not let a kana overwrite a Latin glyph
      }
      _reverseCharmap.set(b, ch);
    }
  }
  let out = '';
  let i = 0;
  while (i < bytes.length && bytes[i] !== EOS) {
    const b = bytes[i];
    if (b === 0xFC) { i += 2; continue; }          // ext-ctrl (code + ≥1 arg) — best-effort skip
    if (b === PLACEHOLDER_BEGIN) { i += 2; continue; } // placeholder (already resolved in principle)
    out += _reverseCharmap.get(b) ?? '';
    i++;
  }
  return out;
}

// ════════════════════════════════════════════════════════════════════════════
//  Bridge gStringVar / playerName — relocated from engine/system/string-buffers
//  (2026-06-26, dissolution of the last file of engine/system/). PORT-GLUE: these
//  accessors encode a readable SOURCE (mon/item name, number, player name) into
//  charmap bytes via encodeOwText (= our runtime preproc), then write the EWRAM
//  buffers gStringVarN / gSaveBlock2Ptr->playerName. The decomp does this encoding
//  at COMPILE-TIME (`_("…")`) → no real 1:1 home file; the cycle-safe home file is
//  HERE (local encode/decode, gStringVarN already imported).
// ════════════════════════════════════════════════════════════════════════════

/** The byte buffer `gStringVarN` (stable reference, mutable contents). */
function _buf(n: number): Uint8Array | undefined {
  switch (n) {
    case 1: return gStringVar1;
    case 2: return gStringVar2;
    case 3: return gStringVar3;
    case 4: return gStringVar4;
    default: return undefined;
  }
}

/** Fills `gStringVarN`: encodes the source `value` into charmap bytes (preproc)
 *  then StringCopy into the byte buffer. */
export function setStringVar(n: number, value: string): void {
  const buf = _buf(n);
  if (buf) StringCopy(buf, encodeOwText(value));
}

/** Reads `gStringVarN` decoded → readable JS-string (best-effort, devtools / callers
 *  still on string not yet migrated). */
export function getStringVar(n: number): string {
  const buf = _buf(n);
  return buf ? decodeOwBytes(buf) : '';
}

/** Clears the 4 buffers (sets EOS at the head). */
export function clearStringVars(): void {
  for (let n = 1; n <= 4; n++) {
    const b = _buf(n);
    if (b) b[0] = EOS;
  }
}

// ─── gSaveBlock2Ptr->playerName accessors (charmap byte storage) ─────────────
// 1:1 decomp: `u8 playerName[PLAYER_NAME_LENGTH + 1]` (charmap). Our save =
// JSON.stringify → we store `number[]` (JSON round-trip, like gSaveBlock1->flags;
// a Uint8Array does not round-trip). Robust to the LEGACY format (old save =
// string): they decode/encode on the fly.

/** Charmap bytes of the player name (`u8*` view, 1:1 `gSaveBlock2Ptr->playerName`). */
export function GetPlayerName(): Uint8Array {
  const pn = (gSaveBlock2Ptr as { playerName?: unknown }).playerName;
  if (pn instanceof Uint8Array) return pn;
  if (Array.isArray(pn)) return Uint8Array.from(pn as number[]);
  if (typeof pn === 'string') return encodeOwText(pn);   // legacy save (string)
  return new Uint8Array([EOS]);
}

/** Player name decoded to a JS-string (transitional — callers not yet byte-native).
 *  The decoding is accent-correct (cf. fix decodeOwBytes Latin glyph vs kana). */
export function GetPlayerNameString(): string {
  const pn = (gSaveBlock2Ptr as { playerName?: unknown }).playerName;
  if (typeof pn === 'string') return pn;                 // legacy save (string)
  return decodeOwBytes(GetPlayerName());
}

/** Writes `gSaveBlock2Ptr->playerName`: encodes `name` (readable) into charmap bytes,
 *  truncated to PLAYER_NAME_LENGTH + the terminating EOS (1:1 `StringCopy(playerName, src)`). */
export function SetPlayerName(name: string | Uint8Array): void {
  const bytes = typeof name === 'string' ? encodeOwText(name) : name;
  const out: number[] = [];
  for (let i = 0; i < PLAYER_NAME_LENGTH && i < bytes.length && bytes[i] !== EOS; i++) {
    out.push(bytes[i]);
  }
  out.push(EOS);
  (gSaveBlock2Ptr as { playerName?: number[] }).playerName = out;
}

// ════════════════════════════════════════════════════════════════════════════
//  RENDERER (relocation engine→mirror, WAVE 2 — 1:1 text.c / text.h).
//  The glyph/blit layer (DecompressGlyph/CopyGlyphToWindow/glyph gfx) stays
//  provided by engine/ui; HERE = the LOGIC (font attributes, structs,
//  measurements, state machine). Sub-wave 2b-1: font attributes (data-driven).
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `include/text.h:10-21` enum FontIds. */
export const FONT_SMALL = 0;
export const FONT_NORMAL = 1;
export const FONT_SHORT = 2;
export const FONT_SHORT_COPY_1 = 3;
export const FONT_SHORT_COPY_2 = 4;
export const FONT_SHORT_COPY_3 = 5;
export const FONT_BRAILLE = 6;
export const FONT_NARROW = 7;
export const FONT_SMALL_NARROW = 8;
export const FONT_BOLD = 9;

/** 1:1 decomp `#define TEXT_SKIP_DRAW 0xFF` (text.h:8). Sentinel `speed` =
 *  "load all the text at once but do not copy it to VRAM". */
export const TEXT_SKIP_DRAW = 0xFF;

/** 1:1 decomp `include/text.h:42-51` enum (attributeId of GetFontAttribute). */
export const FONTATTR_MAX_LETTER_WIDTH = 0;
export const FONTATTR_MAX_LETTER_HEIGHT = 1;
export const FONTATTR_LETTER_SPACING = 2;
export const FONTATTR_LINE_SPACING = 3;
export const FONTATTR_UNKNOWN = 4;
export const FONTATTR_COLOR_FOREGROUND = 5;
export const FONTATTR_COLOR_BACKGROUND = 6;
export const FONTATTR_COLOR_SHADOW = 7;

/** 1:1 decomp `include/text.h:97-108 struct FontInfo` (without `fontFunction`,
 *  added in sub-wave 2c with RenderFont/FontFunc_*). */
export interface FontInfo {
  maxLetterWidth: number;
  maxLetterHeight: number;
  letterSpacing: number;
  lineSpacing: number;
  unk: number;
  fgColor: number;
  bgColor: number;
  shadowColor: number;
}

/** 1:1 decomp `src/text.c:119-221 sFontInfos[]`. Indexed by FONT_*; `.unk`
 *  not initialised in the decomp (= 0); `.fontFunction` omitted (rendering = engine
 *  until sub-wave 2c). Values copied EXACTLY from the decomp. */
const sFontInfos: ReadonlyArray<FontInfo> = [
  /* [FONT_SMALL]        */ { maxLetterWidth: 5, maxLetterHeight: 12, letterSpacing: 0, lineSpacing: 0, unk: 0, fgColor: 2, bgColor: 1, shadowColor: 3 },
  /* [FONT_NORMAL]       */ { maxLetterWidth: 6, maxLetterHeight: 16, letterSpacing: 0, lineSpacing: 0, unk: 0, fgColor: 2, bgColor: 1, shadowColor: 3 },
  /* [FONT_SHORT]        */ { maxLetterWidth: 6, maxLetterHeight: 14, letterSpacing: 0, lineSpacing: 0, unk: 0, fgColor: 2, bgColor: 1, shadowColor: 3 },
  /* [FONT_SHORT_COPY_1] */ { maxLetterWidth: 6, maxLetterHeight: 14, letterSpacing: 0, lineSpacing: 0, unk: 0, fgColor: 2, bgColor: 1, shadowColor: 3 },
  /* [FONT_SHORT_COPY_2] */ { maxLetterWidth: 6, maxLetterHeight: 14, letterSpacing: 0, lineSpacing: 0, unk: 0, fgColor: 2, bgColor: 1, shadowColor: 3 },
  /* [FONT_SHORT_COPY_3] */ { maxLetterWidth: 6, maxLetterHeight: 14, letterSpacing: 0, lineSpacing: 0, unk: 0, fgColor: 2, bgColor: 1, shadowColor: 3 },
  /* [FONT_BRAILLE]      */ { maxLetterWidth: 8, maxLetterHeight: 16, letterSpacing: 0, lineSpacing: 8, unk: 0, fgColor: 2, bgColor: 1, shadowColor: 3 },
  /* [FONT_NARROW]       */ { maxLetterWidth: 5, maxLetterHeight: 16, letterSpacing: 0, lineSpacing: 0, unk: 0, fgColor: 2, bgColor: 1, shadowColor: 3 },
  /* [FONT_SMALL_NARROW] */ { maxLetterWidth: 5, maxLetterHeight: 8, letterSpacing: 0, lineSpacing: 0, unk: 0, fgColor: 2, bgColor: 1, shadowColor: 3 },
  /* [FONT_BOLD]         */ { maxLetterWidth: 8, maxLetterHeight: 8, letterSpacing: 0, lineSpacing: 0, unk: 0, fgColor: 1, bgColor: 2, shadowColor: 15 },
];

/** 1:1 decomp `src/text.c:1645 GetFontAttribute(u8 fontId, u8 attributeId)`.
 *  Pure switch → `sFontInfos[fontId].<field>`. attributeId outside the enum → 0. */
export function GetFontAttribute(fontId: number, attributeId: number): number {
  let result = 0;
  const f = sFontInfos[fontId];
  if (!f) return 0;
  switch (attributeId) {
    case FONTATTR_MAX_LETTER_WIDTH: result = f.maxLetterWidth; break;
    case FONTATTR_MAX_LETTER_HEIGHT: result = f.maxLetterHeight; break;
    case FONTATTR_LETTER_SPACING: result = f.letterSpacing; break;
    case FONTATTR_LINE_SPACING: result = f.lineSpacing; break;
    case FONTATTR_UNKNOWN: result = f.unk; break;
    case FONTATTR_COLOR_FOREGROUND: result = f.fgColor; break;
    case FONTATTR_COLOR_BACKGROUND: result = f.bgColor; break;
    case FONTATTR_COLOR_SHADOW: result = f.shadowColor; break;
  }
  return result;
}

/** 1:1 decomp `src/text.c:223-235 sMenuCursorDimensions[][2]` ([w, h] per fontId).
 *  FONT_BOLD not initialised in the decomp (= {0, 0}). */
const sMenuCursorDimensions: ReadonlyArray<readonly [number, number]> = [
  /* [FONT_SMALL]        */ [8, 12],
  /* [FONT_NORMAL]       */ [8, 15],
  /* [FONT_SHORT]        */ [8, 14],
  /* [FONT_SHORT_COPY_1] */ [8, 14],
  /* [FONT_SHORT_COPY_2] */ [8, 14],
  /* [FONT_SHORT_COPY_3] */ [8, 14],
  /* [FONT_BRAILLE]      */ [8, 16],
  /* [FONT_NARROW]       */ [8, 15],
  /* [FONT_SMALL_NARROW] */ [8, 8],
  /* [FONT_BOLD]         */ [0, 0],
];

/** 1:1 decomp `src/text.c:1678 GetMenuCursorDimensionByFont(u8 fontId,
 *  u8 whichDimension)` = `sMenuCursorDimensions[fontId][whichDimension]`. */
export function GetMenuCursorDimensionByFont(fontId: number, whichDimension: number): number {
  return sMenuCursorDimensions[fontId]?.[whichDimension] ?? 0;
}

// ════════════════════════════════════════════════════════════════════════════
//  Width measurement (GetStringWidth, 1:1 text.c) — sub-wave 2b-2.
//  The LOGIC lives here; the per-glyph WIDTH-TABLES (HW data) are provided by
//  engine via `getFontGlyphWidths(fontId)` (= decomp `gFontXLatinGlyphWidths`).
// ════════════════════════════════════════════════════════════════════════════

type GlyphWidthFunc = (glyphId: number, isJapanese: boolean) => number;

// 1:1 decomp `GetGlyphWidth_*` (text.c:1717-1894). FR (isJapanese=0): table[glyphId].
// JP: 8 (Small/Normal/Narrow/SmallNarrow). isJapanese stays 0 in FR/OW except
// EXT_CTRL_CODE_JPN (never in our FR data).
function GetGlyphWidth_Small(glyphId: number, isJapanese: boolean): number {
  return isJapanese ? 8 : (getFontGlyphWidths(FONT_SMALL)[glyphId] ?? 0);
}
function GetGlyphWidth_Normal(glyphId: number, isJapanese: boolean): number {
  return isJapanese ? 8 : (getFontGlyphWidths(FONT_NORMAL)[glyphId] ?? 0);
}
function GetGlyphWidth_Short(_glyphId: number, _isJapanese: boolean): number {
  // decomp: JP → gFontShortJapaneseGlyphWidths; no JP table on the engine side →
  // Latin table for both (inactive in FR, isJapanese=0).
  return getFontGlyphWidths(FONT_SHORT)[_glyphId] ?? 0;
}
function GetGlyphWidth_Narrow(glyphId: number, isJapanese: boolean): number {
  return isJapanese ? 8 : (getFontGlyphWidths(FONT_NARROW)[glyphId] ?? 0);
}
function GetGlyphWidth_SmallNarrow(glyphId: number, isJapanese: boolean): number {
  return isJapanese ? 8 : (getFontGlyphWidths(FONT_SMALL_NARROW)[glyphId] ?? 0);
}

/** 1:1 decomp `src/text.c:82 sGlyphWidthFuncs[]`. FONT_BRAILLE OMITTED
 *  (GetGlyphWidth_Braille = braille.c not ported; FONT_BRAILLE never measured in OW
 *  → GetFontWidthFunc null → width 0, as the decomp does if func == NULL). */
const sGlyphWidthFuncs: ReadonlyArray<{ fontId: number; func: GlyphWidthFunc }> = [
  { fontId: FONT_SMALL, func: GetGlyphWidth_Small },
  { fontId: FONT_NORMAL, func: GetGlyphWidth_Normal },
  { fontId: FONT_SHORT, func: GetGlyphWidth_Short },
  { fontId: FONT_SHORT_COPY_1, func: GetGlyphWidth_Short },
  { fontId: FONT_SHORT_COPY_2, func: GetGlyphWidth_Short },
  { fontId: FONT_SHORT_COPY_3, func: GetGlyphWidth_Short },
  { fontId: FONT_NARROW, func: GetGlyphWidth_Narrow },
  { fontId: FONT_SMALL_NARROW, func: GetGlyphWidth_SmallNarrow },
];

/** 1:1 decomp `src/text.c:1315 GetFontWidthFunc(u8 fontId)`. */
function GetFontWidthFunc(fontId: number): GlyphWidthFunc | null {
  for (const e of sGlyphWidthFuncs) if (fontId === e.fontId) return e.func;
  return null;
}

/** 1:1 decomp `src/text.c:100-115 sKeypadIcons[]` — table {tileOffset,width,height}
 *  indexed by CHAR_* (id = 2nd byte after CHAR_KEYPAD_ICON, cf. charmap.txt:1001-1013
 *  A_BUTTON=F8 00 … DPAD_NONE=F8 0C). The `tileOffset` (tile index 16/row in
 *  keypad_icons.png) is used by the offline build (extract-keypad-icons.mjs) which already
 *  crops the pixels; at runtime we read `keypadIconPixels` + `width` (8/16/24 px, h=12). */
const sKeypadIcons: ReadonlyArray<{ tileOffset: number; width: number; height: number }> = [
  { tileOffset: 0x00, width: 8,  height: 12 }, // CHAR_A_BUTTON
  { tileOffset: 0x01, width: 8,  height: 12 }, // CHAR_B_BUTTON
  { tileOffset: 0x02, width: 16, height: 12 }, // CHAR_L_BUTTON
  { tileOffset: 0x04, width: 16, height: 12 }, // CHAR_R_BUTTON
  { tileOffset: 0x06, width: 24, height: 12 }, // CHAR_START_BUTTON
  { tileOffset: 0x09, width: 24, height: 12 }, // CHAR_SELECT_BUTTON
  { tileOffset: 0x0C, width: 8,  height: 12 }, // CHAR_DPAD_UP
  { tileOffset: 0x0D, width: 8,  height: 12 }, // CHAR_DPAD_DOWN
  { tileOffset: 0x0E, width: 8,  height: 12 }, // CHAR_DPAD_LEFT
  { tileOffset: 0x0F, width: 8,  height: 12 }, // CHAR_DPAD_RIGHT
  { tileOffset: 0x20, width: 8,  height: 12 }, // CHAR_DPAD_UPDOWN
  { tileOffset: 0x21, width: 8,  height: 12 }, // CHAR_DPAD_LEFTRIGHT
  { tileOffset: 0x22, width: 8,  height: 12 }, // CHAR_DPAD_NONE
];
/** 1:1 decomp `src/text.c:1630 GetKeypadIconWidth` = `sKeypadIcons[id].width`. */
function GetKeypadIconWidth(keypadIconId: number): number {
  return sKeypadIcons[keypadIconId]?.width ?? 0;
}

/** Pre-cropped pixels of the 13 keypad icons (keypad_icons.png → keypad_icons.json via
 *  extract-keypad-icons.mjs), indexed by CHAR_* id. null before `loadFontData`.
 *  = `sKeypadIconTiles` (text.c:117), but decoded/cropped offline (same path as
 *  down_arrow.json / `downArrowPixels`). */
let keypadIconPixels: ReadonlyArray<{ width: number; height: number; pixels: number[][] }> | null = null;

/** 1:1 decomp `src/text.c:1609 DrawKeypadIcon` — blits the icon `keypadIconId` (A/B/L/R/
 *  START/SELECT/DPAD) into the window at (x, y), returns its width. Decomp:
 *  `BlitBitmapRectToWindow(...)` → `BlitBitmapRect4Bit(..., colorKey=0)` (blit.c:56) =
 *  else branch "skip pixels == colorKey" → idx 0 transparent, raw indices (NO
 *  fg/shadow remap, unlike font glyphs). SAME path as `blitArrowAt`
 *  (down arrow, colorKey 0). The tileOffset (sKeypadIcons) is already applied to the crop. */
function DrawKeypadIcon(w: Window, keypadIconId: number, x: number, y: number): number {
  const icon = keypadIconPixels?.[keypadIconId];
  if (!icon) return GetKeypadIconWidth(keypadIconId); // not loaded yet: still advance
  for (let py = 0; py < icon.height; py++) {
    const dstRowY = y + py;
    if (dstRowY < 0 || dstRowY >= w.heightPx) continue;
    const srcRow = icon.pixels[py];
    if (!srcRow) continue;
    const rowStart = dstRowY * w.widthPx;
    for (let px = 0; px < icon.width; px++) {
      const srcIdx = srcRow[px] ?? 0;
      if (srcIdx === 0) continue; // colorKey 0 = transparent (1:1 BlitBitmapRect4Bit else)
      const colX = x + px;
      if (colX < 0 || colX >= w.widthPx) continue;
      w.pixelBuffer[rowStart + colX] = srcIdx & 0x0F;
    }
  }
  w.needsFlush = true;
  return icon.width;
}

/**
 * 1:1 decomp `src/text.c:1328 GetStringWidth(u8 fontId, const u8 *str, s16 letterSpacing)`.
 * Measures the pixel width of `str` (multi-line = MAX of the lines, 1:1). Handles the
 * placeholders (gStringVar1-3 + CHAR_DYNAMIC), EXTRA_SYMBOL (0x100|sym), KEYPAD_ICON,
 * and every EXT_CTRL_CODE (correct per-code skip of args).
 *
 * ⚠️ SIGNATURE: order `(str, fontId, letterSpacing)` (≠ decomp `(fontId, str, …)`)
 * to stay compatible with the ~31 engine call-sites. The LOGIC is 1:1.
 * `str` accepts a source-string (encoded via charmap) OR charmap bytes.
 * The decomp switch's fallthrough (noFallthroughCasesInSwitch) is rendered by an
 * explicit per-code skip of args (COLOR_HIGHLIGHT_SHADOW=3, PLAY_BGM/SE=2, others=1).
 */
export function GetStringWidth(str: string | Uint8Array, fontId: number = FONT_NORMAL, letterSpacing = 0): number {
  const s = str instanceof Uint8Array ? str : encodeStringForFont(str, getOwCharmap() ?? {});

  let func = GetFontWidthFunc(fontId);
  if (func === null) return 0;

  let isJapanese = false;
  let minGlyphWidth = 0;
  let localLetterSpacing = letterSpacing === -1 ? GetFontAttribute(fontId, FONTATTR_LETTER_SPACING) : letterSpacing;
  let width = 0;
  let lineWidth = 0;
  let i = 0;

  // 1:1 decomp: adds a glyph to lineWidth (minGlyphWidth clamp OR Japanese
  // letterSpacing). `hasNext` = the decomp's `str[1] != EOS` (inactive in FR, isJapanese=0).
  const addGlyph = (gw: number, hasNext: boolean): void => {
    if (minGlyphWidth > 0) {
      lineWidth += gw < minGlyphWidth ? minGlyphWidth : gw;
    } else {
      lineWidth += gw;
      if (isJapanese && hasNext) lineWidth += localLetterSpacing;
    }
  };

  // 1:1 decomp: walk of a placeholder buffer (gStringVarN / dynamic ptr).
  const walkBuffer = (buf: Uint8Array): void => {
    let bp = 0;
    while (bp < buf.length && buf[bp] !== EOS) {
      const gw = func!(buf[bp], isJapanese);
      bp++;
      addGlyph(gw, isJapanese ? (s[i + 1] !== undefined && s[i + 1] !== EOS) : false);
    }
  };

  while (i < s.length && s[i] !== EOS) {
    const c = s[i];
    if (c === CHAR_NEWLINE) {
      if (lineWidth > width) width = lineWidth;
      lineWidth = 0;
    } else if (c === PLACEHOLDER_BEGIN || c === CHAR_DYNAMIC) {
      let buffer: Uint8Array | null = null;
      if (c === PLACEHOLDER_BEGIN) {
        const id = s[++i];
        if (id === PLACEHOLDER_ID_STRING_VAR_1) buffer = gStringVar1;
        else if (id === PLACEHOLDER_ID_STRING_VAR_2) buffer = gStringVar2;
        else if (id === PLACEHOLDER_ID_STRING_VAR_3) buffer = gStringVar3;
        else return 0;
        // decomp: no break → falls through to CHAR_DYNAMIC (buffer already set).
      }
      if (buffer === null) {
        // CHAR_DYNAMIC: ptr (Uint8Array byte-level) via DynamicPlaceholderTextUtil.
        const ptr = DynamicPlaceholderTextUtil_GetPlaceholderPtr(s[++i]);
        buffer = ptr ?? new Uint8Array([EOS]);
      }
      walkBuffer(buffer);
    } else if (c === EXT_CTRL_CODE_BEGIN) {
      const code = s[++i];
      switch (code) {
        case EXT_CTRL_CODE_COLOR_HIGHLIGHT_SHADOW: i += 3; break;  // 3 args
        case EXT_CTRL_CODE_PLAY_BGM:
        case EXT_CTRL_CODE_PLAY_SE: i += 2; break;                 // 2 args
        case EXT_CTRL_CODE_COLOR:
        case EXT_CTRL_CODE_HIGHLIGHT:
        case EXT_CTRL_CODE_SHADOW:
        case EXT_CTRL_CODE_PALETTE:
        case EXT_CTRL_CODE_PAUSE:
        case EXT_CTRL_CODE_ESCAPE:
        case EXT_CTRL_CODE_SHIFT_RIGHT:
        case EXT_CTRL_CODE_SHIFT_DOWN: i += 1; break;              // 1 arg
        case EXT_CTRL_CODE_FONT: {
          const fid = s[++i];
          func = GetFontWidthFunc(fid);
          if (func === null) return 0;
          if (letterSpacing === -1) localLetterSpacing = GetFontAttribute(fid, FONTATTR_LETTER_SPACING);
          break;
        }
        case EXT_CTRL_CODE_CLEAR: lineWidth += s[++i]; break;
        case EXT_CTRL_CODE_SKIP: lineWidth = s[++i]; break;
        case EXT_CTRL_CODE_CLEAR_TO: { const t = s[++i]; if (t > lineWidth) lineWidth = t; break; }
        case EXT_CTRL_CODE_MIN_LETTER_SPACING: minGlyphWidth = s[++i]; break;
        case EXT_CTRL_CODE_JPN: isJapanese = true; break;
        case EXT_CTRL_CODE_ENG: isJapanese = false; break;
        default: break;  // RESET_FONT/PAUSE_UNTIL_PRESS/WAIT_SE/FILL_WINDOW/… = 0 arg
      }
    } else if (c === CHAR_KEYPAD_ICON) {
      const gw = GetKeypadIconWidth(s[++i]);
      addGlyph(gw, false);
    } else if (c === CHAR_EXTRA_SYMBOL) {
      const gw = func(s[++i] | 0x100, isJapanese);
      addGlyph(gw, isJapanese ? (s[i + 1] !== undefined && s[i + 1] !== EOS) : false);
    } else if (c === CHAR_PROMPT_SCROLL || c === CHAR_PROMPT_CLEAR) {
      // 0 width (waits for button press).
    } else {
      const gw = func(c, isJapanese);
      addGlyph(gw, isJapanese ? (s[i + 1] !== undefined && s[i + 1] !== EOS) : false);
    }
    i++;
  }

  return lineWidth > width ? lineWidth : width;
}

/** 1:1 decomp `GetStringRightAlignXOffset(fontId, str, rightX)` (= rightX - width). */
export function GetStringRightAlignXOffset(str: string | Uint8Array, rightX: number, fontId: number = FONT_NORMAL): number {
  return rightX - GetStringWidth(str, fontId);
}

/** 1:1 decomp `GetStringCenterAlignXOffset(fontId, str, totalWidth)`. Integer
 *  division (floor) like the C — a fractional offset would prevent rendering. */
export function GetStringCenterAlignXOffset(str: string | Uint8Array, totalWidth: number, fontId: number = FONT_NORMAL): number {
  return Math.floor((totalWidth - GetStringWidth(str, fontId)) / 2);
}

// ════════════════════════════════════════════════════════════════════════════
//  RenderText (state machine, 1:1 text.c:934) — sub-wave 2c + refinement 1.
//  RELOCATED from engine `runTextPrinter`: `switch(state)` structure 1:1 with the
//  decomp. The per-char (HANDLE_CHAR) keeps the A/B-validated behaviour (glyph via
//  `blitGlyphToWindow` HW engine, pacing delayCounter/textSpeed). WAVE 2 refinement 1:
//  the WAIT/CLEAR/SCROLL_START/SCROLL/WAIT_SE states + the down-arrow + the A/B input
//  (PlaySE) are now DRIVEN HERE (1:1 text.c, no longer via RunTextPrinters). The pure
//  HW (glyph blit, scroll, fill, down-arrow draw) stays provided by engine/ui
//  (imported: scrollWindow/fillWindow*/textPrinterDrawDownArrow).
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `src/text.c:76 sWindowVerticalScrollSpeeds[]` — pixels scrolled per
 *  frame in RENDER_STATE_SCROLL, indexed by OPTIONS_TEXT_SPEED (SLOW/MID/FAST). */
const sWindowVerticalScrollSpeeds = [1, 2, 4] as const; // [SLOW, MID, FAST]

/** 1:1 decomp `src/text.c:850 TextPrinterWaitAutoMode`: in auto-scroll, advances
 *  on its own after 49 frames (otherwise increments the counter). */
function TextPrinterWaitAutoMode(printer: TextPrinter): boolean {
  if (printer.subStruct.autoScrollDelay === 49) return true;
  printer.subStruct.autoScrollDelay++;
  return false;
}

/** 1:1 decomp `src/text.c:865 TextPrinterWaitWithDownArrow`: draws the ▼
 *  (bobbing) then waits for A/B (PlaySE SE_SELECT); in auto-scroll delegates to
 *  TextPrinterWaitAutoMode. */
function TextPrinterWaitWithDownArrow(printer: TextPrinter): boolean {
  let result = false;
  if (gTextFlags.autoScroll) {
    result = TextPrinterWaitAutoMode(printer);
  } else {
    textPrinterDrawDownArrow(printer);
    if (_getTextInputState().newAB) {
      result = true;
      PlaySE(SE_SELECT);
    }
  }
  return result;
}

/** 1:1 decomp `src/text.c:884 TextPrinterWait`: waits for A/B (PlaySE SE_SELECT)
 *  WITHOUT ▼; in auto-scroll delegates to TextPrinterWaitAutoMode. */
function TextPrinterWait(printer: TextPrinter): boolean {
  let result = false;
  if (gTextFlags.autoScroll) {
    result = TextPrinterWaitAutoMode(printer);
  } else {
    if (_getTextInputState().newAB) {
      result = true;
      PlaySE(SE_SELECT);
    }
  }
  return result;
}

/** 1:1 decomp `src/text.c:838 TextPrinterClearDownArrow`: erases the ▼ (8×16
 *  bgColor rect) before the scroll. CopyWindowToVram = `needsFlush` (set by fillWindowPixelRect). */
function TextPrinterClearDownArrow(printer: TextPrinter): void {
  fillWindowPixelRect(
    printer.window,
    (printer.printerTemplate.bgColor << 4) | printer.printerTemplate.bgColor,
    printer.printerTemplate.currentX,
    printer.printerTemplate.currentY,
    8,
    16,
  );
}

// ─── Glyph model (gCurGlyph / DecompressGlyph_* / CopyGlyphToWindow) ─────────
//  1:1 STRUCTURAL with the decomp (refinement 2). The decomp decompresses the 2bpp tiles
//  of `gFontXLatinGlyphs` into `gCurGlyph`, then `CopyGlyphToWindow` blits them (4bpp
//  packing via sFontHalfRowLookupTable). HW BOUNDARY: our latfont.json is PRE-DECODED
//  (pixels idx 0/1/2/3 per glyph) → `DecompressGlyph_<font>` SELECTS the font's global
//  glyph data (getFontGlyphData, no per-printer cache) and `CopyGlyphToWindow` blits via
//  the HW engine (blitGlyphToWindow). The dispatch by fontId and the
//  RenderText→DecompressGlyph→CopyGlyphToWindow flow are 1:1.

/** 1:1 decomp `struct TextGlyph` (text.h:125). `gfxBuffer` = pre-decoded pixels
 *  (the decomp's gfxBufferTop/Bottom merged; the 4bpp tile split = emulated HW detail). */
interface TextGlyph { gfxBuffer: number[] | null; width: number; height: number; }

/** 1:1 decomp `COMMON_DATA struct TextGlyph gCurGlyph` (text.c:48). */
const gCurGlyph: TextGlyph = { gfxBuffer: null, width: 0, height: 16 };

/** Fills gCurGlyph from a font's global glyph data (= common core of the
 *  `DecompressGlyph_<font>`: the tile→pixels "decompression" is emulated by the
 *  pre-decoded latfont, so we SELECT the glyph + its width + its height). */
function _fillCurGlyph(fontId: number, glyphId: number): void {
  gCurGlyph.gfxBuffer = getFontGlyphData(fontId)[glyphId] ?? null;
  gCurGlyph.width = getFontGlyphWidths(fontId)[glyphId] || 3;
  gCurGlyph.height = sFontInfos[fontId]?.maxLetterHeight ?? 16;
}

// 1:1 decomp `DecompressGlyph_Small/Normal/Short/Narrow/SmallNarrow` (text.c:1683+).
// The JP path (isJapanese) is not ported (FR/OW only, japanese always false) → Latin.
function DecompressGlyph_Small(glyphId: number, _isJapanese: boolean): void { _fillCurGlyph(FONT_SMALL, glyphId); }
function DecompressGlyph_Normal(glyphId: number, _isJapanese: boolean): void { _fillCurGlyph(FONT_NORMAL, glyphId); }
function DecompressGlyph_Short(glyphId: number, _isJapanese: boolean): void { _fillCurGlyph(FONT_SHORT, glyphId); }
function DecompressGlyph_Narrow(glyphId: number, _isJapanese: boolean): void { _fillCurGlyph(FONT_NARROW, glyphId); }
function DecompressGlyph_SmallNarrow(glyphId: number, _isJapanese: boolean): void { _fillCurGlyph(FONT_SMALL_NARROW, glyphId); }

/** 1:1 decomp `src/text.c:596 CopyGlyphToWindow`: blits gCurGlyph into the window at
 *  (currentX, currentY). HW = `blitGlyphToWindow` engine (remap idx 0/1/2/3 onto the
 *  pixelBuffer; the decomp's GLYPH_COPY/4bpp packing = emulated HW layer). */
function CopyGlyphToWindow(printer: TextPrinter): void {
  if (!gCurGlyph.gfxBuffer) return;
  blitGlyphToWindow(
    printer.window, gCurGlyph.gfxBuffer,
    printer.printerTemplate.currentX, printer.printerTemplate.currentY, gCurGlyph.width,
    printer.printerTemplate.fgColor, printer.printerTemplate.bgColor, printer.printerTemplate.shadowColor,
  );
}

/** 1:1 decomp `src/text.c:649 ClearTextSpan`: if bg is not transparent, fills a
 *  rect (currentX, currentY, width, gCurGlyph.height) with bgColor (padding of the
 *  MIN_LETTER_SPACING). HW = fillWindowPixelRect. */
function ClearTextSpan(printer: TextPrinter, width: number): void {
  if ((globalThis as { __noClearSpan?: boolean }).__noClearSpan) return; // bisect probe (temporary)
  if ((globalThis as { __traceClearSpan?: boolean }).__traceClearSpan)
    console.log('[ClearTextSpan]', 'win', printer.printerTemplate.windowId, 'x', printer.printerTemplate.currentX, 'y', printer.printerTemplate.currentY, 'w', width, 'h', gCurGlyph.height);
  if (printer.printerTemplate.bgColor !== 0) {
    fillWindowPixelRect(printer.window, printer.printerTemplate.bgColor, printer.printerTemplate.currentX, printer.printerTemplate.currentY, width, gCurGlyph.height);
  }
}

/** 1:1 decomp `src/text.c:934 RenderText(struct TextPrinter *)`. Handles the
 *  printer's state; in HANDLE_CHAR, consumes chars (glyphs + ext-ctrl) and renders
 *  via the HW engine. Returns RENDER_PRINT/UPDATE/REPEAT/FINISH. */
export function RenderText(printer: TextPrinter): number {
  switch (printer.state) {
    case RENDER_STATE_FINISH:
      return RENDER_FINISH;

    // 1:1 decomp text.c:1167-1170 — {PAUSE_UNTIL_PRESS}: waits for A/B (WITHOUT ▼) then
    // resumes rendering in the SAME window (neither clear nor scroll).
    case RENDER_STATE_WAIT:
      if (TextPrinterWait(printer)) printer.state = RENDER_STATE_HANDLE_CHAR;
      return RENDER_UPDATE;

    // 1:1 decomp text.c:1171-1179 — \p (CHAR_PROMPT_CLEAR): ▼ + wait for A/B, then
    // FillWindowPixelBuffer(bg) + cursor reset (x, y) → fresh clean page.
    case RENDER_STATE_CLEAR:
      if (TextPrinterWaitWithDownArrow(printer)) {
        fillWindowPixelBuffer(printer.window, (printer.printerTemplate.bgColor << 4) | printer.printerTemplate.bgColor);
        printer.printerTemplate.currentX = printer.printerTemplate.x;
        printer.printerTemplate.currentY = printer.printerTemplate.y;
        printer.state = RENDER_STATE_HANDLE_CHAR;
      }
      return RENDER_UPDATE;

    // 1:1 decomp text.c:1180-1188 — \l (CHAR_PROMPT_SCROLL): ▼ + wait for A/B, then
    // TextPrinterClearDownArrow + arms scrollDistance (maxLetterHeight + lineSpacing)
    // + currentX reset (currentY stays — this is what distinguishes it from CLEAR).
    case RENDER_STATE_SCROLL_START:
      if (TextPrinterWaitWithDownArrow(printer)) {
        TextPrinterClearDownArrow(printer);
        printer.scrollDistance = LINE_HEIGHT + printer.printerTemplate.lineSpacing;
        printer.printerTemplate.currentX = printer.printerTemplate.x;
        printer.state = RENDER_STATE_SCROLL;
      }
      return RENDER_UPDATE;

    // 1:1 decomp text.c:1189-1210 — progressive scroll (sWindowVerticalScrollSpeeds
    // [GetPlayerTextSpeed()] px/frame) until scrollDistance=0, then HANDLE_CHAR.
    case RENDER_STATE_SCROLL:
      if (printer.scrollDistance > 0) {
        const speed = sWindowVerticalScrollSpeeds[GetPlayerTextSpeed()] ?? 2;
        if (printer.scrollDistance < speed) {
          scrollWindow(printer.window, printer.scrollDistance, printer.printerTemplate.bgColor);
          printer.scrollDistance = 0;
        } else {
          scrollWindow(printer.window, speed, printer.printerTemplate.bgColor);
          printer.scrollDistance -= speed;
        }
        // CopyWindowToVram = needsFlush (set by scrollWindow).
      } else {
        printer.state = RENDER_STATE_HANDLE_CHAR;
      }
      return RENDER_UPDATE;

    // 1:1 decomp text.c:1211-1214 — waits for the current SE to end, then resumes.
    case RENDER_STATE_WAIT_SE:
      if (!IsSEPlaying()) printer.state = RENDER_STATE_HANDLE_CHAR;
      return RENDER_UPDATE;

    // 1:1 decomp text.c:1215-1220 EXT_CTRL_CODE_PAUSE — decrements delay then
    // resumes (ALWAYS returns RENDER_UPDATE, like the decomp: the char resumes on the
    // NEXT frame, not via a same-frame REPEAT).
    case RENDER_STATE_PAUSE:
      if (printer.pauseCounter > 0) printer.pauseCounter--;
      else printer.state = RENDER_STATE_HANDLE_CHAR;
      return RENDER_UPDATE;

    case RENDER_STATE_HANDLE_CHAR:
    default:
      return renderHandleChar(printer);
  }
}

/** 1:1 decomp text.c:943-1166 (case RENDER_STATE_HANDLE_CHAR): pacing
 *  (delayCounter/textSpeed/JOY A|B) + char-consumption loop. */
function renderHandleChar(printer: TextPrinter): number {
  // 1:1 decomp text.c:944-945 — JOY_HELD(A|B) + hasPrintBeenSpedUp → delay 0.
  const { newAB, heldAB } = _getTextInputState();
  if (heldAB && printer.subStruct.hasPrintBeenSpedUp) {
    printer.delayCounter = 0;
  }

  // 1:1 decomp text.c:947-956 — typewriter delay between chars.
  if (printer.delayCounter > 0 && printer.textSpeed > 0) {
    printer.delayCounter--;
    if (gTextFlags.canABSpeedUpPrint && newAB) {
      printer.subStruct.hasPrintBeenSpedUp = true;
      printer.delayCounter = 0;
    }
    return RENDER_UPDATE;
  }

  // Consumes the chars (ext-ctrl/newline = chained; glyph = 1 per frame in
  // typewriter via RENDER_PRINT, all at once if instantPath).
  do {
    const byte = printer.encodedString[printer.printerTemplate.currentChar];
    if (byte === undefined || byte === EOS) {
      printer.state = RENDER_STATE_FINISH;
      if (printer.onCharRendered) printer.onCharRendered(printer, EOS);
      return RENDER_FINISH;
    }

    if (byte === CHAR_NEWLINE) {
      printer.printerTemplate.currentChar++;
      printer.printerTemplate.currentX = printer.printerTemplate.x;
      printer.printerTemplate.currentY += LINE_HEIGHT;
      continue;
    }

    // pokeemerald/src/text.c:972-974: PLACEHOLDER_BEGIN skips the 0xFD byte and its id byte
    // without drawing anything (the C case advances currentChar once more after the loop-top
    // increment, so two bytes in total).
    if (byte === PLACEHOLDER_BEGIN) {
      printer.printerTemplate.currentChar += 2;
      continue;
    }

    // 1:1 decomp text.c:1102-1109 — \p → CLEAR (page break), \l → SCROLL_START.
    if (byte === CHAR_PROMPT_CLEAR) {
      printer.printerTemplate.currentChar++;
      printer.state = RENDER_STATE_CLEAR;
      printer.subStruct.downArrowDelay = 0;
      printer.subStruct.downArrowYPosIdx = 0;
      if (printer.onCharRendered) printer.onCharRendered(printer, byte);
      return RENDER_UPDATE;
    }
    if (byte === CHAR_PROMPT_SCROLL) {
      printer.printerTemplate.currentChar++;
      printer.state = RENDER_STATE_SCROLL_START;
      printer.subStruct.downArrowDelay = 0;
      printer.subStruct.downArrowYPosIdx = 0;
      if (printer.onCharRendered) printer.onCharRendered(printer, byte);
      return RENDER_UPDATE;
    }

    if (byte === EXT_CTRL_CODE_BEGIN) {
      const subCode = printer.encodedString[printer.printerTemplate.currentChar + 1];
      // PAUSE: BEGIN + PAUSE + frames (3 bytes). text.c:1013.
      if (subCode === EXT_CTRL_CODE_PAUSE) {
        const frames = printer.encodedString[printer.printerTemplate.currentChar + 2] ?? 0;
        printer.printerTemplate.currentChar += 3;
        printer.pauseCounter = frames;
        printer.state = RENDER_STATE_PAUSE;
        if (printer.onCharRendered) printer.onCharRendered(printer, EXT_CTRL_CODE_PAUSE);
        return RENDER_UPDATE;
      }
      // PAUSE_UNTIL_PRESS: BEGIN + sub (2 bytes). text.c:1018 — state = WAIT (1:1:
      // waits for A/B WITHOUT ▼ or clear, resumes in the same window). In auto-scroll,
      // resets autoScrollDelay (text.c:1020-1021).
      if (subCode === EXT_CTRL_CODE_PAUSE_UNTIL_PRESS) {
        printer.printerTemplate.currentChar += 2;
        printer.state = RENDER_STATE_WAIT;
        if (gTextFlags.autoScroll) printer.subStruct.autoScrollDelay = 0;
        if (printer.onCharRendered) printer.onCharRendered(printer, EXT_CTRL_CODE_PAUSE_UNTIL_PRESS);
        return RENDER_UPDATE;
      }
      // WAIT_SE: BEGIN + sub (2 bytes). 1:1 text.c:1023-1025: state WAIT_SE
      // (waits for !IsSEPlaying). Platform: SE is async (WebAudio, no busy register)
      // -> consume and continue (net equivalent, the SE already plays).
      if (subCode === EXT_CTRL_CODE_WAIT_SE) {
        printer.printerTemplate.currentChar += 2;
        return RENDER_REPEAT;
      }
      // PLAY_BGM: BEGIN + sub + u16 LE (4 bytes). 1:1 text.c:1026-1032:
      // PlayBGM(id) — e.g. {PLAY_BGM}{MUS_CAUGHT} of the capture text (the stray "A"
      // displayed was the high byte 0x01 of 0x160, not consumed).
      if (subCode === EXT_CTRL_CODE_PLAY_BGM) {
        const id = (printer.encodedString[printer.printerTemplate.currentChar + 2] ?? 0)
                 | ((printer.encodedString[printer.printerTemplate.currentChar + 3] ?? 0) << 8);
        printer.printerTemplate.currentChar += 4;
        const g = globalThis as { __m4aSongNumStart?: (n: number, loop?: boolean) => void };
        g.__m4aSongNumStart?.(id, false);
        return RENDER_REPEAT;
      }
      // PLAY_SE: BEGIN + sub + u16 LE (4 bytes). 1:1 text.c (next case): PlaySE(id).
      if (subCode === EXT_CTRL_CODE_PLAY_SE) {
        const id = (printer.encodedString[printer.printerTemplate.currentChar + 2] ?? 0)
                 | ((printer.encodedString[printer.printerTemplate.currentChar + 3] ?? 0) << 8);
        printer.printerTemplate.currentChar += 4;
        (globalThis as { __PlaySE?: (n: number) => void }).__PlaySE?.(id);
        return RENDER_REPEAT;
      }
      // COLOR/HIGHLIGHT/SHADOW: set the current colour (read at blit). text.c:980-993.
      if (subCode === EXT_CTRL_CODE_COLOR) {
        printer.printerTemplate.fgColor = printer.encodedString[printer.printerTemplate.currentChar + 2] ?? printer.printerTemplate.fgColor;
        printer.printerTemplate.currentChar += 3;
        continue;
      }
      if (subCode === EXT_CTRL_CODE_HIGHLIGHT) {
        printer.printerTemplate.bgColor = printer.encodedString[printer.printerTemplate.currentChar + 2] ?? printer.printerTemplate.bgColor;
        printer.printerTemplate.currentChar += 3;
        continue;
      }
      if (subCode === EXT_CTRL_CODE_SHADOW) {
        printer.printerTemplate.shadowColor = printer.encodedString[printer.printerTemplate.currentChar + 2] ?? printer.printerTemplate.shadowColor;
        printer.printerTemplate.currentChar += 3;
        continue;
      }
      // COLOR_HIGHLIGHT_SHADOW: all 3 colours at once (fg, bg, shadow). text.c:995-1003.
      // (BEGIN + sub + 3 args = 5 bytes; without this case the default advanced by only 3 →
      // bg/shadow rendered as glyphs. Used by Pokénav CONDITION, pokenav_conditions.c:454.)
      if (subCode === EXT_CTRL_CODE_COLOR_HIGHLIGHT_SHADOW) {
        printer.printerTemplate.fgColor = printer.encodedString[printer.printerTemplate.currentChar + 2] ?? printer.printerTemplate.fgColor;
        printer.printerTemplate.bgColor = printer.encodedString[printer.printerTemplate.currentChar + 3] ?? printer.printerTemplate.bgColor;
        printer.printerTemplate.shadowColor = printer.encodedString[printer.printerTemplate.currentChar + 4] ?? printer.printerTemplate.shadowColor;
        printer.printerTemplate.currentChar += 5;
        continue;
      }
      // CLEAR: ERASES n px (ClearTextSpan) then advances currentX. text.c:1063-1072.
      // (Before: advanced without erasing → residue of older, longer texts on the
      // re-print over them — names mixed up in the Match Call list on scroll.)
      if (subCode === EXT_CTRL_CODE_CLEAR) {
        const n = printer.encodedString[printer.printerTemplate.currentChar + 2] ?? 0;
        if (n > 0) ClearTextSpan(printer, n);
        printer.printerTemplate.currentX += n;
        printer.printerTemplate.currentChar += 3;
        continue;
      }
      // SKIP : currentX = x + N. text.c:1073-1076.
      if (subCode === EXT_CTRL_CODE_SKIP) {
        const n = printer.encodedString[printer.printerTemplate.currentChar + 2] ?? 0;
        printer.printerTemplate.currentX = printer.printerTemplate.x + n;
        printer.printerTemplate.currentChar += 3;
        continue;
      }
      // CLEAR_TO: ERASES up to x + N (ClearTextSpan over the distance). text.c:1077-1090.
      if (subCode === EXT_CTRL_CODE_CLEAR_TO) {
        const n = printer.encodedString[printer.printerTemplate.currentChar + 2] ?? 0;
        const target = printer.printerTemplate.x + n;
        const span = target - printer.printerTemplate.currentX;
        if (span > 0) {
          ClearTextSpan(printer, span);
          printer.printerTemplate.currentX = target;
        }
        printer.printerTemplate.currentChar += 3;
        continue;
      }
      // MIN_LETTER_SPACING. text.c:1091-1092 (= minLetterSpacing, NOT letterSpacing).
      if (subCode === EXT_CTRL_CODE_MIN_LETTER_SPACING) {
        printer.minLetterSpacing = printer.encodedString[printer.printerTemplate.currentChar + 2] ?? 0;
        printer.printerTemplate.currentChar += 3;
        continue;
      }
      // FONT: switches the current font mid-string. text.c:1007-1010 (subStruct->fontId).
      // The render then reads the global glyph data getFontGlyphData(printer.subStruct.fontId).
      if (subCode === EXT_CTRL_CODE_FONT) {
        printer.subStruct.fontId = printer.encodedString[printer.printerTemplate.currentChar + 2] ?? 1;
        printer.printerTemplate.currentChar += 3;
        continue;
      }
      // Default: skip BEGIN + sub + 1 param.
      printer.printerTemplate.currentChar += 3;
      continue;
    }

    // 1:1 decomp text.c:1114-1118 CHAR_KEYPAD_ICON — button icon (A/B/L/R/START/
    // SELECT/DPAD) via DrawKeypadIcon: SEPARATE path from the font glyph (no
    // DecompressGlyph — the icon comes from keypad_icons.png, raw indices). Decomp:
    // `currentX += gCurGlyph.width + letterSpacing` (text.c:1117) — we DO add
    // letterSpacing here (≠ the Latin divergence at l.953 where the width already includes
    // the space; icons are not Latin glyphs). Frame semantics = SAME as the glyph
    // (instantPath → continue; otherwise RENDER_PRINT, 1:1 decomp `return RENDER_PRINT`).
    if (byte === CHAR_KEYPAD_ICON) {
      const keypadIconId = printer.encodedString[printer.printerTemplate.currentChar + 1] ?? 0;
      printer.printerTemplate.currentChar += 2;
      gCurGlyph.width = DrawKeypadIcon(
        printer.window, keypadIconId,
        printer.printerTemplate.currentX, printer.printerTemplate.currentY,
      );
      printer.printerTemplate.currentX += gCurGlyph.width + printer.printerTemplate.letterSpacing;
      if (printer.onCharRendered) printer.onCharRendered(printer, CHAR_KEYPAD_ICON);
      if (!printer.instantPath) {
        printer.delayCounter = printer.textSpeed;
        return RENDER_PRINT;
      }
      continue;
    }

    // 1:1 decomp text.c:1110-1166 — glyph (normal char OR CHAR_EXTRA_SYMBOL).
    // EXTRA_SYMBOL = glyphId `0x100 | sym` (text.c:1110-1112) then the SAME render path
    // (DecompressGlyph_<font> → CopyGlyphToWindow → advance), not a separate case.
    let glyphId: number;
    let renderedByte: number;
    if (byte === CHAR_EXTRA_SYMBOL) {
      glyphId = 0x100 | (printer.encodedString[printer.printerTemplate.currentChar + 1] ?? 0);
      printer.printerTemplate.currentChar += 2;
      renderedByte = CHAR_EXTRA_SYMBOL;
    } else {
      glyphId = byte;
      printer.printerTemplate.currentChar++;
      renderedByte = byte;
    }

    // 1:1 decomp text.c:1123-1145 — DecompressGlyph_<font> dispatch on fontId
    // (fills gCurGlyph from the font's global glyph data).
    switch (printer.subStruct.fontId) {
      case FONT_SMALL: DecompressGlyph_Small(glyphId, printer.japanese); break;
      case FONT_NORMAL: DecompressGlyph_Normal(glyphId, printer.japanese); break;
      case FONT_SHORT:
      case FONT_SHORT_COPY_1:
      case FONT_SHORT_COPY_2:
      case FONT_SHORT_COPY_3: DecompressGlyph_Short(glyphId, printer.japanese); break;
      case FONT_NARROW: DecompressGlyph_Narrow(glyphId, printer.japanese); break;
      case FONT_SMALL_NARROW: DecompressGlyph_SmallNarrow(glyphId, printer.japanese); break;
      case FONT_BRAILLE: gCurGlyph.gfxBuffer = null; gCurGlyph.width = 0; break; // decomp: break (no glyph)
      default: DecompressGlyph_Normal(glyphId, printer.japanese); break;
    }

    // 1:1 decomp text.c:1147: CopyGlyphToWindow UNCONDITIONALLY — including the space
    // (char 0). The space glyph = a BACKGROUND pixel box (value 0); blitted with
    // bgColor != 0 (e.g. Match Call list FONT_NARROW bgColor=1, text.c:191-199) it
    // OVERWRITES the old text under the space, because GLYPH_COPY (text.c:585) writes every
    // pixel whose mapped index != 0. The old `renderedByte !== 0` guard skipped this
    // blit → RESIDUE of the old text under the spaces on re-print WITHOUT erase (MC
    // list on scroll, LoopedTask_PrintListItems pokenav_list.c:228 reprints over it).
    // Safe for dialogues: bgColor==0 (transparent text) → blitGlyphToWindow skips
    // the background pixels (index 0), identical result to the skip; bgColor==1 on a background
    // already filled with PIXEL_FILL(1) → white-on-white = visual no-op. The cursor advance
    // (below, +gCurGlyph.width) is INDEPENDENT of the blit → no run-together words.
    CopyGlyphToWindow(printer);

    // 1:1 decomp text.c:1149-1165 — cursor advance (minLetterSpacing / japanese / latin).
    // ⚠️ latin (FR/OW): advance = gCurGlyph.width ALONE (NOT + letterSpacing: the
    // width of Latin glyphs already includes the spacing; latin letterSpacing
    // is only used by GetStringWidth/japanese — 1:1 decomp).
    if (printer.minLetterSpacing) {
      printer.printerTemplate.currentX += gCurGlyph.width;
      const pad = printer.minLetterSpacing - gCurGlyph.width;
      if (pad > 0) { ClearTextSpan(printer, pad); printer.printerTemplate.currentX += pad; }
    } else if (printer.japanese) {
      printer.printerTemplate.currentX += gCurGlyph.width + printer.printerTemplate.letterSpacing;
    } else {
      printer.printerTemplate.currentX += gCurGlyph.width;
    }

    if (printer.onCharRendered) printer.onCharRendered(printer, renderedByte);

    // 1:1 decomp text.c:961 — delayCounter = textSpeed after rendering a char (typewriter).
    if (!printer.instantPath) {
      printer.delayCounter = printer.textSpeed;
      return RENDER_PRINT;
    }
    continue;
  } while (true);
}

/** 1:1 decomp `src/text.c:352 RenderFont(struct TextPrinter *)`: calls the
 *  font function (= RenderText) in a loop while it returns RENDER_REPEAT. */
export function RenderFont(printer: TextPrinter): number {
  let guard = 0;
  while (true) {
    const ret = RenderText(printer);
    if (ret !== RENDER_REPEAT) return ret;
    if (++guard > 0x400) return RENDER_FINISH;  // anti-loop guard (= AddTextPrinter 0x400)
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  Printer management (AddTextPrinter* — 1:1 text.c:251-317 + menu.c:1917-1959)
//  — sub-wave 2e. Registry + orchestration relocated from gba-text-system.
//  The HW (font data, blit, addTextPrinter struct setup) stays engine, imported.
//  `RunTextPrinters` (driving scroll/down-arrow/input) stays in engine for
//  now (will be centralised in RenderText at the next A/B step); it
//  imports `gTextPrinters` from here.
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `#define WINDOWS_MAX 32` (window.h) — size of the GBA window pool. */
export const WINDOWS_MAX = 32;

/** 1:1 decomp `static struct TextPrinter sTextPrinters[WINDOWS_MAX]` (text.c:39):
 *  one printer per windowId, the `.active` flag CARRIED ON THE STRUCT (no more
 *  ActivePrinter wrapper). ⚠️ SPARSE array (not capped at WINDOWS_MAX): our window-system
 *  (engine) allocates MONOTONIC windowIds (nextWindowId++, never reused) ≠ the
 *  decomp's bounded pool of slots (= HW layer, out of scope) → we index by windowId
 *  via a self-extending sparse array (semantically 1:1: sTextPrinters[id]).
 *  `const` mutated in place (shared via import by RunTextPrinters). */
export const sTextPrinters: (TextPrinter | undefined)[] = [];

/** Argument of `AddTextPrinter` = the decomp's `struct TextPrinterTemplate` (text.h:64).
 *  ⚠️ `str` = the decomp's `currentChar` (the string pointer); on our side the buffer and the index
 *  are separate (printer.encodedString + printer.printerTemplate.currentChar). */
export interface AddTextPrinterTemplate {
  str: string | Uint8Array;
  windowId: number;
  fontId: number;
  x: number;
  y: number;
  letterSpacing: number;
  lineSpacing: number;
  fgColor: number;
  bgColor: number;
  shadowColor: number;
}

// ─── Log of displayed texts (devtool "logs", OFF by default) ─────────────────
// Captured at the SINGLE point (AddTextPrinter = every rendered text: OW, battle, menus).
// Enabled by the devtools panel via globalThis.__uiTextLogEnabled; the log =
// globalThis.__uiTextLog [{at: session seconds, t}]. Pure harness, NOT 1:1.
let _revCharmap: Map<number, string> | null = null;
function _logPrintedText(str: string | Uint8Array, encoded: Uint8Array): void {
  const g = globalThis as { __uiTextLogEnabled?: boolean; __uiTextLog?: Array<{ at: number; t: string }> };
  if (!g.__uiTextLogEnabled) return;
  let text: string;
  if (typeof str === 'string') {
    text = str;
  } else {
    if (!_revCharmap) {
      _revCharmap = new Map();
      const cm = getOwCharmap() ?? {};
      for (const [ch, code] of Object.entries(cm)) {
        if (typeof code === 'number' && !_revCharmap.has(code)) _revCharmap.set(code, ch);
      }
    }
    let out = '';
    for (let i = 0; i < encoded.length; i++) {
      const b = encoded[i];
      if (b === 0xFF) break;                       // EOS
      if (b === 0xFE) { out += '\n'; continue; }   // \n
      if (b === 0xFB || b === 0xFA) { out += ' '; continue; } // \p / \l
      if (b === 0xFD || b === 0xFC) { i++; continue; }        // placeholders/ctrl (1 arg min)
      out += _revCharmap.get(b) ?? '';
    }
    text = out;
  }
  const trimmed = text.trim();
  if (!trimmed) return;
  g.__uiTextLog ??= [];
  const last = g.__uiTextLog[g.__uiTextLog.length - 1];
  if (last && last.t === trimmed) return;          // de-duplicates the re-prints
  g.__uiTextLog.push({ at: Math.round(performance.now() / 100) / 10, t: trimmed });
  if (g.__uiTextLog.length > 3000) g.__uiTextLog.splice(0, 500);
}

/** 1:1 decomp `src/text.c:271 AddTextPrinter(struct TextPrinterTemplate *, u8 speed,
 *  callback)`. SHARED core (called by `AddTextPrinterParameterized` of text.c + by
 *  `AddTextPrinterParameterized2/3/4`/`ForMessage*` of menu.c): creates the printer, sets
 *  the `sTextPrinters[windowId]` slot, renders instantly if speed 0/TEXT_SKIP_DRAW.
 *  The glyph data is global per fontId (no cache). `callback` = onCharRendered
 *  (our per-char; sync Birch). Returns TRUE (decomp bool16). */
export function AddTextPrinter(
  template: AddTextPrinterTemplate, speed: number,
  callback?: ((printer: TextPrinter, lastByte: number) => void) | null,
): boolean {
  const win = getWindowById(template.windowId);
  if (!win) {
    console.warn('[text] AddTextPrinter: window', template.windowId, 'not found');
    return false;
  }
  // Byte entry: pre-encoded charmap bytes passed directly; otherwise encode.
  const encoded = (template.str instanceof Uint8Array) ? template.str : encodeStringForFont(template.str, getOwCharmap() ?? {});
  _logPrintedText(template.str, encoded);
  if ((globalThis as { __traceATP?: boolean }).__traceATP && template.windowId === 3)
    console.log('[ATP w3]', 'x', template.x, 'y', template.y, 'font', template.fontId, 'head', Array.from(encoded.slice(0, 6)).join(','));
  const opts: AddTextPrinterOpts = {
    window: win,
    encodedString: encoded,
    windowId: template.windowId,
    fontId: template.fontId,  // global glyph data per fontId (subStruct.fontId)
    x: template.x,
    y: template.y,
    bgColor: template.bgColor,
    fgColor: template.fgColor,
    shadowColor: template.shadowColor,
    letterSpacing: template.letterSpacing,
    lineSpacing: template.lineSpacing,
    textSpeed: speed,  // concrete (callers resolve the option); addTextPrinter maps 255/0
    downArrowPixels: getDownArrowPixels() ?? undefined,
    darkDownArrowPixels: getDarkDownArrowPixels() ?? undefined,
    onCharRendered: callback ?? undefined,
  };
  const printer = addTextPrinter(opts);
  // 1:1 decomp AddTextPrinter (text.c:294-313): speed 0/TEXT_SKIP_DRAW = instant
  // synchronous render (loop bounded at 0x400); otherwise animated by RunTextPrinters.
  let finished = false;
  if (speed === 255 || speed === 0) {
    for (let j = 0; j < 0x400; j++) {
      if (RenderFont(printer) === RENDER_FINISH) break;
      // Instant render: no input to clear a wait state (\p/\l/WAIT_SE)
      // → do not spin 0x400 times.
      if (printer.state === RENDER_STATE_WAIT
        || printer.state === RENDER_STATE_CLEAR
        || printer.state === RENDER_STATE_SCROLL_START
        || printer.state === RENDER_STATE_WAIT_SE) break;
    }
    finished = true;
  }
  // 1:1 decomp AddTextPrinter (text.c:297/313): sTextPrinters[windowId] slot + active.
  printer.active = !finished;
  sTextPrinters[template.windowId] = printer;
  return true;
}

/** 1:1 decomp `src/text.c:251 AddTextPrinterParameterized`: fills the template
 *  with the font's default attributes (GetFontAttribute) then `AddTextPrinter`. */
export function AddTextPrinterParameterized(
  windowId: number, fontId: number, str: string | Uint8Array,
  x: number, y: number, speed: number,
  callback: ((printer: TextPrinter, lastByte: number) => void) | null = null,
): boolean {
  return AddTextPrinter({
    str, windowId, fontId, x, y,
    letterSpacing: GetFontAttribute(fontId, FONTATTR_LETTER_SPACING),
    lineSpacing: GetFontAttribute(fontId, FONTATTR_LINE_SPACING),
    fgColor: GetFontAttribute(fontId, FONTATTR_COLOR_FOREGROUND),
    bgColor: GetFontAttribute(fontId, FONTATTR_COLOR_BACKGROUND),
    shadowColor: GetFontAttribute(fontId, FONTATTR_COLOR_SHADOW),
  }, speed, callback);
}

// AddTextPrinterParameterized2/3/4 + AddTextPrinterForMessage(_2 / WithCustomSpeed) +
// AddTextPrinterWithCallbackForMessage: RELOCATED into the mirror `src/game/menu.ts`
// (1:1 menu.c:169/191/1917/1938 — they fill a TextPrinterTemplate + call
// `AddTextPrinter` above, their decomp home file).

/** 1:1 decomp `src/text.c:347 IsTextPrinterActive(u8 id)` = `sTextPrinters[id].active`. */
export function IsTextPrinterActive(windowId: number): boolean {
  return sTextPrinters[windowId]?.active ?? false;
}

/** DEBUG only — readable snapshot of the printers (devtools window.dev.printers). */
export function _debugGetTextPrinters(): Array<{ windowId: number; active: boolean; printer: TextPrinter }> {
  const out: Array<{ windowId: number; active: boolean; printer: TextPrinter }> = [];
  for (let i = 0; i < sTextPrinters.length; i++) {
    const p = sTextPrinters[i];
    if (p) out.push({ windowId: i, active: p.active, printer: p });
  }
  return out;
}

/** Clears all printers (scene change; not a decomp function). */
export function ClearTextPrinters(): void {
  sTextPrinters.length = 0;
}

/** 1:1 decomp `src/text.c:244 DeactivateAllTextPrinters`: `active = FALSE` for
 *  ALL slots (the decomp does not empty the array, it deactivates). */
export function DeactivateAllTextPrinters(): void {
  for (const p of sTextPrinters) { if (p) p.active = false; }
}

// Exposed for debug overworld dialog + battle gate (bundle module instance).
(globalThis as Record<string, unknown>).__debugGetTextPrinters = _debugGetTextPrinters;
(globalThis as Record<string, unknown>).__gbaIsTextPrinterActive = IsTextPrinterActive;

// ═══════════════════════════════════════════════════════════════════════════════
//  Former `gba-text-system.ts` — font data layer + RunTextPrinters + text colors,
//  moved back into the 1:1 text.c mirror (MIRROR consolidation, dissolution of
//  the adaptation file). The DATA layer (font/charmap/down-arrow loading) stays
//  the web adaptation; the text driving already lives above (RenderText).
// ═══════════════════════════════════════════════════════════════════════════════

// ─── Font data (lazy loaded) ─────────────────────────────────────────────────

let glyphData: number[][] | null = null;
let glyphWidths: Uint8Array | null = null;
let charmap: Record<string, number> | null = null;
let downArrowPixels: number[][] | null = null;
// 1:1 decomp text.c:72 sDarkDownArrowTiles (down_arrow_alt.png) — ALT end-of-text
// arrow used when gTextFlags.useAlternateDownArrow (battle/evo/Pokenav).
let darkDownArrowPixels: number[][] | null = null;

/** 1:1 decomp text.h enum FontIds: FONT_SMALL=0, FONT_NORMAL=1, FONT_SHORT=2,
 *  FONT_SHORT_COPY_{1,2,3}=3,4,5, FONT_NARROW=7, FONT_SMALL_NARROW=8. */
const FONT_NAMES: Record<number, string> = {
  0: 'small',
  1: 'normal',
  2: 'short',
  3: 'short', 4: 'short', 5: 'short',  // FONT_SHORT_COPY_*
  7: 'narrow',
  8: 'smallnarrow',
};
let glyphDataByFont: Record<string, number[][]> | null = null;
let glyphWidthsByFont: Record<string, Uint8Array> | null = null;

async function loadFontData(): Promise<void> {
  if (glyphData) return;
  const [fontRes, widthsRes, charmapRes, arrowRes, arrowAltRes, keypadRes] = await Promise.all([
    fetch('/decomp/em/ui/fonts/latin.latfont.json').then((r) => r.json()),
    fetch('/decomp/em/ui/font-widths.json').then((r) => r.json()),
    fetch('/decomp/em/ui/charmap.json').then((r) => r.json()),
    fetch('/decomp/em/ui/fonts/down_arrow.json').then((r) => r.json()),
    fetch('/decomp/em/ui/fonts/down_arrow_alt.json').then((r) => r.json()),
    fetch('/decomp/em/ui/fonts/keypad_icons.json').then((r) => r.json()),
  ]);
  // 1:1 decomp: load ALL the fonts (normal, short, narrow, small, smallnarrow).
  // sItemListMenu.fontId = FONT_NARROW (=7) → glyph data different from FONT_NORMAL.
  glyphDataByFont = {};
  glyphWidthsByFont = {};
  for (const name of ['normal', 'short', 'narrow', 'small', 'smallnarrow']) {
    if (fontRes[name]) glyphDataByFont[name] = fontRes[name] as number[][];
    if (widthsRes[name]) glyphWidthsByFont[name] = new Uint8Array(widthsRes[name] as number[]);
  }
  // Default refs to FONT_NORMAL (= back-compat with callers that do not pass a fontId).
  glyphData = glyphDataByFont.normal;
  glyphWidths = glyphWidthsByFont.normal;
  charmap = charmapRes as Record<string, number>;
  // Byte TEXT migration: inits the strings.ts mirror (gText_ExpandedPlaceholder_*
  // FR + EncodePlayerName) with the freshly loaded charmap. Without it,
  // `{PLAYER}`/`{RIVAL}` rendered spaces (charmap null → byte 0).
  InitTextData(charmap);
  const arrow = arrowRes as { width: number; height: number; pixels: number[][] };
  downArrowPixels = arrow.pixels;
  const arrowAlt = arrowAltRes as { width: number; height: number; pixels: number[][] };
  darkDownArrowPixels = arrowAlt.pixels;
  // sKeypadIconTiles (text.c:117) pre-decoded/cropped per icon (extract-keypad-icons.mjs).
  const keypad = keypadRes as { icons: Array<{ width: number; height: number; pixels: number[][] }> };
  keypadIconPixels = keypad.icons;
}

/** OW charmap (char→byte), loaded at boot by loadFontData. null before. Used
 *  by `getText` (script-runtime) to encode the text data into bytes (our preproc). */
export function getOwCharmap(): Record<string, number> | null {
  return charmap;
}

/** Resolves glyph data + widths according to fontId. Falls back to FONT_NORMAL if unknown. */
function _resolveFont(fontId: number): { glyphData: number[][]; glyphWidths: Uint8Array } {
  const name = FONT_NAMES[fontId] ?? 'normal';
  return {
    glyphData: glyphDataByFont?.[name] ?? glyphData!,
    glyphWidths: glyphWidthsByFont?.[name] ?? glyphWidths!,
  };
}

/** HW accessor for a font's width tables (= decomp `gFontXLatinGlyphWidths`). */
export function getFontGlyphWidths(fontId: number): Uint8Array {
  ensureFontLoaded();
  return _resolveFont(fontId).glyphWidths;
}

/** HW accessor for a font's pre-decoded glyphs (= decomp `gFontXLatinGlyphs`). */
export function getFontGlyphData(fontId: number): number[][] {
  ensureFontLoaded();
  return _resolveFont(fontId).glyphData;
}

/** Accessor for `resolveFont` (glyph-set switch mid-string {FONT N}) for the renderer. */
export function resolveFontForMirror(fontId: number): { glyphData: number[][]; glyphWidths: Uint8Array } {
  return _resolveFont(fontId);
}

/** Down-arrow pixels (▼ end of message) — field/menus + battle alt. */
export function getDownArrowPixels(): number[][] | null { return downArrowPixels; }
export function getDarkDownArrowPixels(): number[][] | null { return darkDownArrowPixels; }

/** Force load font data (call during scene preload). */
export function preloadFontData(): Promise<void> {
  return loadFontData();
}

function ensureFontLoaded(): void {
  if (!glyphData || !glyphWidths || !charmap) {
    throw new Error('[text] Font data not loaded. Call preloadFontData() first.');
  }
}

/** 1:1 decomp `CHAR_SPACER` (= byte 0x77 in charmap, charmap.txt:280).
 *  Half-width spacer character used by `ConvertIntToDecimalStringN` in RIGHT_ALIGN
 *  mode to left-pad short numbers. On the JS side = 'ラ'. */
export const CHAR_SPACER_STR = 'ラ';

/** Fills the byte buffer gStringVar4 via StringCopy (byte-level). The decomp has no
 *  `setStringVar4`; helper for the existing call-sites. */
export function setStringVar4(value: Uint8Array): void {
  StringCopy(gStringVar4, value);
}

// Exposes the byte BUFFERS (stable reference, mutable contents) on globalThis for the
// auto-callbacks / debug. Once only (the buffers are never reassigned).
if (!('gStringVar4' in globalThis)) {
  const g = globalThis as Record<string, unknown>;
  g.gStringVar1 = gStringVar1;
  g.gStringVar2 = gStringVar2;
  g.gStringVar3 = gStringVar3;
  g.gStringVar4 = gStringVar4;
}

// ─── RunTextPrinters (per-frame loop, 1:1 decomp text.c:319) ──────────────────

const A_BUTTON_TEXT = 0x01;
const B_BUTTON_TEXT = 0x02;
const AB_MASK = A_BUTTON_TEXT | B_BUTTON_TEXT;

// Guard against a double tick per frame (automatic runtime + decomp Tasks via
// RunTextPrintersAndIsPrinter0Active). Without it the ▼ down arrow would animate 2× too fast.
let _lastRunTextPrintersFrame = -1;

export function RunTextPrinters(): void {
  const rt = getRuntime();
  if (!rt) return;
  // Skip if already ticked this frame (= 1:1 decomp behaviour, 1 call per frame).
  if (rt.gIntroFrameCounter === _lastRunTextPrintersFrame) return;
  _lastRunTextPrintersFrame = rt.gIntroFrameCounter;
  // 1:1 decomp text.c:944-953 — JOY_NEW/JOY_HELD(A|B) read inline by RenderText
  // (A/B pacing + TextPrinterWait*). We publish the input state BEFORE RenderFont; all
  // the driving (WAIT/CLEAR/SCROLL/WAIT_SE + down-arrow + PlaySE) lives in RenderText.
  const newAB = !!(rt.gMain.newKeys & AB_MASK);
  const heldAB = !!(rt.gMain.heldKeys & AB_MASK);
  _setTextInputState(newAB, heldAB);

  // 1:1 decomp text.c:325-343 — for (i=0; i<WINDOWS_MAX; i++) if (sTextPrinters[i].active)
  // { renderCmd = RenderFont(&sTextPrinters[i]); case FINISH: active = FALSE; }.
  // Sparse array indexed by windowId (empty slots = undefined → skip).
  for (let i = 0; i < sTextPrinters.length; i++) {
    const p = sTextPrinters[i];
    if (!p || !p.active) continue;
    const renderCmd = RenderFont(p);
    if (renderCmd === RENDER_FINISH) p.active = false;
  }
}

// ─── Text colors helper (1:1 decomp main_menu.c:410-411) ─────────────────────

// sTextColor_Headers = [TEXT_DYNAMIC_COLOR_1, _2, _3] = [10, 11, 12]. Palette indices
// loaded dynamically by the main_menu auto file. NEVER approximate ([1,2,3] gave a
// BLUE/PINK bg instead of WHITE); always the indices the dynamic load fills.
export const sTextColor_Headers = [10, 11, 12] as const; // [bg=DYNAMIC_1, fg=DYNAMIC_2, shadow=DYNAMIC_3]
(globalThis as Record<string, unknown>).sTextColor_Headers = sTextColor_Headers;

// sTextColor_MenuInfo = [TEXT_DYNAMIC_COLOR_1=0xA, TEXT_COLOR_WHITE=0x1, TEXT_DYNAMIC_COLOR_3=0xC]
// = [10, 1, 12]. fg = WHITE (not dynamic) → white text on dynamic bg (Continue sub-info).
export const sTextColor_MenuInfo = [10, 1, 12] as const;
(globalThis as Record<string, unknown>).sTextColor_MenuInfo = sTextColor_MenuInfo;

// ═══════════════════════════════════════════════════════════════════════════════
//  Former `gba-text-printer.ts` — 1:1 text rendering engine (text.c), moved back into
//  the text.c mirror (MIRROR Stage 2 dissolution). The window.c struct
//  (Window/createWindow/fillWindowPixelBuffer/Rect/scrollWindow/copyWindowToCanvas)
//  went into window.ts; the characters.h constants (CHAR_*/EOS/EXT_CTRL_*) are
//  imported at the top (single source include/constants/characters), not redefined.
// ═══════════════════════════════════════════════════════════════════════════════

/** sDownArrowYCoords (text.c:75) — Y offset cyclic for the bobbing arrow */
export const DOWN_ARROW_Y_COORDS = [0, 1, 2, 1] as const;
/** Frames between each arrow position (text.c:832 `subStruct->downArrowDelay = 8`) */
export const DOWN_ARROW_DELAY_FRAMES = 8;
/** Line height for FONT_NORMAL (text.c:134 maxLetterHeight + lineSpacing=0) */
export const LINE_HEIGHT = 16;

/** EXTRA_SYMBOL glyphs (1:1 decomp `charmap.txt:1015-1086`). The render does
 *  `currChar = symByte | 0x100` (text.c:1110) → glyph index 0x100..0x1FF. */
export const EXTRA_SYMBOL: Readonly<Record<string, number>> = Object.freeze({
  UP_ARROW_2: 0x00, DOWN_ARROW_2: 0x01, LEFT_ARROW_2: 0x02, RIGHT_ARROW_2: 0x03,
  PLUS: 0x04, LV_2: 0x05, PP: 0x06, ID: 0x07, NO: 0x08, UNDERSCORE: 0x09,
  CIRCLE_1: 0x0A, CIRCLE_2: 0x0B, CIRCLE_3: 0x0C, CIRCLE_4: 0x0D, CIRCLE_5: 0x0E,
  CIRCLE_6: 0x0F, CIRCLE_7: 0x10, CIRCLE_8: 0x11, CIRCLE_9: 0x12,
  ROUND_LEFT_PAREN: 0x13, ROUND_RIGHT_PAREN: 0x14, CIRCLE_DOT: 0x15,
  TRIANGLE: 0x16, BIG_MULT_X: 0x17,
});

/** Keypad icons (1:1 decomp `charmap.txt:1001-1013`). The render does
 *  `CHAR_KEYPAD_ICON(0xF8) + id` → `DrawKeypadIcon(id)` (blits keypad_icons.png).
 *  id = 2nd byte; an exact parallel of EXTRA_SYMBOL but a separate render path. */
export const KEYPAD_ICON: Readonly<Record<string, number>> = Object.freeze({
  A_BUTTON: 0x00, B_BUTTON: 0x01, L_BUTTON: 0x02, R_BUTTON: 0x03,
  START_BUTTON: 0x04, SELECT_BUTTON: 0x05, DPAD_UP: 0x06, DPAD_DOWN: 0x07,
  DPAD_LEFT: 0x08, DPAD_RIGHT: 0x09, DPAD_UPDOWN: 0x0A, DPAD_LEFTRIGHT: 0x0B,
  DPAD_NONE: 0x0C,
});

/** sFontInfos[FONT_NORMAL] (text.c:131) — default dialog text colours */
export const FONT_NORMAL_FG = 2;       // dark gray (palette[2])
export const FONT_NORMAL_BG = 1;       // white (palette[1])
export const FONT_NORMAL_SHADOW = 3;   // cream/light (palette[3])

/** TEXT_COLOR_* constants (cf. include/constants/characters.h:234-249).
 *  Index into the active runtime palette. */
export const TEXT_COLOR = Object.freeze({
  TRANSPARENT: 0x0, WHITE: 0x1, DARK_GRAY: 0x2, LIGHT_GRAY: 0x3,
  RED: 0x4, LIGHT_RED: 0x5, GREEN: 0x6, LIGHT_GREEN: 0x7,
  BLUE: 0x8, LIGHT_BLUE: 0x9, DYNAMIC_COLOR_1: 0xA, DYNAMIC_COLOR_2: 0xB,
  DYNAMIC_COLOR_3: 0xC, DYNAMIC_COLOR_4: 0xD, DYNAMIC_COLOR_5: 0xE, DYNAMIC_COLOR_6: 0xF,
});

// 1:1 STRICT decomp gTextFlags global (= include/text.h struct). Set by scenes/init
// to control the rendering (A/B speed up, auto scroll, arrow shape, etc.).
export const gTextFlags = {
  canABSpeedUpPrint: true,
  useAlternateDownArrow: false,  // 1:1 decomp: Pokenav uses the alternate down arrow.
  forceMidTextSpeed: false,
  autoScroll: false,
};

// Module-level input state updated by RunTextPrinters each frame.
// Read by RenderText (= 1:1 decomp JOY_NEW/JOY_HELD inline).
let _newABPressed = false;
let _heldABPressed = false;
export function _setTextInputState(newAB: boolean, heldAB: boolean): void {
  _newABPressed = newAB;
  _heldABPressed = heldAB;
}
/** Reads the text input state (= the decomp's inline JOY_NEW/JOY_HELD A|B). */
export function _getTextInputState(): { newAB: boolean; heldAB: boolean } {
  return { newAB: _newABPressed, heldAB: _heldABPressed };
}

/** Render states 1:1 decomp `include/text.h:32-39` enum. */
export const RENDER_STATE_HANDLE_CHAR = 0;
export const RENDER_STATE_WAIT = 1;
export const RENDER_STATE_CLEAR = 2;
export const RENDER_STATE_SCROLL_START = 3;
export const RENDER_STATE_SCROLL = 4;
export const RENDER_STATE_WAIT_SE = 5;
export const RENDER_STATE_PAUSE = 6;
/** Backwards-compat alias (points to CLEAR = `\p` behaviour). */
export const RENDER_STATE_WAIT_WITH_DOWN_ARROW = RENDER_STATE_CLEAR;
export const RENDER_STATE_FINISH = -1;  // sentinel value for legacy code.

/** Return codes of runTextPrinter / RenderText. */
export const RENDER_FINISH = 0xFF;
export const RENDER_REPEAT = 1;
export const RENDER_PRINT = 2;
export const RENDER_UPDATE = 3;

/** 1:1 decomp `struct TextPrinterTemplate` (text.h:64-79). currentChar = INDEX
 *  into `printer.encodedString` (decomp: `const u8*` pointer into the string). */
export interface TextPrinterTemplate {
  currentChar: number;
  windowId: number;
  fontId: number;
  x: number;
  y: number;
  currentX: number;
  currentY: number;
  letterSpacing: number;
  lineSpacing: number;
  fgColor: number;
  bgColor: number;
  shadowColor: number;
}

/** 1:1 decomp `struct TextPrinterSubStruct` (text.h:53-62). */
export interface TextPrinterSubStruct {
  fontId: number;
  hasPrintBeenSpedUp: boolean;
  downArrowDelay: number;
  downArrowYPosIdx: number;
  hasFontIdBeenSet: boolean;
  autoScrollDelay: number;
}

export interface TextPrinter {
  // ── 1:1 decomp struct TextPrinter (text.h:81-95) ──
  printerTemplate: TextPrinterTemplate;
  subStruct: TextPrinterSubStruct;
  active: boolean;
  state: number;
  textSpeed: number;
  delayCounter: number;
  scrollDistance: number;
  minLetterSpacing: number;
  japanese: boolean;
  // ── Extensions (NOT in the decomp struct) ──
  encodedString: Uint8Array;
  window: Window;
  instantPath: boolean;
  pauseCounter: number;
  downArrowPixels?: number[][];
  darkDownArrowPixels?: number[][];
  onCharRendered?: (printer: TextPrinter, lastByte: number) => void;
}

/**
 * Blits an 8×16 glyph into the pixelBuffer, remapping idx 0/1/2/3:
 *   0 (BG)→bgColor ; 1 (FG)→fgColor ; 2 (SHADOW)→shadowColor ; 3 (BOX_FILL)→bgColor.
 * See decomp `DecompressGlyphTile` (text.c:526) + `GenerateFontHalfRowLookupTable`.
 */
export function blitGlyphToWindow(
  w: Window,
  glyphPixels: number[],
  dstX: number,
  dstY: number,
  glyphW: number,
  fgColor: number,
  bgColor: number,
  shadowColor: number,
): void {
  const GLYPH_W = 16; // stride, 1:1 font cell 16×16
  for (let py = 0; py < 16; py++) {
    const rowY = dstY + py;
    if (rowY < 0 || rowY >= w.heightPx) continue;
    const rowStart = rowY * w.widthPx;
    for (let px = 0; px < glyphW; px++) {
      const colX = dstX + px;
      if (colX < 0 || colX >= w.widthPx) continue;
      const srcIdx = glyphPixels[py * GLYPH_W + px];
      // 1:1 decomp `GenerateFontHalfRowLookupTable` (text.c:363): 2-bit glyph
      // (0/1/2/3). Mapping: 0→bgColor, 1→fgColor, 2→shadowColor, 3→bgColor
      // (sFontHalfRowOffsets[3]==[0]). Colour==TRANSPARENT(0) → skip (idx 0 =
      // transparent to the compositor); bgColor!=0 → fills the background (red dialog 1:1).
      let mappedIdx: number;
      switch (srcIdx) {
        case 1:
          if (fgColor === 0) continue;
          mappedIdx = fgColor;
          break;
        case 2:
          if (shadowColor === 0) continue;
          mappedIdx = shadowColor;
          break;
        case 3:
        default:
          if (bgColor === 0) continue;
          mappedIdx = bgColor;
          break;
      }
      w.pixelBuffer[rowStart + colX] = mappedIdx & 0x0F;
    }
  }
  w.needsFlush = true;
}

// ─── 1:1 decomp `RenderTextHandleBold` (text.c:1500-1607) ────────────────────
//
// Low-level renderer for the HP NUMBERS in DOUBLE battles — consumed by
// UpdateHpTextInHealthboxInDoubles (battle_interface.c:1216). Unlike RenderText
// (which blits into a window via blitGlyphToWindow), it writes RAW 4bpp TILES into a
// `pixels` buffer supplied by the caller (= gMonSpritesGfxPtr->barFontGfx): for each
// PRINTABLE glyph it pushes 2 tiles (top 0x20 + bottom 0x20) then advances by 0x40 —
// exactly like the decomp (CpuCopy32(gfxBufferTop, pixels, 0x20) ; CpuCopy32(gfxBufferBottom,
// pixels + 0x20, 0x20) ; pixels += 0x40, ll.1597-1599). The control codes
// (COLOR/HIGHLIGHT/SHADOW/FONT/…) drive the colour state WITHOUT consuming a tile
// (1:1 `continue`).
//
// HW/asset BOUNDARY (same emulation as CopyGlyphToWindow): our latfont is
// pre-decoded into pixels idx 0/1/2/3, so DecompressGlyph_Bold/Normal +
// DecompressGlyphTile (text.c:526) are emulated by PACKING gCurGlyph.gfxBuffer
// (top = rows 0-7, bottom = rows 8-15) with the colour mapping of
// GenerateFontHalfRowLookupTable (text.c:363: 0→bg, 1→fg, 2→shadow, 3→bg, see
// blitGlyphToWindow). FONT_BOLD (= decomp sFontBoldJapaneseGlyphs) is NOT
// loaded on the port side (FONT_NAMES has no entry 9 → FONT_NORMAL fallback):
// a COSMETIC asset debt of the DOUBLE path (INERT until the double intro is
// wired). The flow + the tile offsets are 1:1.

/** Maps a 2-bit glyph pixel value → 4bpp colour index (1:1
 *  GenerateFontHalfRowLookupTable: 0→bg, 1→fg, 2→shadow, 3→bg — sFontHalfRowOffsets[3]==[0]). */
function _mapGlyphColorIndex(v: number, fg: number, bg: number, shadow: number): number {
  switch (v) {
    case 1:  return fg & 0xF;
    case 2:  return shadow & 0xF;
    default: return bg & 0xF;  // 0 and 3 → bg
  }
}

/** Packs a half-glyph (8×8, rows [rowStart..rowStart+8[) into 1 4bpp tile
 *  (32 bytes, 4 bytes/row, low nibble = left pixel — cf. LoadBattleBarGfx /
 *  _windowTextDataTo4bpp) into `dest` at `destOff`. `glyph` = pre-decoded 16×16 cell. */
function _packGlyphHalfTile(
  glyph: number[] | null, rowStart: number, dest: Uint8Array, destOff: number,
  fg: number, bg: number, shadow: number,
): void {
  for (let row = 0; row < 8; row++) {
    const gy = (rowStart + row) * 16;  // stride 16 (= glyph cell, cf. blitGlyphToWindow GLYPH_W)
    for (let pc = 0; pc < 4; pc++) {
      const v1 = glyph ? (glyph[gy + pc * 2] ?? 0) : 0;
      const v2 = glyph ? (glyph[gy + pc * 2 + 1] ?? 0) : 0;
      dest[destOff + row * 4 + pc] =
        _mapGlyphColorIndex(v1, fg, bg, shadow) | (_mapGlyphColorIndex(v2, fg, bg, shadow) << 4);
    }
  }
}

/** 1:1 decomp `u8 RenderTextHandleBold(u8 *pixels, u8 fontId, u8 *str)` (text.c:1500).
 *  `str` = ENCODED string (charmap bytes + EXT_CTRL_CODE codes), like the decomp's
 *  `u8 *str`. Writes the glyph tiles into `pixels`; returns 1 (1:1). */
export function RenderTextHandleBold(pixels: Uint8Array, fontId: number, str: Uint8Array): number {
  // 1:1 ll.1511-1517: SaveTextColors + GenerateFontHalfRowLookupTable(WHITE,
  // TRANSPARENT, LIGHT_GRAY). The port has no GLOBAL sFontHalfRowLookupTable
  // (emulated by pre-decoded pixels) → the colour state is LOCAL to the function;
  // Save/Restore/Generate become the local (fg,bg,shadow) tracking applied to the
  // packing of each glyph. Defaults 1:1.
  let fgColor: number = TEXT_COLOR.WHITE;
  let bgColor: number = TEXT_COLOR.TRANSPARENT;
  let shadowColor: number = TEXT_COLOR.LIGHT_GRAY;
  let strPos = 0;
  let pixOff = 0;
  let temp = 0;

  do {
    temp = str[strPos++] ?? EOS;
    switch (temp) {
      case EXT_CTRL_CODE_BEGIN: {
        const temp2 = str[strPos++] ?? EOS;
        switch (temp2) {
          case EXT_CTRL_CODE_COLOR_HIGHLIGHT_SHADOW:  // 1:1 ll.1530-1535
            fgColor = str[strPos++] ?? fgColor;
            bgColor = str[strPos++] ?? bgColor;
            shadowColor = str[strPos++] ?? shadowColor;
            continue;
          case EXT_CTRL_CODE_COLOR:      fgColor = str[strPos++] ?? fgColor; continue;      // ll.1536-1539
          case EXT_CTRL_CODE_HIGHLIGHT:  bgColor = str[strPos++] ?? bgColor; continue;      // ll.1540-1543
          case EXT_CTRL_CODE_SHADOW:     shadowColor = str[strPos++] ?? shadowColor; continue; // ll.1544-1547
          case EXT_CTRL_CODE_FONT:       fontId = str[strPos++] ?? fontId; break;            // ll.1548-1550
          case EXT_CTRL_CODE_PLAY_BGM:                                                        // ll.1551-1553
          case EXT_CTRL_CODE_PLAY_SE:
            strPos++;   // 1:1 fallthrough: consumes 1 more byte…
            strPos++;   // …then falls into the group below (+1 byte). Net = +2.
            break;
          case EXT_CTRL_CODE_PALETTE:            // 1:1 ll.1554-1564: codes with a 1-byte arg → skip.
          case EXT_CTRL_CODE_PAUSE:
          case EXT_CTRL_CODE_ESCAPE:
          case EXT_CTRL_CODE_SHIFT_RIGHT:
          case EXT_CTRL_CODE_SHIFT_DOWN:
          case EXT_CTRL_CODE_CLEAR:
          case EXT_CTRL_CODE_SKIP:
          case EXT_CTRL_CODE_CLEAR_TO:
          case EXT_CTRL_CODE_MIN_LETTER_SPACING:
            strPos++;
            break;
          default:  // 1:1 ll.1565-1572: RESET_FONT/PAUSE_UNTIL_PRESS/WAIT_SE/FILL_WINDOW/JPN/ENG/default → continue.
            continue;
        }
        break;
      }
      case CHAR_DYNAMIC:        // 1:1 ll.1575-1580: codes with a 1-byte arg → skip.
      case CHAR_KEYPAD_ICON:
      case CHAR_EXTRA_SYMBOL:
      case PLACEHOLDER_BEGIN:
        strPos++;
        break;
      case CHAR_PROMPT_SCROLL:  // 1:1 ll.1581-1585: no arg, no glyph.
      case CHAR_PROMPT_CLEAR:
      case CHAR_NEWLINE:
      case EOS:
        break;
      default: {  // 1:1 ll.1586-1600: decompresses the glyph (bold/normal) → 2 tiles, advances 0x40.
        _fillCurGlyph(fontId === FONT_BOLD ? FONT_BOLD : FONT_NORMAL, temp);
        const glyph = gCurGlyph.gfxBuffer;
        _packGlyphHalfTile(glyph, 0, pixels, pixOff, fgColor, bgColor, shadowColor);        // gfxBufferTop
        _packGlyphHalfTile(glyph, 8, pixels, pixOff + 0x20, fgColor, bgColor, shadowColor);  // gfxBufferBottom
        pixOff += 0x40;
        break;
      }
    }
  } while (temp !== EOS);

  return 1;  // 1:1 l.1606: RestoreTextColors (no-op: local state); return 1.
}

/**
 * Encodes a JS string into bytes for the engine, via charmap.
 * (No \p / \l here — handled upstream by paginate, but escapes are processed.)
 */
/** 1:1 charmap.txt: multi-byte entries (tiles composed from the font). */
const CHARMAP_LIGATURES: Readonly<Record<string, readonly number[]>> = {
  PKMN: [0x53, 0x54],                          // "POKéMON"
  POKEBLOCK: [0x55, 0x56, 0x57, 0x58, 0x59],   // "POKéBLOCK"
};

export function encodeStringForFont(str: string, charmap: Record<string, number>): Uint8Array {
  const bytes: number[] = [];
  let i = 0;
  while (i < str.length) {
    const ch = str[i];
    if (ch === '\n') {
      bytes.push(CHAR_NEWLINE);
      i++;
      continue;
    }
    // 1:1 decomp escapes: \p = PROMPT_CLEAR, \l = PROMPT_SCROLL, \n = newline.
    if (ch === '\\' && i + 1 < str.length) {
      const next = str[i + 1];
      if (next === 'p') { bytes.push(CHAR_PROMPT_CLEAR); i += 2; continue; }
      if (next === 'l') { bytes.push(CHAR_PROMPT_SCROLL); i += 2; continue; }
      if (next === 'n') { bytes.push(CHAR_NEWLINE); i += 2; continue; }
    }
    if (ch === '{') {
      const closeIdx = str.indexOf('}', i + 1);
      if (closeIdx > 0) {
        const inner = str.slice(i + 1, closeIdx).trim();
        if (inner === 'PAUSE_UNTIL_PRESS') {
          bytes.push(EXT_CTRL_CODE_BEGIN, EXT_CTRL_CODE_PAUSE_UNTIL_PRESS);
          i = closeIdx + 1;
          continue;
        }
        // ext codes WITHOUT textual param (WAIT_SE 0 args; PLAY_BGM/PLAY_SE + raw u16 arg following).
        if (inner === 'WAIT_SE') { bytes.push(EXT_CTRL_CODE_BEGIN, EXT_CTRL_CODE_WAIT_SE); i = closeIdx + 1; continue; }
        if (inner === 'PLAY_BGM') { bytes.push(EXT_CTRL_CODE_BEGIN, EXT_CTRL_CODE_PLAY_BGM); i = closeIdx + 1; continue; }
        if (inner === 'PLAY_SE') { bytes.push(EXT_CTRL_CODE_BEGIN, EXT_CTRL_CODE_PLAY_SE); i = closeIdx + 1; continue; }
        // {PLAY_SE SE_X} / {PLAY_BGM MUS_X} with a NAMED argument (form of the extracted
        // texts, e.g. gText_12PoofForgotMove "{PLAY_SE SE_BALL_BOUNCE_1}Tadaa!"): 1:1 binary
        // decomp format = BEGIN + code + u16 LE (the renderer reads the id → PlaySE/PlayBGM).
        // The SE_*/MUS_* → id resolution goes through the decomp constants table
        // (= same source as playse/playbgm of the byte-VM).
        const mSnd = inner.match(/^(PLAY_SE|PLAY_BGM)\s+(\S+)$/);
        if (mSnd) {
          const id = /^(\d|0x)/i.test(mSnd[2]) ? Number(mSnd[2]) : resolveDecompConstant(mSnd[2]);
          if (typeof id === 'number' && Number.isFinite(id)) {
            bytes.push(EXT_CTRL_CODE_BEGIN,
              mSnd[1] === 'PLAY_SE' ? EXT_CTRL_CODE_PLAY_SE : EXT_CTRL_CODE_PLAY_BGM,
              id & 0xFF, (id >> 8) & 0xFF);
          } else {
            console.warn('[text] encodeStringForFont: sound constant not resolved', inner);
          }
          i = closeIdx + 1;
          continue;
        }
        // literal byte {0xNN} (raw arg of an ext code, e.g. song id of PLAY_BGM).
        if (/^0x[0-9a-fA-F]{1,2}$/.test(inner)) { bytes.push(parseInt(inner, 16) & 0xFF); i = closeIdx + 1; continue; }
        // 1:1 decomp src/text.c:1023-1043: COLOR/SHADOW/HIGHLIGHT/PAUSE + CLEAR/SKIP/
        // CLEAR_TO/MIN_LETTER_SPACING/FONT (kerning naming_screen.c sNamingScreenKeyboardText).
        // Token bytes follow pokeemerald/charmap.txt:50,416,440-444,1049.
        const namedFonts: Record<string, number> = { FONT_SMALL: 0, FONT_NORMAL: 1, FONT_SHORT: 2, FONT_NARROW: 7, FONT_SMALL_NARROW: 8 };
        if (Object.prototype.hasOwnProperty.call(namedFonts, inner)) {
          bytes.push(EXT_CTRL_CODE_BEGIN, EXT_CTRL_CODE_FONT, namedFonts[inner]);
          i = closeIdx + 1;
          continue;
        }
        if (inner === 'PK') { bytes.push(0x53); i = closeIdx + 1; continue; }
        // pokeemerald charmap.txt:45 `LV = 34` (the "Lv" glyph; gText_LevelSymbol / gText_Lv = "{LV}").
        if (inner === 'LV') { bytes.push(0x34); i = closeIdx + 1; continue; }
        if (inner === 'EMOJI_AT') { bytes.push(CHAR_EXTRA_SYMBOL, 0xDA); i = closeIdx + 1; continue; }
        const colors = inner.match(/^COLOR_HIGHLIGHT_SHADOW\s+(\S+)\s+(\S+)\s+(\S+)$/);
        if (colors) {
          const values = colors.slice(1).map(name => (TEXT_COLOR as Record<string, number>)[name.replace(/^DYNAMIC_COLOR([1-6])$/, 'DYNAMIC_COLOR_$1')]);
          if (values.every(value => value !== undefined)) {
            bytes.push(EXT_CTRL_CODE_BEGIN, EXT_CTRL_CODE_COLOR_HIGHLIGHT_SHADOW, ...values);
            i = closeIdx + 1;
            continue;
          }
        }
        const m = inner.match(/^(COLOR|SHADOW|HIGHLIGHT|PAUSE|CLEAR_TO|CLEAR|SKIP|MIN_LETTER_SPACING|FONT)\s+(\S+)$/);
        if (m) {
          const cmd = m[1];
          const param = m[2];
          let subCode: number | null = null;
          let value: number | null = null;
          if (cmd === 'FONT') {
            subCode = EXT_CTRL_CODE_FONT;
            const fontMap: Record<string, number> = { SMALL: 0, NORMAL: 1, SHORT: 2, NARROW: 7, SMALL_NARROW: 8, BOLD: 9 };
            value = fontMap[param] ?? parseInt(param, 10);
          }
          else if (cmd === 'COLOR') { subCode = EXT_CTRL_CODE_COLOR; value = (TEXT_COLOR as Record<string, number>)[param] ?? null; }
          else if (cmd === 'SHADOW') { subCode = EXT_CTRL_CODE_SHADOW; value = (TEXT_COLOR as Record<string, number>)[param] ?? null; }
          else if (cmd === 'HIGHLIGHT') { subCode = EXT_CTRL_CODE_HIGHLIGHT; value = (TEXT_COLOR as Record<string, number>)[param] ?? null; }
          else if (cmd === 'PAUSE') { subCode = EXT_CTRL_CODE_PAUSE; value = parseInt(param, 10); }
          else if (cmd === 'CLEAR') { subCode = EXT_CTRL_CODE_CLEAR; value = parseInt(param, 10); }
          else if (cmd === 'SKIP') { subCode = EXT_CTRL_CODE_SKIP; value = parseInt(param, 10); }
          else if (cmd === 'CLEAR_TO') { subCode = EXT_CTRL_CODE_CLEAR_TO; value = parseInt(param, 10); }
          else if (cmd === 'MIN_LETTER_SPACING') { subCode = EXT_CTRL_CODE_MIN_LETTER_SPACING; value = parseInt(param, 10); }
          if (subCode !== null && value !== null && Number.isFinite(value)) {
            bytes.push(EXT_CTRL_CODE_BEGIN, subCode, value);
            i = closeIdx + 1;
            continue;
          }
        }
        // 1:1 decomp EXTRA_SYMBOL `{LV_2}` `{NO}` etc → CHAR_EXTRA_SYMBOL(0xF9) + symByte.
        const sym = EXTRA_SYMBOL[inner as keyof typeof EXTRA_SYMBOL];
        if (sym !== undefined) {
          bytes.push(CHAR_EXTRA_SYMBOL, sym);
          i = closeIdx + 1;
          continue;
        }
        // 1:1 decomp charmap.txt:1001-1013 keypad icons `{A_BUTTON}` `{DPAD_NONE}` etc
        // → CHAR_KEYPAD_ICON(0xF8) + id. Rendered by DrawKeypadIcon (RenderText), which makes
        // every icon-bearing strings.json text work (naming, PC, options…).
        const keypadId = KEYPAD_ICON[inner as keyof typeof KEYPAD_ICON];
        if (keypadId !== undefined) {
          bytes.push(CHAR_KEYPAD_ICON, keypadId);
          i = closeIdx + 1;
          continue;
        }
        // 1:1 charmap.txt multi-byte ligatures: {PKMN} = 53 54 ("POKéMON"),
        // {POKEBLOCK} = 55 56 57 58 59 ("POKéBLOCK") — tiles composed from the font.
        const liga = CHARMAP_LIGATURES[inner];
        if (liga !== undefined) {
          bytes.push(...liga);
          i = closeIdx + 1;
          continue;
        }
      }
      // Unknown: skip (already processed by substitutePlaceholders or unsupported).
      i = closeIdx > 0 ? closeIdx + 1 : i + 1;
      continue;
    }
    bytes.push(charmap[ch] ?? charmap[' '] ?? 0);
    i++;
  }
  bytes.push(EOS);
  return new Uint8Array(bytes);
}

export interface AddTextPrinterOpts {
  window: Window;
  encodedString: Uint8Array;
  windowId?: number;
  fontId?: number;
  x?: number;
  y?: number;
  fgColor?: number;
  bgColor?: number;
  shadowColor?: number;
  letterSpacing?: number;
  lineSpacing?: number;
  textSpeed?: number;
  downArrowPixels?: number[][];
  darkDownArrowPixels?: number[][];
  onCharRendered?: (printer: TextPrinter, lastByte: number) => void;
}

export function addTextPrinter(opts: AddTextPrinterOpts): TextPrinter {
  const x = opts.x ?? 0;
  const y = opts.y ?? 1;
  // 1:1 decomp `text.c:271-298 AddTextPrinter`: --textSpeed at init if typewriter
  // (speed != TEXT_SKIP_DRAW && != 0), otherwise 0 = instant path. sTextSpeeds = {SLOW=8,
  // MID=4, FAST=1} → after --, FAST stored=0 → 1 char/frame = the JOY_HELD(A/B) speed.
  const TEXT_SKIP_DRAW = 255;
  const inputSpeed = opts.textSpeed ?? 0;
  const isInstantPath = inputSpeed === TEXT_SKIP_DRAW || inputSpeed === 0;
  const normalizedSpeed = isInstantPath ? 0 : (inputSpeed - 1);
  const fontId = opts.fontId ?? 1;  // 1 = FONT_NORMAL (decomp default)
  return {
    printerTemplate: {
      currentChar: 0,
      windowId: opts.windowId ?? 0,
      fontId,
      x, y,
      currentX: x,
      currentY: y,
      letterSpacing: opts.letterSpacing ?? 0,
      lineSpacing: opts.lineSpacing ?? 0,
      fgColor: opts.fgColor ?? FONT_NORMAL_FG,
      bgColor: opts.bgColor ?? FONT_NORMAL_BG,
      shadowColor: opts.shadowColor ?? FONT_NORMAL_SHADOW,
    },
    subStruct: {
      fontId,
      hasPrintBeenSpedUp: false,
      downArrowDelay: 0,
      downArrowYPosIdx: 0,
      hasFontIdBeenSet: true,
      autoScrollDelay: 0,
    },
    active: true,  // 1:1 decomp sTempTextPrinter.active = TRUE (text.c:279)
    state: RENDER_STATE_HANDLE_CHAR,
    textSpeed: normalizedSpeed,
    delayCounter: 0,
    scrollDistance: 0,
    minLetterSpacing: 0,
    japanese: false,
    encodedString: opts.encodedString,
    window: opts.window,
    instantPath: isInstantPath,
    pauseCounter: 0,
    downArrowPixels: opts.downArrowPixels,
    darkDownArrowPixels: opts.darkDownArrowPixels,
    onCharRendered: opts.onCharRendered,
  };
}

/** Legacy wrapper → delegates to `RenderText` (state machine 1:1 text.c:934). */
export function runTextPrinter(printer: TextPrinter): number {
  return RenderText(printer);
}

/**
 * Blits / refreshes the down arrow at (currentX, currentY) with the bobbing animation.
 * See decomp `TextPrinterDrawDownArrow` (text.c:787-836). `useAlternateDownArrow`
 * is read at DRAW time (battle=alt, field=normal).
 */
export function textPrinterDrawDownArrow(printer: TextPrinter): void {
  const arrowPixels = gTextFlags.useAlternateDownArrow
    ? (printer.darkDownArrowPixels ?? printer.downArrowPixels)
    : printer.downArrowPixels;
  if (!arrowPixels) return;

  if (printer.subStruct.downArrowDelay !== 0) {
    printer.subStruct.downArrowDelay--;
    return;
  }

  // Clear the old arrow (8×16 rect, bg colour)
  fillWindowPixelRect(
    printer.window,
    printer.printerTemplate.bgColor,
    printer.printerTemplate.currentX,
    printer.printerTemplate.currentY,
    8,
    16,
  );

  // Blit the new arrow with a Y offset according to yPosIdx
  const srcYOffset = DOWN_ARROW_Y_COORDS[printer.subStruct.downArrowYPosIdx & 3];
  blitArrowAt(
    printer.window,
    arrowPixels,
    printer.printerTemplate.currentX,
    printer.printerTemplate.currentY,
    srcYOffset,
  );

  printer.subStruct.downArrowDelay = DOWN_ARROW_DELAY_FRAMES;
  printer.subStruct.downArrowYPosIdx++;
}

/**
 * Blits the 8×16 arrow at (dstX, dstY) by sampling src at (0, srcY). `if (srcIdx===0)
 * continue` = 1:1 `BlitBitmapRectToWindow` colorKey 0 transparent (window.c:411).
 */
function blitArrowAt(
  w: Window,
  arrowPixels: number[][],
  dstX: number,
  dstY: number,
  srcYOffset: number,
): void {
  const arrowW = 8;
  const arrowH = 16;
  for (let py = 0; py < arrowH; py++) {
    const srcY = py + srcYOffset;
    if (srcY < 0 || srcY >= arrowPixels.length) continue;
    const srcRow = arrowPixels[srcY];
    const dstRowY = dstY + py;
    if (dstRowY < 0 || dstRowY >= w.heightPx) continue;
    const rowStart = dstRowY * w.widthPx;
    for (let px = 0; px < arrowW; px++) {
      const srcIdx = srcRow[px] ?? 0;
      if (srcIdx === 0) continue; // colorKey 0 = transparent
      const colX = dstX + px;
      if (colX < 0 || colX >= w.widthPx) continue;
      w.pixelBuffer[rowStart + colX] = srcIdx & 0x0F;
    }
  }
  w.needsFlush = true;
}

/** Resets the arrow state machine (call when advancing the page or hiding). */
export function resetDownArrow(printer: TextPrinter): void {
  printer.subStruct.downArrowDelay = 0;
  printer.subStruct.downArrowYPosIdx = 0;
}
