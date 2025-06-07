/**
 * dynamic_placeholder_text_util.ts — 1:1 STRICT port of
 * `decomps/pokeemeraude/src/dynamic_placeholder_text_util.c`.
 *
 * Byte-level (Stage 3, 2026-06-24): operates on `Uint8Array` charmap buffers, as the
 * decomp does. `CHAR_DYNAMIC (0xF7)` followed by a byte index → replaced by the bytes of
 * `sStringPointers[idx]`. (Before: transitional JS-string path with `{DYNAMIC n}` tokens;
 * the byte path is now direct, the layout is encoded via `encodeOwText`, which
 * emits `[CHAR_DYNAMIC, n]`.)
 *
 * Decomp source (complete):
 *   static EWRAM_DATA const u8 *sStringPointers[8] = {};
 *   Reset()                    → for i<8: sStringPointers[i]=NULL
 *   SetPlaceholderPtr(idx,ptr) → if (idx<8) sStringPointers[idx]=ptr
 *   GetPlaceholderPtr(idx)     → return sStringPointers[idx]
 *   ExpandPlaceholders(d,s)    → while(*s!=EOS){ if(*s!=CHAR_DYNAMIC)*d++=*s++;
 *                                else{ s++; if(sStringPointers[*s]) d=StringCopy
 *                                (d,sStringPointers[*s]); s++; } } *d=EOS; return d;
 */

import { EOS, CHAR_DYNAMIC } from '../include/constants/characters';
import { StringCopy } from './string_util';

/** 1:1 decomp `static EWRAM_DATA const u8 *sStringPointers[8] = {}`. */
const sStringPointers: (Uint8Array | null)[] = [null, null, null, null, null, null, null, null];

/** 1:1 decomp `DynamicPlaceholderTextUtil_Reset`. */
export function DynamicPlaceholderTextUtil_Reset(): void {
  for (let i = 0; i < sStringPointers.length; i++) {
    sStringPointers[i] = null;
  }
}

/** 1:1 decomp `DynamicPlaceholderTextUtil_SetPlaceholderPtr(idx, ptr)`. */
export function DynamicPlaceholderTextUtil_SetPlaceholderPtr(idx: number, ptr: Uint8Array): void {
  if (idx >= 0 && idx < sStringPointers.length) {
    sStringPointers[idx] = ptr;
  }
}

/** 1:1 decomp `DynamicPlaceholderTextUtil_GetPlaceholderPtr(idx)`. */
export function DynamicPlaceholderTextUtil_GetPlaceholderPtr(idx: number): Uint8Array | null {
  return sStringPointers[idx] ?? null;
}

/** 1:1 decomp `u8 *DynamicPlaceholderTextUtil_ExpandPlaceholders(u8 *dest, const u8 *src)`:
 *  scans `src`; on `CHAR_DYNAMIC` (0xF7) it reads the next index and `StringCopy`s the
 *  buffer `sStringPointers[idx]` into `dest` (skipped if NULL), otherwise copies the byte.
 *  Terminates `dest` with EOS, returns the advanced `dest` (subarray at the EOS). */
export function DynamicPlaceholderTextUtil_ExpandPlaceholders(dest: Uint8Array, src: Uint8Array): Uint8Array {
  let d = 0;
  let s = 0;
  while (src[s] !== EOS) {
    if (src[s] !== CHAR_DYNAMIC) {
      dest[d++] = src[s++];
    } else {
      s++;
      const ptr = sStringPointers[src[s]];
      if (ptr != null) {
        // 1:1 decomp `dest = StringCopy(dest, sStringPointers[*src])`.
        const before = dest.subarray(d);
        const after = StringCopy(before, ptr);
        d += before.length - after.length;
      }
      s++;
    }
  }
  dest[d] = EOS;
  return dest.subarray(d);
}
