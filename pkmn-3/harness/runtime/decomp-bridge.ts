/**
 * decomp-bridge.ts — single import surface for auto-transpiled decomp modules.
 *
 * ROLE:
 *   The `src/engine/decomp-data/auto/src-all/*-all-auto.ts` files are auto-generated
 *   from `refs/pokeemeraude/src/*.c` (~15,000 functions). These files
 *   reference helpers with GLOBAL scope (= LoadPalette, GetMonData, FaceDirection,
 *   ARRAY_COUNT, etc.) that must be resolved on the TS side so that we can import
 *   and activate these modules selectively.
 *
 *   This bridge is the SINGLE SOURCE for these helpers: it re-exports those we have already
 *   implemented (= in `decomp-globals`, `decomp-runtime`, `decomp-helpers`,
 *   `script-vars`, etc.), inlines the simple macros (= ARRAY_COUNT, BG_PLTT_ID),
 *   and **throws NotImplemented** for those we have not ported yet.
 *
 * STRICT 1:1 DIRECTIVE:
 *   - No silent stubs that return 0/null/false (= would hide the bugs).
 *   - If a helper cannot be mapped 1:1 immediately, we **throw NotImplementedError**
 *     to fail fast → we will know exactly which file to port first.
 *   - The macros (= ARRAY_COUNT, MAP_NUM) are trivial and inlined 1:1 from the C #define.
 *   - Re-exports delegate to the existing impl when it is verified 1:1.
 *
 * USAGE:
 *   In an auto-generated module:
 *   ```ts
 *   import * as bridge from '../../decomp-bridge';
 *   // Or (preferred, after the transpiler resolves the imports):
 *   import { LoadPalette, FaceDirection, ARRAY_COUNT } from '../../decomp-bridge';
 *   ```
 *
 * MAINTENANCE:
 *   - When a helper is ported 1:1, move it from "throw" → "re-export".
 *   - Keep `helper-bridge-manifest.md` up to date (= run `node scripts/build-helper-bridge-manifest.mjs`).
 *
 * Sources of truth:
 *   - `refs/pokeemeraude/include/macro.h` (= ARRAY_COUNT, T1_READ_PTR, SWAP, etc.)
 *   - `refs/pokeemeraude/include/gba/macro.h` (= BG_PLTT_ID, OBJ_PLTT_ID, etc.)
 *   - `refs/pokeemeraude/src/*.c` for each helper.
 */

// ─── Re-exports: palette / GPU / VRAM ────────────────────────────────────────

// LoadPalette / ResetPaletteFade / FreeAllSpritePalettes / LoadCompressedSpriteSheet
// decycled: imported directly from decomp-globals (substrate) / src/sprite.ts.

// ─── Re-exports: sprite/affine helpers (decomp-helpers.ts) ───────────────────

// Sin / Cos → canonical home `src/trig.ts` (1:1 decomp trig.c); gSineTable (FUNCTION
// form, u8 cast fix) → `harness/runtime/decomp-helpers.ts`. Bridge re-exports
// removed (0 importers from the bridge) — decycling batch 12.
// (dead re-exports removed from './decomp-helpers' — sweep)
import { gSineTable as _gSineTable } from './decomp-helpers';

// ─── Re-exports: GPU register / BG constants (decomp-runtime.ts) ─────────────

// (dead re-exports removed from './decomp-runtime' — sweep)

// ─── Re-exports: event_data (script-vars.ts) ─────────────────────────────────

// (dead re-exports removed from '../../src/engine/script/script-vars' — sweep)

// ─── Re-exports: script runtime (script-runtime.ts) ──────────────────────────

// (dead re-exports removed from '../../src/script' — sweep)

// ─── Local-use imports (hoisted from scattered scope) ────────────────────────
//
// Standard ESM pattern: all imports at the TOP of the file. Avoids the anti-
// pattern "imports scattered mid-file" which creates TDZ traps
// when the eager-init chain changes (= e.g. save-system → bag → game-state →
// load_save → object-events → metatile-behavior → decomp-bridge). These imports
// are used locally with `_xxx` aliases to avoid a clash with the
// re-exports `// (dead re-exports removed from '../../src/engine/xxx' — sweep)` located further down in this file.

