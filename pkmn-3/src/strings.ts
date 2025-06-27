/**
 * strings.ts — 1:1 mirror (PARTIAL) of `decomp/src/strings.c` (+ include/strings.h).
 *
 * STAGE 0 of the TEXT 1:1 workstream (docs/TEXT-DATA-1TO1-MIGRATION-PLAN.md). Ports
 * ONLY the `gText_ExpandedPlaceholder_*` needed by `StringExpandPlaceholders`
 * (string_util.ts). The REST of strings.c (OW/menu data = thousands of strings)
 * = Stage 1 (re-encoding of the `auto-asm/data/**` extraction, token→byte).
 *
 * ⚠️ TRANSITIONAL ENCODING BRIDGE: in the decomp these `const u8[]` are encoded
 * at BUILD by the preprocessor `_("…")` (charmap.txt). Here we encode at RUNTIME
 * via `charmap.json`, the project convention (gba-text-system /
 * battle-message all encode at runtime). `InitTextData(charmap)` must be called
 * once (boot — Stage 3; or the headless STAGE 0 test). When Stage 1 re-encodes
 * the data at build, this runtime encoding will disappear (native byte data).
 */
import { EOS } from '../include/constants/characters';

// ─── Transitional charmap (will become the canonical charmap of text.ts at Stage 2) ─
let _textCharmap: Record<string, number> | null = null;

/**
 * Transitional bridge: encodes a source JS string → charmap bytes + final EOS.
 * = RUNTIME analogue of the decomp's preprocessor `_("…")` (build-time). A char
 * absent from the charmap falls back to the space (the signal of a missing char to fix
 * AT THE SOURCE = charmap.json, not by substitution). Before InitTextData
 * (charmap null) → everything falls back to 0 + EOS.
 */
function encodeText(s: string): Uint8Array {
  const cm = _textCharmap;
  const out = new Uint8Array(s.length + 1);
  for (let i = 0; i < s.length; i++) {
    const b = cm ? cm[s[i]] : undefined;
    out[i] = (b === undefined) ? (cm?.[' '] ?? 0) : b;
  }
  out[s.length] = EOS;
  return out;
}

/** Empty string `_("")` = just the EOS terminator (init helper for the placeholders;
 *  `new Uint8Array` to unify the buffer type with `encodeText`). */
function eos(): Uint8Array {
  const a = new Uint8Array(1);
  a[0] = EOS;
  return a;
}

// ════════════════════════════════════════════════════════════════════════════
//  1:1 decomp strings.c: gText_ExpandedPlaceholder_* (FR from pokeemeraude)
//  strings.c:7-20. Empty/Kun/Chan = _("") (empty in FR) → CONST [EOS]. The others
//  are filled by InitTextData (let → ES live binding read by string_util.ts).
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp strings.c:7 `gText_ExpandedPlaceholder_Empty[] = _("")`. */
export const gText_ExpandedPlaceholder_Empty: Uint8Array = eos();
/** 1:1 decomp strings.c:8 `gText_ExpandedPlaceholder_Kun[] = _("")` (FR: empty). */
export const gText_ExpandedPlaceholder_Kun: Uint8Array = eos();
/** 1:1 decomp strings.c:9 `gText_ExpandedPlaceholder_Chan[] = _("")` (FR: empty). */
export const gText_ExpandedPlaceholder_Chan: Uint8Array = eos();

/** 1:1 pokeemerald strings.c:12 `_("EMERALD")` (PLACEHOLDER_ID_VERSION). */
export let gText_ExpandedPlaceholder_Emerald: Uint8Array = eos();
/** 1:1 decomp strings.c:13 `_("AQUA")`. */
export let gText_ExpandedPlaceholder_Aqua: Uint8Array = eos();
/** 1:1 decomp strings.c:14 `_("MAGMA")`. */
export let gText_ExpandedPlaceholder_Magma: Uint8Array = eos();
/** 1:1 pokeemerald strings.c:15 `_("ARCHIE")`. */
export let gText_ExpandedPlaceholder_Archie: Uint8Array = eos();
/** 1:1 pokeemerald strings.c:16 `_("MAXIE")`. */
export let gText_ExpandedPlaceholder_Maxie: Uint8Array = eos();
/** 1:1 decomp strings.c:17 `_("KYOGRE")`. */
export let gText_ExpandedPlaceholder_Kyogre: Uint8Array = eos();
/** 1:1 decomp strings.c:18 `_("GROUDON")`. */
export let gText_ExpandedPlaceholder_Groudon: Uint8Array = eos();
/** 1:1 pokeemerald strings.c:19 `_("BRENDAN")` (male rival, used when the player is female). */
export let gText_ExpandedPlaceholder_Brendan: Uint8Array = eos();
/** 1:1 pokeemerald strings.c:20 `_("MAY")` (female rival, used when the player is male). */
export let gText_ExpandedPlaceholder_May: Uint8Array = eos();

/**
 * Transitional bridge: provides the charmap + encodes the `gText_ExpandedPlaceholder_*`
 * FR. Call once (boot — Stage 3; the headless STAGE 0 test calls it).
 * (Stage 1 will re-encode this data at build → this runtime encoding will disappear.)
 */
export function InitTextData(charmap: Record<string, number>): void {
  _textCharmap = charmap;
  gText_ExpandedPlaceholder_Emerald = encodeText('EMERALD');
  gText_ExpandedPlaceholder_Aqua = encodeText('AQUA');
  gText_ExpandedPlaceholder_Magma = encodeText('MAGMA');
  gText_ExpandedPlaceholder_Archie = encodeText('ARCHIE');
  gText_ExpandedPlaceholder_Maxie = encodeText('MAXIE');
  gText_ExpandedPlaceholder_Kyogre = encodeText('KYOGRE');
  gText_ExpandedPlaceholder_Groudon = encodeText('GROUDON');
  gText_ExpandedPlaceholder_Brendan = encodeText('BRENDAN');
  gText_ExpandedPlaceholder_May = encodeText('MAY');
}

/**
 * Transitional bridge for `ExpandPlaceholder_PlayerName` (string_util.ts): encodes
 * a JS-string name (gSaveBlock2.playerName) into charmap bytes. Stage 4: playerName
 * will become a native u8[] → this bridge disappears.
 */
export function EncodePlayerName(name: string): Uint8Array {
  return encodeText(name);
}

/** True if the transitional charmap is loaded (placeholders encoded). */
export function IsTextDataInitialized(): boolean {
  return _textCharmap !== null;
}
