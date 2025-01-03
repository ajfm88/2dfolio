/**
 * include/string_util.ts — 1:1 mirror of `decomp/include/string_util.h`.
 *
 * STATELESS 100% ported surface (pure buffer + Convert*StringN + multibyte +
 * ext-ctrl-codes + Japanese + braille). STAGE 0 (1:1 text migration, 2026-06-05):
 * the node WITH STATE is ported byte-level — EWRAM buffers `gStringVar1-4` (Uint8Array)
 * + `StringExpandPlaceholders` (recursive) + `GetExpandedPlaceholder`. NON-BREAKING:
 * coexists with the ASCII path `gba-text-system.ts` until the flip `__USE_DECOMP_TEXT__`
 * (Stages 1-5). See docs/TEXT-DATA-1TO1-MIGRATION-PLAN.md.
 */

/** 1:1 decomp `enum StringConvertMode` (string_util.h:9-14). */
export const STR_CONV_MODE_LEFT_ALIGN = 0;
export const STR_CONV_MODE_RIGHT_ALIGN = 1;
export const STR_CONV_MODE_LEADING_ZEROS = 2;

export {
  // Buffers EWRAM (1:1 `extern u8 gStringVarN[]`).
  gStringVar1, gStringVar2, gStringVar3, gStringVar4,
  StringCopy_Nickname, StringGet_Nickname, StringCopy_PlayerName,
  StringCopy, StringAppend, StringCopyN, StringAppendN,
  StringLength, StringCompare, StringCompareN, IsStringLengthAtLeast,
  StringFill, StringCopyPadded, StringFillWithTerminator,
  ConvertIntToDecimalStringN, ConvertUIntToDecimalStringN, ConvertIntToHexStringN,
  StringBraille, StringCopyN_Multibyte, StringLength_Multibyte,
  WriteColorChangeControlCode, IsStringJapanese, IsStringNJapanese,
  GetExtCtrlCodeLength, StringCompareWithoutExtCtrlCodes,
  ConvertInternationalString, StripExtCtrlCodes,
  StringExpandPlaceholders, GetExpandedPlaceholder,
} from '../src/string_util';