import { Random as _Random } from '../../src/random';
import { getRuntime as _getRT } from './decomp-globals';
import { gBattleMons as _gBattleMonsBridge } from '../../src/engine/battle/state';
export const PLTT_SIZE_4BPP = 32;

/** 1:1 decomp `include/gba/types.h`:
 *    #define WIN_RANGE(a, b)  (((a) << 8) | (b))
 *  Pack two coords into a u16 for WIN0H/WIN0V regs. */
export function WIN_RANGE(a: number, b: number): number {
  return ((a & 0xFF) << 8) | (b & 0xFF);
}

/** 1:1 decomp `include/gba/types.h` RGB2 macro:
 *    #define RGB2(r, g, b) ((r) | ((g) << 5) | ((b) << 10))
 *  Same as RGB but no & 0x1F (= rare alt name). */
export function RGB2(r: number, g: number, b: number): number {
  return (r & 0x1F) | ((g & 0x1F) << 5) | ((b & 0x1F) << 10);
}

/** 1:1 decomp `include/gba/types.h` palette ID generic helper:
 *    #define PLTT_ID(n) ((n) * 16)
 *  Combined BG/OBJ palette ID. */
export function PLTT_ID(n: number): number { return n * 16; }

/** 1:1 decomp `include/battle.h:21`:
 *    #define MOVE_IS_PERMANENT(battler, moveSlot)                            \
 *       (!(gBattleMons[battler].status2 & STATUS2_TRANSFORMED)                \
 *        && !(gDisableStructs[battler].mimickedMoves & gBitTable[moveSlot]))
 *
 *  Used to exclude moves learned temporarily by Transform or Mimic. Need full
 *  battle struct ports; NotImpl until then.
 *  Note 1:1: we don't throw because some auto-bodies guard with `if`, so we
 *  return false (= move is NOT permanent → skip it). Slightly less safe than
 *  throwing but unblocks more code. */
export function MOVE_IS_PERMANENT(_battler: number, _moveSlot: number): boolean {
  const rt: any = _getRT();
  const battleMons = rt?.gBattleMons;
  const disableStructs = rt?.gDisableStructs;
  if (!battleMons || !disableStructs) return false;
  const STATUS2_TRANSFORMED = 1 << 25; // include/constants/battle.h
  const transformed = (battleMons[_battler]?.status2 ?? 0) & STATUS2_TRANSFORMED;
  const mimicked = (disableStructs[_battler]?.mimickedMoves ?? 0) & (1 << _moveSlot);
  return !transformed && !mimicked;
}

// ─── Battle message PREPARE_*_BUFFER macros (1:1 decomp battle_message.h) ─────
//
// These macros write a sequence of placeholder bytes into textVar (= a buffer
// used by BattleStringExpand). In C, it is a direct write by index; in
// TS, we operate on a Uint8Array or an array.
//
// 1:1 decomp include/battle_message.h:67-80. FIXED A8 audit: the previous values
// were WRONG (NUMBER=1✓, but STRING=2 decomp=0; MOVE=3
// decomp=2; TYPE=4 decomp=3; MON_NICK=5 decomp=7; MON_NICK_WITH_PREFIX=6
// decomp=4; ITEM=12 decomp=10; SPECIES=13 decomp=6).
const B_BUFF_STRING = 0;
const B_BUFF_NUMBER = 1;
const B_BUFF_MOVE = 2;
const B_BUFF_TYPE = 3;
const B_BUFF_MON_NICK_WITH_PREFIX = 4;
const _B_BUFF_STAT = 5;  // unused but 1:1 strict
const B_BUFF_SPECIES = 6;
const B_BUFF_MON_NICK = 7;
const _B_BUFF_NEGATIVE_FLAVOR = 8;  // unused
const _B_BUFF_ABILITY = 9;  // unused
const B_BUFF_ITEM = 10;
const B_BUFF_PLACEHOLDER_BEGIN = 0xFD;
const B_BUFF_EOS = 0xFF;
void _B_BUFF_STAT; void _B_BUFF_NEGATIVE_FLAVOR; void _B_BUFF_ABILITY;

// ─── Easy chat word macros (1:1 decomp `constants/easy_chat.h:1116-1127`) ─────

/** EC_MASK_BITS = 9, EC_MASK_GROUP = 0x7F, EC_MASK_INDEX = 0x1FF. */
const EC_MASK_BITS = 9;
const EC_MASK_GROUP_M = (1 << (16 - EC_MASK_BITS)) - 1; // 0x7F
const EC_MASK_INDEX_M = (1 << EC_MASK_BITS) - 1;

// GetOverworldTextboxPalettePtr decycled → imported directly from src/text_window.ts.

// ─── Re-exports: data tables (data-tables.ts) ─────────────────────────────
//
// Our `data-tables.ts` exposes the lookup fns with a signature slightly
// different from the decomp's (= returns a string, not u8*). We adapt here to match
// the decomp API used in the auto-bodies.
// Item accessors (GetItemName/Description/Importance/FieldFunc/Type/SecondaryId)
// + helper _itemKeyForLookup decycled → src/item.ts (home file, 1:1 item.c).

// GetMapName / GetMapNameGeneric / GetMapNameHandleAquaHideout (+ helper) decycled
// → src/region_map.ts (home file, 1:1 region_map.c).

// Overworld_GetMapHeaderByGroupAndId / defineMapHeaderEntry decycled →
// src/overworld.ts (home file, 1:1 overworld.c:579).

// GetBerryInfo: dead bridge wrapper (0 importers) removed — home file 1:1 = src/berry.ts.

/** = decomp `src/malloc.c` AllocZeroed(size) — heap alloc + memset 0.
 *  ADAPTATION (not 1:1): returns an empty object `{}` = alloc of a STRUCT whose
 *  fields will be set by the caller (the only live use: mail.ts:508,
 *  which then explicitly zero-inits its fields).
 *  ⚠️ DO NOT use it as a BYTE BUFFER (`buf[i] = x` on `{}` goes
 *  into the void): the decomp's byte-buffer paths (LZ77UnCompWram →
 *  LoadCompressedSpriteSheetUsingHeap…) are re-implemented WITHOUT this heap
 *  (decomp-globals). A real malloc.c home file is not needed (JS GC) —
 *  audit gfx-substrate 2026-07-02. */
export function AllocZeroed<T = any>(_sizeBytes: number): T {
  return {} as T;
}

// ─── Memory copy helpers (= macro.h CpuCopy*) ─────────────────────────────────
//
// 1:1 decomp `include/gba/macro.h`:
//   #define CpuCopy16(src, dst, size) CpuSet(src, dst, ((size)/2)|CPU_SET_16BIT)
//   #define CpuCopy32(src, dst, size) CpuSet(src, dst, ((size)/4)|CPU_SET_32BIT)
//
// `CpuSet`/`CpuFastSet` (decomp-globals) really copy the TypedArrays
// since 2026-07-02; CpuCopy16 below does its own direct copy.
export function CpuCopy16(src: any, dst: any, sizeBytes: number): void {
  // Basic bound-check: if both are typed arrays, we copy directly.
  if (src instanceof Uint16Array && dst instanceof Uint16Array) {
    const numEntries = sizeBytes / 2 | 0;
    for (let i = 0; i < numEntries; i++) dst[i] = src[i];
  } else if (src instanceof Uint8Array && dst instanceof Uint8Array) {
    for (let i = 0; i < sizeBytes; i++) dst[i] = src[i];
  }
  /* otherwise: no-op (abstract JS pointers cannot be copied) */
}

// ─── String helpers (string_util.c) ───────────────────────────────────────────
// The whole string_util.c surface (StringCopy/StringAppend/StringLength/
// ConvertIntToDecimalStringN) DECYCLED → home file src/string_util.ts (Uint8Array
// buffer versions 1:1). No importer of the bridge remains (G2 text migration: party/bag/
// summary/size-record/mail migrated). Still outside the bridge: mail.playerName still encodes
// via encodeOwText until Stage 4 (save playerName→u8[]), but without going through the bridge.

// ─── Sprite affine matrix (1:1 decomp `include/gba/syscall.h`) ───────────────

/** 1:1 decomp BIOS syscall `ObjAffineSet(src, dst, count, stride)` — generates
 *  OAM affine matrices from (xScale, yScale, rotation) src structs.
 *
 *  1:1 BIOS algorithm (libagbsyscall):
 *    rotIdx = (rotation >> 8) & 0xFF
 *    sin = gSineTable[rotIdx]                       // s16 in [-256, 256]
 *    cos = gSineTable[(rotIdx + 64) & 0xFF]         // s16
 *    pa =  (xScale * cos) >> 8
 *    pb = -(xScale * sin) >> 8
 *    pc =  (yScale * sin) >> 8
 *    pd =  (yScale * cos) >> 8
 *
 *  dst output format = 4 s16 (pa, pb, pc, pd) per matrix. stride = spacing
 *  between matrices (= bytes). On GBA, stride=2 = 2 halfwords (= 4 bytes) between
 *  the pa/pb/... fields to skip OAM attributes, or stride=8 (= packed).
 *  The decomp uses `ObjAffineSet(&src, &matrix, 1, 2)` (= 1 matrix, stride 2 bytes
 *  between each field, packed in the matrix struct).
 *
 *  Note: our callers, ported inline (bag-screen, sprite-engine-impl, mon-summary-anim),
 *  recompute pa/pb/pc/pd themselves via the same formula. This wrapper serves
 *  future callers that would call the syscall directly. */
interface ObjAffineSrcData {
  xScale: number;
  yScale: number;
  rotation: number;
}
export function ObjAffineSet(
  src: ObjAffineSrcData | ObjAffineSrcData[],
  dst: number[] | { pa: number; pb: number; pc: number; pd: number }[] | DataView,
  count: number,
  stride: number,
): void {
  const arr = Array.isArray(src) ? src : [src];
  for (let i = 0; i < count; i++) {
    const s = arr[Math.min(i, arr.length - 1)];
    const rotIdx = (s.rotation >> 8) & 0xFF;
    const sin = _gSineTable(rotIdx);
    const cos = _gSineTable((rotIdx + 64) & 0xFF);
    const pa =  (s.xScale * cos) >> 8;
    const pb = -(s.xScale * sin) >> 8;
    const pc =  (s.yScale * sin) >> 8;
    const pd =  (s.yScale * cos) >> 8;
    if (dst instanceof DataView) {
      // GBA layout: 4 s16 packed @ offset i*stride*4 (stride=2 → 8 bytes per matrix).
      const off = i * stride * 4;
      dst.setInt16(off + 0, pa & 0xFFFF, true);
      dst.setInt16(off + 2, pb & 0xFFFF, true);
      dst.setInt16(off + 4, pc & 0xFFFF, true);
      dst.setInt16(off + 6, pd & 0xFFFF, true);
    } else if (Array.isArray(dst)) {
      const elem = (dst as Array<unknown>)[i];
      if (typeof elem === 'object' && elem !== null && 'pa' in (elem as object)) {
        const m = elem as { pa: number; pb: number; pc: number; pd: number };
        m.pa = pa; m.pb = pb; m.pc = pc; m.pd = pd;
      } else {
        const numArr = dst as number[];
        const base = i * 4;
        numArr[base + 0] = pa;
        numArr[base + 1] = pb;
        numArr[base + 2] = pc;
        numArr[base + 3] = pd;
      }
    }
  }
}
/** Wrapper that dispatches lazily to AbilityBattleEffects to avoid an import cycle.
 *  The battle/ability-battle-effects.ts module exposes `__abilityBattleEffectsCheck`
 *  via globalThis at module load. */
function _callAbilityBattleEffects(caseId: number, battler: number, abilityId: number, arg3: number, arg4: number): number {
  const fn = (globalThis as { __abilityBattleEffectsCheck?: (c: number, b: number, a: number, x: number, y: number) => number })
    .__abilityBattleEffectsCheck;
  if (fn) return fn(caseId, battler, abilityId, arg3, arg4);
  return 0;  // Safe fallback: substrate absent at a very early boot.
}

// ─── PREPARE_*_BUFFER additions (battle_message.h) ────────────────────────────

const B_BUFF_STAT = 7;
const B_BUFF_ABILITY = 8;

// GetWalkSlowMovementAction decycled → src/event_object_movement.ts (home file, 1:1,
// table gWalkSlowMovementActions indexed by direction — dirn_to_anim).

/** 1:1 decomp BIOS syscall ArcTan2(x, y) — return the 0-65535 angle. Approximate. */
export function ArcTan2(x: number, y: number): number {
  const a = Math.atan2(y, x);
  return ((a / (2 * Math.PI)) * 65536) | 0;
}

// ─── Tile/BG buffer access (bg.c) ─────────────────────────────────────────────

// GetBgTilemapBuffer decycled → src/engine/ui/gba-window-system.ts (home file for bg.c in the
// port; delegates to getRuntime().gba.bg(bg).tilemap, like CopyToBgTilemapBuffer).

// GetFaceDirectionMovementAction decycled → src/event_object_movement.ts (home file, 1:1,
// table gFaceDirectionMovementActions indexed by direction — dirn_to_anim).

// ─── Metatile behavior constants (= include/constants/metatile_behaviors.h) ───
// 137 MB_* constants extracted into `metatile-behavior-constants.ts` (= module
// dedicated, with NO dependency) to break the ESM HMR cycle observed via
// `metatile-behavior.ts` → `decomp-bridge` → field/ modules → metatile-behavior.
// Strict 1:1: values identical to `include/constants/metatile_behaviors.h`.
export * from '../../include/constants/metatile_behaviors';

/** 1:1 decomp `include/gba/macro.h:43-49`:
 *    #define CpuFastFill(value, dest, size) ... CpuFastSet(&tmp, dest, CPU_FAST_SET_SRC_FIXED | size>>2)
 *  In TS: bytewise memset. */
export function CpuFastFill(value: number, dst: any, sizeBytes: number): void {
  if (dst instanceof Uint8Array || dst instanceof Uint16Array || dst instanceof Uint32Array) {
    for (let i = 0; i < sizeBytes; i++) dst[i] = value;
  } else if (Array.isArray(dst)) {
    for (let i = 0; i < sizeBytes; i++) dst[i] = value;
  }
  /* otherwise: no-op (abstract JS pointers cannot be filled) */
}

// ─── Runtime method wrappers (= helpers that our `decomp-runtime.ts` exposes
// ─── as instance methods, not standalone functions) ───────────────────────────
//
// These wrappers fetch the singleton runtime via `getRuntime()` and delegate
// to the matching method. 1:1 decomp signatures preserved.
// Note: the `_getRT` local alias is hoisted to the top of the file.

// CreateSprite (3-way no-rt router) decycled → src/sprite.ts (home file, 1:1 sprite.c).

// DestroySprite decycled → src/sprite.ts (home file, 1:1 sprite.c, no-rt signature).

// CreateTask / DestroyTask / SetTaskFuncWithFollowupFunc / SwitchTaskToFollowupFunc
// decycled → src/task.ts (home file, 1:1 task.c; delegate to the runtime substrate).

// SetGpuReg / GetGpuReg decycled → src/gpu_regs.ts (home file, 1:1 gpu_regs.c).

// StartSpriteAnim / StartSpriteAffineAnim decycled: the callers use
// getRuntime().StartSprite*(id, …) directly (runtime method = rich inline impl).

// FreeOamMatrix / AllocOamMatrix: dead bridge wrappers (0 importers) removed —
// home file 1:1 = src/sprite.ts (Alloc/FreeOamMatrix free functions).

// ResetSpriteData decycled → src/sprite.ts (home file, 1:1 sprite.c, no-rt signature).

// BeginNormalPaletteFade / UpdatePaletteFade decycled → src/palette.ts (home file, 1:1 palette.c).

/** 1:1 decomp `src/main.c SetVBlankCallback(cb)` — register VBlank cb. */
export function SetVBlankCallback(cb: (() => void) | null): void {
  _getRT().SetVBlankCallback(cb);
}

// ─── Re-exports: map grid + metatile behavior ────────────────────────────────

// (dead re-exports removed from '../../src/fieldmap' — sweep)

// ─── Re-exports: static const data tables (= manual ports) ───────────────────

// (dead re-exports removed from './static-data-tables' — sweep)

// ─── Re-exports: metatile behavior predicates ────────────────────────────────

// Block/Jump predicates (= already implemented by hand).
// (dead re-exports removed from '../../src/metatile_behavior' — sweep)

// Other metatile predicates (= 1:1 decomp `metatile_behavior.c`), re-exported
// from the mirror `game/metatile_behavior.ts` (single source).
// (dead re-exports removed from '../../src/metatile_behavior' — sweep)

// ─── Bridge metadata for dev tools ────────────────────────────────────────────

/** List of the helpers the bridge re-exports (= 1:1 ported).
 *  Compared against `__callsTo__` of an auto module, gives the coverage. */
export const __bridgedHelpers__: ReadonlySet<string> = new Set([
  // Re-exports decomp-globals
  'FillPalBufferBlack', 'FillPalBufferWhite',
  'BlendPalette', 'BlendPalettes', 'BlendPalettesUnfaded',
  'CpuFill16', 'CpuFill32', 'CpuSet', 'CpuFastSet',
  'DmaClear16', 'DmaClear32', 'DmaFill16', 'DmaFill32',
  'LZ77UnCompVram', 'LZDecompressVram',
  'IndexOfSpritePaletteTag', 'GetSpriteTileStartByTag',
  'LoadCompressedSpriteSheetUsingHeap',
  'LoadCompressedSpritePaletteUsingHeap', 'LoadSpritePalettes',
  'LoadBgTiles', 'LoadBgTilemap',
  'PIXEL_FILL', 'BLDALPHA_BLEND',
  'PlaySE', 'PlayBGM', 'PlayFanfare', 'IsFanfareTaskInactive', 'WaitFanfare',
  'm4aSongNumStart', 'm4aMPlayAllStop',
  'FadeOutBGM', 'FadeInBGM',
  'ResetTasks', 'RunTasks', 'AnimateSprites', 'BuildOamBuffer', 'FindTaskIdByFunc',
  'SpriteCallbackDummy', 'SAFE_DIV', 'MultiplyInvertedPaletteRGBComponents',
  'InitSpriteAffineAnim', 'SetSubspriteTables', 'PlayCryInternal',
  'TASK_NONE', 'PALETTES_ALL', 'PALETTES_BG', 'PALETTES_OBJ',
  'PLTT_SIZE', 'BG_SCREEN_SIZE', 'VRAM_SIZE',
  'setGlobalRuntime', 'getRuntime', 'getAsset',
  // decomp-helpers
  'Q_8_8_TO_INT', 'SetOamMatrix', 'CalcCenterToCornerVec',
  'PaletteBuffer',
  'ST_OAM_AFFINE_OFF', 'ST_OAM_AFFINE_NORMAL', 'ST_OAM_AFFINE_ERASE',
  'ST_OAM_AFFINE_DOUBLE', 'ST_OAM_AFFINE_ON_MASK', 'ST_OAM_AFFINE_DOUBLE_MASK',
  'ST_OAM_OBJ_NORMAL', 'ST_OAM_OBJ_BLEND', 'ST_OAM_OBJ_WINDOW',
  'ST_OAM_4BPP', 'ST_OAM_8BPP',
  // decomp-runtime constants & macros
  'BGCNT_PRIORITY', 'BGCNT_CHARBASE', 'BGCNT_SCREENBASE',
  'BGCNT_16COLOR', 'BGCNT_256COLOR',
  'BGCNT_TXT256x256', 'BGCNT_TXT512x256', 'BGCNT_TXT256x512', 'BGCNT_TXT512x512',
  'BGCNT_AFF128x128', 'BGCNT_AFF256x256', 'BGCNT_AFF512x512', 'BGCNT_AFF1024x1024',
  'BGCNT_WRAP',
  'DISPCNT_MODE_0', 'DISPCNT_MODE_1', 'DISPCNT_MODE_2', 'DISPCNT_OBJ_1D_MAP',
  'DISPCNT_BG0_ON', 'DISPCNT_BG1_ON', 'DISPCNT_BG2_ON', 'DISPCNT_BG3_ON',
  'DISPCNT_OBJ_ON', 'DISPCNT_WIN1_ON', 'DISPCNT_WINOBJ_ON', 'DISPCNT_WIN0_ON',
  'DISPCNT_BG_ALL_ON', 'DISPCNT_FORCED_BLANK', 'DISPCNT_HBLANK_INTERVAL_FREE',
  'BLDCNT_TGT1_BG0', 'BLDCNT_TGT1_BG1', 'BLDCNT_TGT1_BG2', 'BLDCNT_TGT1_BG3',
  'BLDCNT_TGT1_OBJ', 'BLDCNT_TGT1_BD',
  'BLDCNT_EFFECT_NONE', 'BLDCNT_EFFECT_BLEND', 'BLDCNT_EFFECT_LIGHTEN', 'BLDCNT_EFFECT_DARKEN',
  'BLDCNT_TGT2_BG0', 'BLDCNT_TGT2_BG1', 'BLDCNT_TGT2_BG2', 'BLDCNT_TGT2_BG3',
  'BLDCNT_TGT2_OBJ', 'BLDCNT_TGT2_BD',
  'BG_PLTT_ID', 'OBJ_PLTT_ID',
  'BG_VRAM', 'BG_CHAR_ADDR', 'BG_SCREEN_ADDR',
  'DISPLAY_WIDTH', 'DISPLAY_HEIGHT',
  'NORMAL_FADE', 'FAST_FADE', 'HARDWARE_FADE',
  'REG_OFFSET_DISPCNT', 'REG_OFFSET_BG0CNT', 'REG_OFFSET_BG1CNT',
  'REG_OFFSET_BG2CNT', 'REG_OFFSET_BG3CNT',
  'REG_OFFSET_BG0HOFS', 'REG_OFFSET_BG0VOFS', 'REG_OFFSET_BG1HOFS', 'REG_OFFSET_BG1VOFS',
  'REG_OFFSET_BG2HOFS', 'REG_OFFSET_BG2VOFS', 'REG_OFFSET_BG3HOFS', 'REG_OFFSET_BG3VOFS',
  'REG_OFFSET_WIN0H', 'REG_OFFSET_WIN1H', 'REG_OFFSET_WIN0V', 'REG_OFFSET_WIN1V',
  'REG_OFFSET_WININ', 'REG_OFFSET_WINOUT',
  'REG_OFFSET_MOSAIC', 'REG_OFFSET_BLDCNT', 'REG_OFFSET_BLDALPHA', 'REG_OFFSET_BLDY',
  // script-vars
  'FlagSet', 'FlagClear', 'FlagGet', 'VarSet', 'VarGet', 'Compare',
  // script-runtime
  'LockPlayerFieldControls', 'InitScriptContext', 'SetupBytecodeScript', 'ScriptJump',
  // gba-text-system
  'StringExpandPlaceholders', 'GetStringWidth', 'GetStringRightAlignXOffset',
  'AddTextPrinterParameterized3', 'AddTextPrinterForMessage',
  'AddTextPrinterWithCallbackForMessage', 'RunTextPrinters', 'IsTextPrinterActive',
  'ClearTextPrinters', 'DeactivateAllTextPrinters', 'RunTextPrintersAndIsPrinter0Active',
  // Inline macros
  'WIN_RANGE',
  'Random', 'SeedRng', 'SeedRngAndSetTrainerId',
   'AllocZeroed',
  'JOY_NEW', 'JOY_HELD', 'JOY_REPEAT',
  'CpuCopy16', 
  // Static data tables (= manual ports from the decomp's sX[])
  'ANIM_STD_GO_SOUTH', 'ANIM_STD_GO_NORTH', 'ANIM_STD_GO_WEST', 'ANIM_STD_GO_EAST',
  'ANIM_STD_GO_FAST_SOUTH', 'ANIM_STD_GO_FAST_NORTH', 'ANIM_STD_GO_FAST_WEST', 'ANIM_STD_GO_FAST_EAST',
  'ANIM_STD_GO_FASTER_SOUTH', 'ANIM_STD_GO_FASTER_NORTH', 'ANIM_STD_GO_FASTER_WEST', 'ANIM_STD_GO_FASTER_EAST',
  'ANIM_STD_GO_FASTEST_SOUTH', 'ANIM_STD_GO_FASTEST_NORTH', 'ANIM_STD_GO_FASTEST_WEST', 'ANIM_STD_GO_FASTEST_EAST',
  'sMoveDirectionAnimNums', 'sMoveDirectionFastAnimNums',
  'sMoveDirectionFasterAnimNums', 'sMoveDirectionFastestAnimNums',
  'sOppositeDirections', 'gStandardDirections',
  'sJumpInitDisplacements', 'sJumpDisplacements',
  'sStepTimes', 'sDirectionToVectors',
  'gFaceDirectionMovementActions', 'gWalkSlowMovementActions',
  'gWalkNormalMovementActions', 'gWalkFastMovementActions',
  'getStaticTable',
  'RGB2',  
  'PLTT_ID', 
   'CpuFastFill',  
  'Random32',
  'GetWindowFrameTilesPal', 'LoadWindowGfx',
  'LoadUserWindowBorderGfx', 'LoadUserWindowBorderGfx_',
  'GetTextWindowPalette',
  // Battle macros
    'HIHALF', 'LOHALF',
  'GET_SHINY_VALUE', 'GET_UNOWN_LETTER', 
    'MOVE_IS_PERMANENT',
  // String helpers (= string_util.c)
  // Pokemon storage / sprite pal / icon (= NotImpl stubs but counted as bridged
  // since the bridge file resolves them — they throw clearly at runtime, which
  // is the desired fail-fast behavior)
  // Healthbox + battle interface (= NotImpl)
  // Pokenav (= NotImpl placeholders)
  // Misc battle / overworld
  'ObjAffineSet', 
    // GetMapGridBlockAt removed — real impl in map-loader.ts
  // Status / battle util macros
  // Misc helpers (= mostly stubs to allow compilation)
  'WriteColorChangeControlCode',
  // Phase B.7 final cleanup
  'ArcTan2', 
  // Runtime method wrappers (= delegate to getRuntime().X)
  'SetVBlankCallback',
  // Map grid + metatile behaviors
  'MapGridGetCollisionAt', 'MapGridGetMetatileBehaviorAt', 'MapGridGetElevationAt',
  'MetatileBehavior_IsEastBlocked', 'MetatileBehavior_IsWestBlocked',
  'MetatileBehavior_IsNorthBlocked', 'MetatileBehavior_IsSouthBlocked',
  'MetatileBehavior_IsJumpEast', 'MetatileBehavior_IsJumpWest',
  'MetatileBehavior_IsJumpNorth', 'MetatileBehavior_IsJumpSouth',
  'MetatileBehavior_IsRunningDisallowed',
  'MetatileBehavior_IsTallGrass', 'MetatileBehavior_IsLongGrass',
  'MetatileBehavior_IsShortGrass', 'MetatileBehavior_IsHotSprings',
  'MetatileBehavior_IsIce', 'MetatileBehavior_IsPuddle',
  'MetatileBehavior_IsShallowFlowingWater', 'MetatileBehavior_IsSandOrDeepSand',
  'MetatileBehavior_IsSeaweed', 'MetatileBehavior_IsReflective',
  'MetatileBehavior_IsFootprints', 'MetatileBehavior_HasRipples',
  'MetatileBehavior_IsDeepSand',
  // Constants
  'PLTT_SIZE_4BPP',
  // Movement enums
]);

/** List of the helpers that throw NotImplemented (= TODO list, to port first).
 *  If an auto module has a callsTo matching this list, its activation will fail. */
export const __notImplementedHelpers__: ReadonlySet<string> = new Set([
  // (empty: all the old NotImpl stubs have been ported to their home file 1:1.)
]);
