/**
 * src/game/sprite.ts — 1:1 STRICT port of decomp/src/sprite.c (1760l).
 *
 * ┌─ STATUS (engine workstream E2 — supersedes the note "stays in system" 2026-06-09) ──┐
 * │ USER DECISION 2026-06-21: sprite.c joins its HOME MIRROR `src/game/sprite.ts`      │
 * │ (= 1:1 decomp path `src/sprite.c`). The port stays SPLIT for the duration of the   │
 * │ consolidation (phases E2.x); we gather everything HERE progressively:              │
 * │   • THIS file (game/sprite.ts): MANUAL 1:1 port — palette tag system, tile         │
 * │     alloc bitmap, OAM matrix alloc/ops, AllocSpriteTiles, LoadSpriteSheet(s),     │
 * │     CalcCenterToCornerVec, ResetOamRange, LoadOam.  + [E2.2b] ANIMATION SECTION   │
 * │     (BeginAnim, ContinueAnim, AnimCmd_frame|end|jump|loop, AnimateSprite,         │
 * │     Request+ProcessSpriteCopyRequests) folded in from sprite-animation.ts (cf. below).│
 * │   • decomp-runtime.ts (HARNESS, target E2.3): struct Sprite (= DecompSprite,      │
 * │     FLAT MODEL), gSprites (= BARE 64-ENTRY ARRAY, ex-Map), CreateSpriteAtOam(=Create-  │
 * │     SpriteAt)/ResetSprite/ResetAllSprites/UpdateOamCoords/SortSprites/            │
 * │     BuildSpritePriorities/AddSpritesToOamBuffer(=syncSpritesToOam) — to extract.  │
 * │   • decomp-data/auto-engine/src/sprite-engine.ts : AUTO EXTRACTION (bodyC = C     │
 * │     literal + callsTo) of the 102 sprite.c fns — regen scripts/extract-engine-    │
 * │     helpers.mjs (DATA mirror of the C).                                           │
 * │   • sprite-engine-impl.ts : BeginAffineAnim/ContinueAffineAnim.                   │
 * │   • decomp-bridge.ts : CreateSprite/CreateSpriteAtEnd/DestroySprite/              │
 * │     StartSpriteAffineAnim/AllocOamMatrix/FreeOamMatrix.                           │
 * │   • decomp-globals.ts : AnimateSprites/BuildOamBuffer/SpriteCallbackDummy/        │
 * │     SetSubspriteTables/syncSubspriteOam(=AddSubspritesToOamBuffer)/               │
 * │     clearAllSubspriteTables/InitSpriteAffineAnim.                         │
 * │                                                                          │
 * │ FLAT MODEL (architecture decision, NOT negotiable): the sprite does NOT have a   │
 * │ `.oam` sub-object (vs decomp `sprite->oam.x/tileNum/...`). The OAM fields        │
 * │ are FLAT on the sprite + `oamIndex` → `gba.oam[oamIndex]` (= the web equiv.      │
 * │ of struct Sprite + oamBuffer → hardware OAM). This is the standard across        │
 * │ the WHOLE port, INCLUDING the certified mirror (pokeball.ts/battle_anim_mons.    │
 * │ ts: `rt.gSprites[id]` + `rt.gba.oam[s.oamIndex]`). Introducing `.oam` would      │
 * │ break ~300 accesses + the already validated mirror → EXCLUDED.                   │
 * │                                                                          │
 * │ DEBTS (to clear WHEN the battle migrations happen, NOT now — we do not port     │
 * │ dead code):                                                                      │
 * │   • Battle keeps LOCAL DUPLICATES of sprite.c/util.c fns:                        │
 * │     _StartSpriteAnimIfDifferent, _CreateInvisibleSpriteWithCallback              │
 * │     (battle-sprite-callbacks.ts) → import the canonical version during the       │
 * │     migration of battle_interface/controllers.                                   │
 * │   • The auto-engine bodyC refer to gOamLimit/gAffineAnimsDisabled/                │
 * │     gSpriteCoordOffsetX/Y/gDummyOamData/gDummySpriteTemplate: check the          │
 * │     execution path (auto vs manual) if a battle case requires them.              │
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * Sections ported (palette+tile+OAM matrix tag system):
 *   - FreeAllSpritePalettes  (sprite.c:1581-1587)
 *   - LoadSpritePalette      (sprite.c:1589-1608)
 *   - LoadSpritePalettes     (sprite.c:1610-1616)
 *   - DoLoadSpritePalette    (sprite.c:1618-1621)
 *   - AllocSpritePalette     (sprite.c:1623-1635)
 *   - IndexOfSpritePaletteTag(sprite.c:1637-1645)
 *   - GetSpritePaletteTagByPaletteNum (sprite.c:1647-1650)
 *   - FreeSpritePaletteByTag (sprite.c:1652-1657)
 *   - AllocOamMatrix         (sprite.c:1427-1446)
 *   - FreeOamMatrix          (sprite.c:1448-1461)
 *
 * Substrate: the source of truth for `sSpritePaletteTags[16]` is
 * `rt.paletteTagToSlot: Map<string, number>` (= semantically equivalent to the
 * decomp, just indexed by string tag instead of u16 array slot — our runtime
 * uses string tags such as 'PALTAG_LOGO' as well as numeric 0x1006).
 *
 * ROOT BUG RESOLVED: before this module, several callers did
 *   `rt.nextObjPalSlot++` directly (= monotonic counter), bypassing the
 *   first-free scan. The decomp uses `IndexOfSpritePaletteTag(TAG_NONE)` which
 *   finds the FIRST FREE slot in `[gReservedSpritePaletteCount, 16)`.
 *   Counter saturation → player+NPC palette overwritten after several
 *   PC/bag cycles. Fix: all callers migrated to AllocSpritePalette /
 *   LoadSpritePalette, which are 1:1 decomp.
 *
 * ESM cycle: sprite.ts uses a setter injection (_setSpriteRuntimeGetter)
 *   instead of importing getRuntime from decomp-globals.ts. decomp-globals.ts
 *   calls the setter at boot via setGlobalRuntime. Avoids a TDZ cycle.
 */
import type { DecompRuntime, DecompSprite } from '../harness/runtime/decomp-runtime';
import { OBJ_PLTT_ID } from './palette';
import { resolveDecompConstant } from '../harness/runtime/decomp-constants';
import { makeStateProxy } from '../harness/runtime/state-proxy';

// ─── 1:1 decomp constants include/sprite.h + include/gba/defines.h ─────────

export const TAG_NONE = 0xFFFF;
export const MAX_SPRITES = 64;
export const OAM_MATRIX_COUNT = 32;
export const TOTAL_OBJ_TILE_COUNT = 1024;
export const TILE_SIZE_4BPP = 32;
export const PLTT_SIZE_4BPP = 32;
export const OBJ_VRAM_SIZE = 0x8000;  // 32 KB OBJ VRAM

// ─── Setter injection to break the ESM cycle with decomp-globals.ts ──────

let _runtimeGetter: (() => DecompRuntime) | null = null;
let _assetGetter: ((symbol: string) => Uint8Array | Uint16Array | null) | null = null;

/** Wires the runtime accessor. Called once at boot by decomp-globals.ts
 *  `setGlobalRuntime()`. */
export function _setSpriteRuntimeGetter(
  getRt: () => DecompRuntime,
  getAsset: (symbol: string) => Uint8Array | Uint16Array | null,
): void {
  _runtimeGetter = getRt;
  _assetGetter = getAsset;
}

function _rt(): DecompRuntime {
  if (!_runtimeGetter) throw new Error('sprite.ts: runtime not wired (call _setSpriteRuntimeGetter)');
  return _runtimeGetter();
}

function _asset(symbol: string): Uint8Array | Uint16Array | null {
  if (!_assetGetter) return null;
  return _assetGetter(symbol);
}

// ═══════════════════════════════════════════════════════════════════════════════
// PRIMARY STORAGE 1:1 decomp src/sprite.c:271-292 EWRAM static arrays
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/sprite.c:274:
 *    static u16 sSpritePaletteTags[16];
 *  Tags of the allocated OBJ palettes. TAG_NONE (= 0xFFFF) = free slot.
 *  Index = OBJ palette bank (0-15). */
export const sSpritePaletteTags = new Uint16Array(16);
sSpritePaletteTags.fill(TAG_NONE);  // init all TAG_NONE

/** 1:1 decomp src/sprite.c:271:
 *    static u16 sSpriteTileRangeTags[MAX_SPRITES];
 *  Tags of the allocated OBJ tile ranges. MAX_SPRITES=64 slots. TAG_NONE = free. */
export const sSpriteTileRangeTags = new Uint16Array(MAX_SPRITES);
sSpriteTileRangeTags.fill(TAG_NONE);

/** 1:1 decomp src/sprite.c:272:
 *    static u16 sSpriteTileRanges[MAX_SPRITES * 2];
 *  Pairs (start, count) parallel to sSpriteTileRangeTags. Index i:
 *    sSpriteTileRanges[i*2]   = start tile (0-1023)
 *    sSpriteTileRanges[i*2+1] = count tiles
 */
export const sSpriteTileRanges = new Uint16Array(MAX_SPRITES * 2);

/** 1:1 decomp src/sprite.c:288:
 *    EWRAM_DATA static u8 sSpriteTileAllocBitmap[128] = {0};
 *  Allocation bitmap of the 1024 OBJ VRAM tiles. 1 bit per tile:
 *    bit set = tile allocated, bit clear = tile free.
 *  Macros sprite.c:17-27:
 *    ALLOC_SPRITE_TILE(n) = sSpriteTileAllocBitmap[n/8] |= (1 << (n%8))
 *    FREE_SPRITE_TILE(n)  = sSpriteTileAllocBitmap[n/8] &= ~(1 << (n%8))
 *    SPRITE_TILE_IS_ALLOCATED(n) = (sSpriteTileAllocBitmap[n/8] >> (n%8)) & 1
 */
export const sSpriteTileAllocBitmap = new Uint8Array(128);

/** Bitmap macros 1:1 decomp sprite.c:17-27. */
function _allocSpriteTile(n: number): void {
  sSpriteTileAllocBitmap[n >> 3] |= (1 << (n & 7));
}
function _freeSpriteTile(n: number): void {
  sSpriteTileAllocBitmap[n >> 3] &= ~(1 << (n & 7)) & 0xFF;
}
function _spriteTileIsAllocated(n: number): boolean {
  return ((sSpriteTileAllocBitmap[n >> 3] >> (n & 7)) & 1) === 1;
}

/** Helper exposed for the sites that do raw `objVram.set(data, byteOffset)`
 *  hardcoded (= party/summary/battle screens). Mark the tiles in the bitmap
 *  so that AllocSpriteTiles (= field-effect bitmap allocator) does not consider
 *  them free → avoids 1:1 decomp visual collisions. */
export function MarkObjTilesAllocated(byteOffset: number, byteSize: number): void {
  const tileStart = byteOffset >> 5;
  const tileCount = byteSize >> 5;
  for (let n = tileStart; n < tileStart + tileCount; n++) _allocSpriteTile(n);
}

/** 1:1 STRICT decomp sprite.c:622-628 `DestroySprite` branch `if (!usingSheet)` :
 *    for (i = sprite->oam.tileNum; i < tileEnd; i++) FREE_SPRITE_TILE(i);
 *  Frees N consecutive tiles in the bitmap so that AllocSpriteTiles can
 *  reuse them at the next spawn. Used by object-events.ts at NPC despawn
 *  (= 1:1 decomp `DestroySprite` for sprites with images / TAG_NONE). */
export function MarkObjTilesFree(byteOffset: number, byteSize: number): void {
  const tileStart = byteOffset >> 5;
  const tileCount = byteSize >> 5;
  for (let n = tileStart; n < tileStart + tileCount; n++) _freeSpriteTile(n);
}

/** 1:1 STRICT decomp: helper exposed for the sites that write a palette
 *  OBJ raw via `rt.gPlttBufferFaded.set(OBJ_PLTT_ID(slot)+i, color)` without
 *  going through LoadSpritePalette (= our legacy NPC system `object-events.ts`,
 *  reflection palette). Mark `sSpritePaletteTags[slot] = tag` so that the
 *  tag system does NOT re-allocate this slot.
 *
 *  Without this: a later LoadSpritePalette caller finds `sSpritePaletteTags
 *  [slot] === TAG_NONE` → assigns it to another tag + overwrites the palette →
 *  user bug "mom displayed with grass palette" (= MOM paletteBank=1 +
 *  grass loaded → IndexOfSpritePaletteTag(TAG_NONE) returns slot 1 → overwrites).
 *
 *  Tag = string|number unique per caller. */
export function MarkObjPaletteAllocated(slot: number, tag: string | number): void {
  if (slot < 0 || slot >= 16) return;
  // 1:1 STRICT decomp sprite.c:1604 `sSpritePaletteTags[index] = palette->tag`.
  // SINGLE source: sSpritePaletteTags array primary. No secondary Map.
  sSpritePaletteTags[slot] = _tagToU16(tag);
}

// ─── Internal string ↔ u16 tag mapping ────────────────────────────────────
// The decomp uses u16 tags (= TAG_BAG_GFX = 100, TAG_ITEM_ICON = 5110
// = 0x13F6, TAG_NPC_PALETTE = 0x1100+ etc.). To avoid COLLISION with the
// real decomp tags, synthetic u16 start at 0xC000 (= unused range).
//
// Without this: `sSpritePaletteTags[slot] === tagU16` wrongly matched between
// synthetic 0x1001 and decomp 0x1001 → tag lookup returned the slot of another
// sprite → visual palette/tile collisions (= bag corruption, black sprite,
// emote points on an NPC tile etc., user-bugs 2026-05-23).

let _nextSyntheticU16 = 0xC000;  // start at 0xC000 (= safe vs all decomp tags < ~0x6000)
const _stringToU16Tag = new Map<string, number>();
const _u16TagToString = new Map<number, string>();

/** Converts a string|number tag to a stable u16 (= same string → same u16
 *  always). Numbers pass through as is (= mask 0xFFFF). Strings receive a
 *  unique persistent u16. */
function _tagToU16(tag: string | number): number {
  if (typeof tag === 'number') return tag & 0xFFFF;
  const cached = _stringToU16Tag.get(tag);
  if (cached !== undefined) return cached;
  let u16 = _nextSyntheticU16++;
  if (u16 === TAG_NONE) u16 = _nextSyntheticU16++;  // skip 0xFFFF
  _stringToU16Tag.set(tag, u16);
  _u16TagToString.set(u16, tag);
  return u16;
}

/** Reverse lookup u16 → string (for Map sync). */
function _u16ToTagString(u16: number): string {
  return _u16TagToString.get(u16) ?? String(u16);
}

// ─── gReservedSpritePaletteCount accessor ──────────────────────────────────
// Exposed via globalThis (defineProperty getter/setter in decomp-globals.ts).
// 1:1 decomp: `COMMON_DATA u8 gReservedSpritePaletteCount = 0;` (sprite.c:278)

function _getReserved(): number {
  return ((globalThis as Record<string, unknown>).gReservedSpritePaletteCount as number) ?? 0;
}

function _setReserved(v: number): void {
  (globalThis as Record<string, unknown>).gReservedSpritePaletteCount = v;
}

/** 1:1 decomp `EWRAM_DATA u16 gReservedSpriteTileCount = 0;` (sprite.c:287)
 *  Number of OBJ VRAM TILES reserved at the start (= [0, N×32 bytes)). AllocSpriteTiles
 *  scans first-free AFTER this zone. Used by InitObjectEventPalettes + the
 *  field setup to reserve the player + NPC tiles (= persistent) against the
 *  UI menus that call ResetSpriteData (which resets this value to 0). */
export function getReservedSpriteTileCount(): number {
  return ((globalThis as Record<string, unknown>).gReservedSpriteTileCount as number) ?? 0;
}
export function setReservedSpriteTileCount(v: number): void {
  (globalThis as Record<string, unknown>).gReservedSpriteTileCount = v;
}

/** 1:1 decomp `COMMON_DATA u8 gReservedSpritePaletteCount = 0;` (sprite.c:278)
 *  Setter exposed for the OW boot + InitObjectEventPalettes. */
export function getReservedSpritePaletteCount(): number {
  return _getReserved();
}
export function setReservedSpritePaletteCount(v: number): void {
  _setReserved(v);
}

// ═══════════════════════════════════════════════════════════════════════════════
// PALETTE TAG SYSTEM (sprite.c:1581-1657)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/sprite.c:1581-1587:
 *  ```c
 *  void FreeAllSpritePalettes(void) {
 *      u8 i;
 *      gReservedSpritePaletteCount = 0;
 *      for (i = 0; i < 16; i++)
 *          sSpritePaletteTags[i] = TAG_NONE;
 *  }
 *  ```
 */
export function FreeAllSpritePalettes(): void {
  // 1:1 STRICT decomp sprite.c:1581-1587:
  //   gReservedSpritePaletteCount = 0;
  //   for (i = 0; i < 16; i++) sSpritePaletteTags[i] = TAG_NONE;
  _setReserved(0);
  sSpritePaletteTags.fill(TAG_NONE);
}

/** 1:1 decomp src/sprite.c:1637-1645:
 *  ```c
 *  u8 IndexOfSpritePaletteTag(u16 tag) {
 *      u8 i;
 *      for (i = gReservedSpritePaletteCount; i < 16; i++)
 *          if (sSpritePaletteTags[i] == tag)
 *              return i;
 *      return 0xFF;
 *  }
 *  ```
 *
 *  ⚠️ The decomp iterates FROM gReservedSpritePaletteCount → an ALLOCATED slot
 *     in the reserved zone (< gReservedSpritePaletteCount) is INVISIBLE.
 *     This is intentional: the reserved zone is managed by other systems
 *     (battle sprite palettes) that do not go through this tag lookup.
 */
export function IndexOfSpritePaletteTag(tag: string | number): number {
  // 1:1 STRICT decomp: scan sSpritePaletteTags[] from gReservedSpritePaletteCount.
  const tagU16 = _tagToU16(tag);
  const reserved = _getReserved();
  for (let i = reserved; i < 16; i++) {
    if (sSpritePaletteTags[i] === tagU16) return i;
  }
  return 0xFF;
}

/** Internal helper: scan for the FIRST FREE OBJ palette slot in
 *  `[gReservedSpritePaletteCount, 16)`. 1:1 decomp:
 *    `IndexOfSpritePaletteTag(TAG_NONE)` since empty slots = TAG_NONE.
 *  Returns 0xFF if all slots [reserved, 16) are occupied. */
function _findFirstFreeSlot(): number {
  const reserved = _getReserved();
  for (let slot = reserved; slot < 16; slot++) {
    if (sSpritePaletteTags[slot] === TAG_NONE) return slot;
  }
  return 0xFF;
}

/** 1:1 decomp src/sprite.c:1623-1635:
 *  ```c
 *  u8 AllocSpritePalette(u16 tag) {
 *      u8 index = IndexOfSpritePaletteTag(TAG_NONE);
 *      if (index == 0xFF) return 0xFF;
 *      sSpritePaletteTags[index] = tag;
 *      return index;
 *  }
 *  ```
 *
 *  ⚠️ The decomp does NOT CHECK whether the tag is already allocated — it allocates A NEW
 *     slot and associates this tag. If the tag is already present elsewhere, we get TWO slots
 *     with the same tag (= authentic decomp behaviour, but the caller
 *     usually avoids this via an IndexOfSpritePaletteTag check upstream).
 *     Our LoadSpritePalette does the check (= 1:1 decomp line 1591).
 */
export function AllocSpritePalette(tag: string | number): number {
  const slot = _findFirstFreeSlot();
  if (slot === 0xFF) return 0xFF;
  // 1:1 STRICT decomp sprite.c:1632 `sSpritePaletteTags[index] = tag`.
  // SINGLE source: sSpritePaletteTags array primary.
  sSpritePaletteTags[slot] = _tagToU16(tag);
  return slot;
}

/** 1:1 decomp src/sprite.c:1647-1650:
 *  ```c
 *  u16 GetSpritePaletteTagByPaletteNum(u8 paletteNum) {
 *      return sSpritePaletteTags[paletteNum];
 *  }
 *  ```
 *  Returns the tag at this slot, or TAG_NONE if empty. Our runtime uses
 *  string tags → if the original tag was numeric we return the u16,
 *  otherwise we hash the string to a u16 (= compat for tools expecting u16). */
export function GetSpritePaletteTagByPaletteNum(paletteNum: number): number {
  // 1:1 STRICT decomp: direct array lookup.
  if (paletteNum < 0 || paletteNum >= 16) return TAG_NONE;
  return sSpritePaletteTags[paletteNum];
}

/** 1:1 decomp src/sprite.c:1652-1657:
 *  ```c
 *  void FreeSpritePaletteByTag(u16 tag) {
 *      u8 index = IndexOfSpritePaletteTag(tag);
 *      if (index != 0xFF)
 *          sSpritePaletteTags[index] = TAG_NONE;
 *  }
 *  ```
 */
export function FreeSpritePaletteByTag(tag: string | number): void {
  // 1:1 STRICT decomp sprite.c:1652-1657: IndexOfSpritePaletteTag + clear slot.
  const slot = IndexOfSpritePaletteTag(tag);
  if (slot === 0xFF) return;
  sSpritePaletteTags[slot] = TAG_NONE;
}

/** Reserves a SPECIFIC OBJ palette slot (= associates its tag without loading
 *  data). Not in the decomp as such, but needed for the screens that load
 *  some palettes DIRECTLY (`LoadPaletteObj` to a fixed bank, e.g. the
 *  Pokémon icons of the party screen) and want to stop the `LoadSpritePalette`
 *  allocator from reusing this bank → otherwise a palette collision. Release via
 *  `FreeSpritePaletteByTag(tag)` at the screen's teardown. */
export function ReserveSpritePaletteSlot(slot: number, tag: string | number): void {
  if (slot < 0 || slot >= 16) return;
  sSpritePaletteTags[slot] = _tagToU16(tag);
}

/** 1:1 decomp src/sprite.c:1618-1621:
 *  ```c
 *  void DoLoadSpritePalette(const u16 *src, u16 paletteOffset) {
 *      LoadPalette(src, OBJ_PLTT_OFFSET + paletteOffset, PLTT_SIZE_4BPP);
 *  }
 *  ```
 *  Writes `src` (16 u16 colors) into gPlttBufferUnfaded+Faded at
 *  OBJ_PLTT_OFFSET + paletteOffset. paletteOffset = slot × 16 (= PLTT_ID(slot)). */
export function DoLoadSpritePalette(src: Uint16Array, paletteOffset: number): void {
  const r = _rt();
  // OBJ_PLTT_ID(0) = OBJ_PLTT_OFFSET = 256. paletteOffset = slot × 16.
  const dst = OBJ_PLTT_ID(0) + paletteOffset;
  const n = Math.min(16, src.length);
  for (let i = 0; i < n; i++) {
    r.gPlttBufferUnfaded.set(dst + i, src[i]);
    r.gPlttBufferFaded.set(dst + i, src[i]);
  }
}

/** 1:1 decomp src/sprite.c:1589-1608:
 *  ```c
 *  u8 LoadSpritePalette(const struct SpritePalette *palette) {
 *      u8 index = IndexOfSpritePaletteTag(palette->tag);
 *      if (index != 0xFF)
 *          return index;
 *      index = IndexOfSpritePaletteTag(TAG_NONE);
 *      if (index == 0xFF)
 *          return 0xFF;
 *      sSpritePaletteTags[index] = palette->tag;
 *      DoLoadSpritePalette(palette->data, PLTT_ID(index));
 *      return index;
 *  }
 *  ```
 *
 *  Our interface:
 *    - palette.data : Uint16Array (direct) | string (asset symbol)
 *    - palette.tag : string | number
 *  Returns the slot (0-15), or 0xFF if the OBJ palette is saturated. */
export function LoadSpritePalette(palette: { data: Uint16Array | Uint8Array | string | null | undefined, tag: string | number }): number {
  // 1:1 decomp line 1591: if (IndexOfSpritePaletteTag(palette->tag) != 0xFF) return index.
  const existing = IndexOfSpritePaletteTag(palette.tag);
  if (existing !== 0xFF) return existing;
  // 1:1 decomp line 1596: index = IndexOfSpritePaletteTag(TAG_NONE); find free slot.
  const slot = _findFirstFreeSlot();
  if (slot === 0xFF) return 0xFF;
  // 1:1 decomp line 1604: sSpritePaletteTags[index] = palette->tag.
  // 1:1 STRICT decomp sprite.c:1604 `sSpritePaletteTags[index] = palette->tag`.
  sSpritePaletteTags[slot] = _tagToU16(palette.tag);
  // 1:1 decomp line 1605: write palette data. Accepts Uint16Array (= already
  // u16 colors), Uint8Array (= raw bytes, 32 = 16 colors × 2), or string asset.
  let palData: Uint16Array | null = null;
  if (palette.data instanceof Uint16Array) {
    palData = palette.data;
  } else if (palette.data instanceof Uint8Array) {
    // Raw bytes → Uint16Array view (= 16 colors × 2 bytes = 32 bytes typical).
    palData = new Uint16Array(palette.data.buffer, palette.data.byteOffset, Math.floor(palette.data.byteLength / 2));
  } else if (typeof palette.data === 'string' && palette.data !== '') {
    const got = _asset(palette.data);
    if (got) {
      palData = got instanceof Uint16Array
        ? got
        : new Uint16Array(got.buffer, got.byteOffset, Math.floor(got.byteLength / 2));
    }
  }
  if (palData) {
    DoLoadSpritePalette(palData, slot * 16);  // PLTT_ID(slot) = slot × 16
  }
  // Decomp returns the slot even if data is null (= asset cache miss on our side):
  // the tag stays allocated so the sprite caller can resolve paletteBank.
  return slot;
}

/** 1:1 decomp src/sprite.c:1610-1616:
 *  ```c
 *  void LoadSpritePalettes(const struct SpritePalette *palettes) {
 *      u8 i;
 *      for (i = 0; palettes[i].data != NULL; i++)
 *          if (LoadSpritePalette(&palettes[i]) == 0xFF)
 *              break;
 *  }
 *  ```
 */
export function LoadSpritePalettes(palettes: Array<{ data: Uint16Array | string | null | undefined, tag: string | number }>): void {
  for (let i = 0; i < palettes.length; i++) {
    const entry = palettes[i];
    // 1:1 decomp sentinel `palettes[i].data != NULL` end-of-array.
    if (!entry || entry.data === null || entry.data === '' || entry.data === undefined) break;
    if (LoadSpritePalette(entry) === 0xFF) break;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// OAM MATRIX ALLOC (sprite.c:1427-1461)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/sprite.c:1427-1446:
 *  ```c
 *  u8 AllocOamMatrix(void) {
 *      u8 i = 0;
 *      u32 bit = 1;
 *      while (i < OAM_MATRIX_COUNT) {
 *          if (!(gOamMatrixAllocBitmap & bit)) {
 *              gOamMatrixAllocBitmap |= bit;
 *              return i;
 *          }
 *          i++; bit <<= 1;
 *      }
 *      return 0xFF;
 *  }
 *  ```
 *  Single source of the bitmap: `(globalThis as any).gOamMatrixAllocBitmap`
 *  (= 1:1 decomp `COMMON_DATA u32 gOamMatrixAllocBitmap = 0;` sprite.c:277). */
export function AllocOamMatrix(): number {
  // SINGLE ALLOCATOR (E2.3c): state = `gOamMatrixAllocBitmap` (1:1 decomp). The
  // method `DecompRuntime.AllocOamMatrix` delegates to it (before: a 2nd allocator with
  // SEPARATE state `_matrixUsed` → possible collision on affineParams). Slot 0 RESERVED
  // (M3: shared identity matrix of the affineMode=OFF sprites) → scan from i=1
  // (deliberate deviation from the decomp, which scans from 0; protects the identity slot +
  // preserves the behaviour of the `rt.AllocOamMatrix` call sites, slots 1..31).
  const g = globalThis as Record<string, unknown>;
  let bitmap = (g.gOamMatrixAllocBitmap as number) ?? 0;
  for (let i = 1; i < OAM_MATRIX_COUNT; i++) {
    const bit = (1 << i) >>> 0;
    if (!(bitmap & bit)) {
      bitmap |= bit;
      g.gOamMatrixAllocBitmap = bitmap >>> 0;  // ensure u32
      // Defense-in-depth (M3): reset the slot to identity on alloc. The decomp does not
      // do this (alloc is always followed by a BeginAffineAnim that writes the matrix),
      // but it guarantees a clean slot if the caller forgets. = what FreeOamMatrix
      // does on release (sprite.c:1460).
      const m = _rt().gba.affineParams[i];
      if (m) { m.pa = 0x100; m.pb = 0; m.pc = 0; m.pd = 0x100; }
      return i;
    }
  }
  return 0xFF;
}

/** 1:1 decomp src/sprite.c:1448-1461:
 *  ```c
 *  void FreeOamMatrix(u8 matrixNum) {
 *      u8 i = 0;
 *      u32 bit = 1;
 *      while (i < matrixNum) {
 *          i++; bit <<= 1;
 *      }
 *      if (matrixNum < OAM_MATRIX_COUNT)
 *          gOamMatrixAllocBitmap &= ~bit;
 *  }
 *  ```
 */
export function FreeOamMatrix(matrixNum: number): void {
  if (matrixNum >= OAM_MATRIX_COUNT) return;
  const g = globalThis as Record<string, unknown>;
  const bitmap = (g.gOamMatrixAllocBitmap as number) ?? 0;
  const bit = (1 << matrixNum) >>> 0;
  g.gOamMatrixAllocBitmap = (bitmap & ~bit) >>> 0;
  // 1:1 decomp sprite.c:1460 `SetOamMatrix(matrixNum, 0x100, 0, 0, 0x100)` — reset
  // the slot to identity on release (was MISSING from this free fn; the former
  // runtime method did it). Avoids stale matrix values at the next render.
  const m = _rt().gba.affineParams[matrixNum];
  if (m) { m.pa = 0x100; m.pb = 0; m.pc = 0; m.pd = 0x100; }
}

/** 1:1 `void FreeSpriteOamMatrix(struct Sprite *sprite)` (sprite.c). Flat model: reads
 *  `sprite.affineMode`/`matrixNum` (≠ the decomp's `sprite->oam.*`). No-op for the
 *  NON-affine sprites (affineMode 0, e.g. the Pokénav options sprites) → safe for general cleanup. */
export function FreeSpriteOamMatrix(sprite: DecompSprite): void {
  if (sprite.affineMode & 1 /* ST_OAM_AFFINE_ON_MASK (bit 0 = affine on), cf. sprite.c:1189 */) {
    FreeOamMatrix(sprite.matrixNum);
    sprite.affineMode = 0; // ST_OAM_AFFINE_OFF
  }
}

/** 1:1 decomp src/sprite.c:1206-1211:
 *  ```c
 *  void SetSpriteMatrixAnchor(struct Sprite *sprite, s16 x, s16 y) {
 *      sprite->sAnchorX = x;   // data[6]
 *      sprite->sAnchorY = y;   // data[7]
 *      sprite->anchored = TRUE;
 *  }
 *  ```
 *  Anchors the sprite to a corner during affine scaling (minigame_countdown.c:448):
 *  Begin/ContinueAffineAnim (sprite-engine-impl) then call
 *  UpdateSpriteMatrixAnchorPos. `x`/`y` may be NO_ANCHOR (0x800) to skip
 *  an axis. data = Int16Array (s16) → 1:1 wrap. */
export function SetSpriteMatrixAnchor(sprite: DecompSprite, x: number, y: number): void {
  sprite.data[6] = x;  // sAnchorX
  sprite.data[7] = y;  // sAnchorY
  sprite.anchored = true;
}

/** Is the OAM matrix slot allocated? (reads `gOamMatrixAllocBitmap`, 1:1 decomp). Used by
 *  `DestroySprite` to only free the matrices that are actually allocated. */
function _isOamMatrixAllocated(matrixNum: number): boolean {
  const bitmap = ((globalThis as Record<string, unknown>).gOamMatrixAllocBitmap as number) ?? 0;
  return (bitmap & ((1 << matrixNum) >>> 0)) !== 0;
}

// ═══════════════════════════════════════════════════════════════════════════════
// OAM MATRIX OPS (sprite.c:661-680, 1188-1194, 1475-1484)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/sprite.c:661-672:
 *  ```c
 *  void ResetOamMatrices(void) {
 *      u8 i;
 *      for (i = 0; i < OAM_MATRIX_COUNT; i++) {
 *          gOamMatrices[i].a = 0x0100;  // identity
 *          gOamMatrices[i].b = 0x0000;
 *          gOamMatrices[i].c = 0x0000;
 *          gOamMatrices[i].d = 0x0100;
 *      }
 *  }
 *  ```
 *  Our runtime: gOamMatrices = rt.gba.affineParams[]. */
export function ResetOamMatrices(): void {
  const r = _rt();
  for (let i = 0; i < OAM_MATRIX_COUNT; i++) {
    const m = r.gba.affineParams[i];
    if (m) { m.pa = 0x0100; m.pb = 0x0000; m.pc = 0x0000; m.pd = 0x0100; }
  }
}

/** 1:1 decomp src/sprite.c:674-680:
 *  ```c
 *  void SetOamMatrix(u8 matrixNum, u16 a, u16 b, u16 c, u16 d) {
 *      gOamMatrices[matrixNum].a = a;
 *      gOamMatrices[matrixNum].b = b;
 *      gOamMatrices[matrixNum].c = c;
 *      gOamMatrices[matrixNum].d = d;
 *  }
 *  ```
 *  ⚠️ 1:1 UNIFIED (Lot A4): the values are written SIGNED (s16), NEVER `& 0xFFFF` —
 *  the compositor reads pa/pb/pc/pd as signed for the rotated/mirrored matrices (a matrix with
 *  pa<0 masked to u16 → texX blows up, cf. bg-layer.ts:192). MIRROR of the engine impl
 *  `harness/runtime/decomp-helpers.ts:SetOamMatrix(gba, …)` (same body, signed): this
 *  version here (no gba param, via `_rt()`) serves the `./sprite` call sites (battle_anim_*,
 *  credits, evolution_graphics…); the other serves the affine engine (sprite-engine-impl,
 *  bag/pokemon_animation/wallclock/event_object_movement). BOTH must stay signed.
 *  No cross-delegation (would create a TDZ import cycle sprite.ts↔helpers↔globals). */
export function SetOamMatrix(matrixNum: number, a: number, b: number, c: number, d: number): void {
  if (matrixNum < 0 || matrixNum >= OAM_MATRIX_COUNT) return;
  const r = _rt();
  const m = r.gba.affineParams[matrixNum];
  if (!m) return;
  m.pa = a; m.pb = b; m.pc = c; m.pd = d;  // SIGNED (s16), no u16 mask.
}

/** 1:1 decomp src/sprite.c:1188-1194:
 *  ```c
 *  void CopyOamMatrix(u8 destMatrixIndex, struct OamMatrix *srcMatrix) {
 *      gOamMatrices[destMatrixIndex].a = srcMatrix->a;
 *      gOamMatrices[destMatrixIndex].b = srcMatrix->b;
 *      gOamMatrices[destMatrixIndex].c = srcMatrix->c;
 *      gOamMatrices[destMatrixIndex].d = srcMatrix->d;
 *  }
 *  ```
 */
export function CopyOamMatrix(destMatrixIndex: number, srcMatrix: { a: number, b: number, c: number, d: number }): void {
  SetOamMatrix(destMatrixIndex, srcMatrix.a, srcMatrix.b, srcMatrix.c, srcMatrix.d);
}

/** 1:1 decomp src/sprite.c:1316-1320:
 *  ```c
 *  s16 ConvertScaleParam(s16 scale) { return SAFE_DIV(0x10000, scale); }
 *  ```
 *  Inverts the scale to pass it to ObjAffineSet. */
function _convertScaleParam(scale: number): number {
  if (scale === 0) return 0x7FFF;
  const result = (0x10000 / scale) | 0;
  if (result > 0x7FFF) return 0x7FFF;
  if (result < -0x8000) return -0x8000;
  return result;
}

/** 1:1 decomp src/sprite.c:1475-1484:
 *  ```c
 *  void SetOamMatrixRotationScaling(u8 matrixNum, s16 xScale, s16 yScale, u16 rotation) {
 *      struct ObjAffineSrcData srcData;
 *      struct OamMatrix matrix;
 *      srcData.xScale = ConvertScaleParam(xScale);
 *      srcData.yScale = ConvertScaleParam(yScale);
 *      srcData.rotation = rotation;
 *      ObjAffineSet(&srcData, &matrix, 1, 2);
 *      CopyOamMatrix(matrixNum, &matrix);
 *  }
 *  ```
 *
 *  ObjAffineSet (= BIOS SWI 0x0F) computes the OAM affine matrix from
 *  xScale/yScale/rotation. Formula (cf. GBATEK, libagbsyscall):
 *    sin = SineTable[rot>>8 & 0xFF]
 *    cos = SineTable[(rot>>8 + 64) & 0xFF]
 *    pa =  (xScale * cos) >> 8
 *    pb = -(xScale * sin) >> 8
 *    pc =  (yScale * sin) >> 8
 *    pd =  (yScale * cos) >> 8
 */
export function SetOamMatrixRotationScaling(
  matrixNum: number, xScale: number, yScale: number, rotation: number,
): void {
  // 1:1 decomp gSineTable lookup (= 256 entries Q.8 sin over [0,2π]).
  // Our runtime exposes an indexable G_SINE_TABLE.
  const rotIdx = (rotation >> 8) & 0xFF;
  // Use globalThis sine table if available (= decomp-runtime gSineTable export).
  const sineTable = (globalThis as Record<string, unknown>).__sineTable as ((i: number) => number) | undefined;
  let sin = 0, cos = 0x100;
  if (sineTable) {
    sin = sineTable(rotIdx);
    cos = sineTable((rotIdx + 64) & 0xFF);
  }
  const xs = _convertScaleParam(xScale);
  const ys = _convertScaleParam(yScale);
  const pa =  (xs * cos) >> 8;
  const pb = -(xs * sin) >> 8;
  const pc =  (ys * sin) >> 8;
  const pd =  (ys * cos) >> 8;
  SetOamMatrix(matrixNum, pa, pb, pc, pd);
}

/** 1:1 decomp src/sprite.c:633-638:
 *  ```c
 *  void ResetOamRange(u8 start, u8 end) {
 *      u8 i;
 *      for (i = start; i < end; i++)
 *          gMain.oamBuffer[i] = gDummyOamData;
 *  }
 *  ```
 *  Resets the OAM entries in the range [start, end) to the DUMMY OAM data
 *  (= off-screen invisible sprite). Our runtime uses rt.gba.oam[]. */
export function ResetOamRange(start: number, end: number): void {
  const r = _rt();
  for (let i = start; i < end; i++) {
    const o = r.gba.oam[i];
    if (!o) continue;
    // DUMMY_OAM_DATA (sprite.c:101-116): y=DISPLAY_HEIGHT=160, x=DISPLAY_WIDTH+64=304,
    // affineMode=OFF, shape=SQUARE(8x8), size=SPRITE_SIZE(8x8), priority=3.
    o.x = 304; o.y = 160;
    o.affineMode = 0; o.objMode = 0; o.mosaic = false; o.paletteMode = 0;
    o.shape = 0; o.size = 0; o.tileId = 0; o.affineParamIndex = 0;
    o.priority = 3; o.paletteBank = 0;
    o.visible = false;
  }
}

/** 1:1 decomp src/sprite.c:640-644:
 *  ```c
 *  void LoadOam(void) {
 *      if (!gMain.oamLoadDisabled) CpuCopy32(gMain.oamBuffer, (void *)OAM, sizeof(gMain.oamBuffer));
 *  }
 *  ```
 *  No-op on our side: the compositor reads rt.gba.oam[] directly every frame. */
export function LoadOam(): void {
  // No-op: no double-buffer (oamBuffer → OAM) on our side.
}

// ═══════════════════════════════════════════════════════════════════════════════
// TILE TAG SYSTEM HELPERS (sprite.c:1509-1579)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/sprite.c:1550-1559:
 *  ```c
 *  u8 IndexOfSpriteTileTag(u16 tag) {
 *      for (i = 0; i < MAX_SPRITES; i++)
 *          if (sSpriteTileRangeTags[i] == tag)
 *              return i;
 *      return 0xFF;
 *  }
 *  ```
 *  Substrate: rt.spriteSheetTagToTileStart Map. The conceptual index = position
 *  in iteration order. */
export function IndexOfSpriteTileTag(tag: string | number): number {
  // 1:1 STRICT decomp: scan sSpriteTileRangeTags[] for matching tag.
  const tagU16 = _tagToU16(tag);
  for (let i = 0; i < MAX_SPRITES; i++) {
    if (sSpriteTileRangeTags[i] === tagU16) return i;
  }
  return 0xFF;
}

/** 1:1 decomp src/sprite.c:1542-1548:
 *  ```c
 *  u16 GetSpriteTileStartByTag(u16 tag) {
 *      u8 index = IndexOfSpriteTileTag(tag);
 *      if (index == 0xFF) return 0xFFFF;
 *      return sSpriteTileRanges[index * 2];
 *  }
 *  ```
 *  Substrate: direct lookup tag→tileStart via Map. */
export function GetSpriteTileStartByTag(tag: string | number): number {
  // 1:1 STRICT decomp: IndexOfSpriteTileTag + sSpriteTileRanges[index*2].
  const index = IndexOfSpriteTileTag(tag);
  if (index === 0xFF) return 0xFFFF;
  return sSpriteTileRanges[index * 2];
}

/** 1:1 decomp src/sprite.c:1561-1572:
 *  ```c
 *  u16 GetSpriteTileTagByTileStart(u16 start) {
 *      for (i = 0; i < MAX_SPRITES; i++) {
 *          if (sSpriteTileRangeTags[i] != TAG_NONE && sSpriteTileRanges[i*2] == start)
 *              return sSpriteTileRangeTags[i];
 *      }
 *      return TAG_NONE;
 *  }
 *  ```
 *  Reverse lookup: tile start → tag. */
export function GetSpriteTileTagByTileStart(start: number): number {
  // 1:1 STRICT decomp: scan sSpriteTileRangeTags + sSpriteTileRanges[i*2].
  for (let i = 0; i < MAX_SPRITES; i++) {
    if (sSpriteTileRangeTags[i] !== TAG_NONE && sSpriteTileRanges[i * 2] === start) {
      return sSpriteTileRangeTags[i];
    }
  }
  return TAG_NONE;
}

/** 1:1 decomp src/sprite.c:1574-1579:
 *  ```c
 *  void AllocSpriteTileRange(u16 tag, u16 start, u16 count) {
 *      u8 freeIndex = IndexOfSpriteTileTag(TAG_NONE);
 *      sSpriteTileRangeTags[freeIndex] = tag;
 *      SET_SPRITE_TILE_RANGE(freeIndex, start, count);
 *  }
 *  ```
 *  Substrate: set tag→tileStart + size in the runtime Maps. */
export function AllocSpriteTileRange(tag: string | number, start: number, count: number): void {
  // 1:1 STRICT decomp: freeIndex = IndexOfSpriteTileTag(TAG_NONE); write arrays.
  const tagU16 = _tagToU16(tag);
  // Find first TAG_NONE slot in sSpriteTileRangeTags.
  let freeIndex = -1;
  for (let i = 0; i < MAX_SPRITES; i++) {
    if (sSpriteTileRangeTags[i] === TAG_NONE) { freeIndex = i; break; }
  }
  if (freeIndex < 0) {
    console.warn('[AllocSpriteTileRange] all 64 tile range slots in use');
    return;
  }
  // 1:1 STRICT decomp sprite.c:1577-1578:
  //   sSpriteTileRangeTags[freeIndex] = tag;
  //   SET_SPRITE_TILE_RANGE(freeIndex, start, count);
  // SINGLE source: arrays primary.
  sSpriteTileRangeTags[freeIndex] = tagU16;
  sSpriteTileRanges[freeIndex * 2] = start;
  sSpriteTileRanges[freeIndex * 2 + 1] = count;
}

/** 1:1 decomp src/sprite.c:1531-1540:
 *  ```c
 *  void FreeSpriteTileRanges(void) {
 *      for (i = 0; i < MAX_SPRITES; i++) {
 *          sSpriteTileRangeTags[i] = TAG_NONE;
 *          SET_SPRITE_TILE_RANGE(i, 0, 0);
 *      }
 *  }
 *  ```
 *  Substrate: clear all tile maps + reclaim queue + linear cursor reset. */
export function FreeSpriteTileRanges(): void {
  // 1:1 STRICT decomp sprite.c:1531-1540: reset arrays primary.
  sSpriteTileRangeTags.fill(TAG_NONE);
  sSpriteTileRanges.fill(0);
}

/** Internal helper: frees the sSpriteTileRangeTags SLOT for a given tag +
 *  clears the matching bits in sSpriteTileAllocBitmap.
 *  Used by FreeSpriteTilesByTag (decomp-globals.ts) in addition to the
 *  Map.delete to preserve the 1:1 decomp invariant of arrays + bitmap.
 *  1:1 STRICT decomp src/sprite.c:1509-1529:
 *    `FreeSpriteTilesByTag(tag)` → IndexOfSpriteTileTag + free bits via macro */
export function _freeSpriteTileRangeByTag(tag: string | number): void {
  const index = IndexOfSpriteTileTag(tag);
  if (index === 0xFF) return;
  // 1:1 decomp: clear N tile bits from start.
  const start = sSpriteTileRanges[index * 2];
  const count = sSpriteTileRanges[index * 2 + 1];
  for (let i = start; i < start + count; i++) _freeSpriteTile(i);
  // Clear tag + range slot.
  sSpriteTileRangeTags[index] = TAG_NONE;
  sSpriteTileRanges[index * 2] = 0;
  sSpriteTileRanges[index * 2 + 1] = 0;
}

/** 1:1 decomp `void FreeSpriteTilesByTag(u16 tag)` (sprite.c:1509-1529). 1:1 name exposed (=
 *  `_freeSpriteTileRangeByTag`). Frees the OBJ tiles of a tag + clears the range slot. Used
 *  by the battle anims (e.g. battle_anim_smokescreen `_smLoadSheet`/teardown) — previously
 *  called via `__sprite.FreeSpriteTilesByTag`, which was UNDEFINED (= latent silent no-op). */
export function FreeSpriteTilesByTag(tag: string | number): void {
  _freeSpriteTileRangeByTag(tag);
}

/** 1:1 STRICT decomp src/sprite.c:702-753 — bitmap-based allocator:
 *  ```c
 *  s16 AllocSpriteTiles(u16 tileCount) {
 *      u16 i;
 *      s16 start;
 *      u16 numTilesFound;
 *      if (tileCount == 0) {
 *          for (i = gReservedSpriteTileCount; i < TOTAL_OBJ_TILE_COUNT; i++)
 *              FREE_SPRITE_TILE(i);
 *          return 0;
 *      }
 *      i = gReservedSpriteTileCount;
 *      for (;;) {
 *          while (SPRITE_TILE_IS_ALLOCATED(i)) {
 *              i++;
 *              if (i == TOTAL_OBJ_TILE_COUNT) return -1;
 *          }
 *          start = i;
 *          numTilesFound = 1;
 *          while (numTilesFound != tileCount) {
 *              i++;
 *              if (i == TOTAL_OBJ_TILE_COUNT) return -1;
 *              if (!SPRITE_TILE_IS_ALLOCATED(i)) numTilesFound++;
 *              else break;
 *          }
 *          if (numTilesFound == tileCount) break;
 *      }
 *      for (i = start; i < tileCount + start; i++)
 *          ALLOC_SPRITE_TILE(i);
 *      return start;
 *  }
 *  ```
 *
 *  Returns tile start (0-1023), or -1 if VRAM is saturated. */
export function AllocSpriteTiles(tileCount: number): number {
  const reservedTiles = getReservedSpriteTileCount();

  if (tileCount === 0) {
    // 1:1 decomp: tileCount==0 → free all unreserved tiles in bitmap.
    for (let i = reservedTiles; i < TOTAL_OBJ_TILE_COUNT; i++) _freeSpriteTile(i);
    return 0;
  }

  // 1:1 decomp scan algorithm — find the first range of `tileCount` contiguous
  // free tiles in [reservedTiles, TOTAL_OBJ_TILE_COUNT).
  let i = reservedTiles;
  let start = -1;
  outer: for (;;) {
    while (_spriteTileIsAllocated(i)) {
      i++;
      if (i >= TOTAL_OBJ_TILE_COUNT) return -1;
    }
    start = i;
    let numTilesFound = 1;
    while (numTilesFound !== tileCount) {
      i++;
      if (i >= TOTAL_OBJ_TILE_COUNT) return -1;
      if (!_spriteTileIsAllocated(i)) {
        numTilesFound++;
      } else {
        continue outer;
      }
    }
    if (numTilesFound === tileCount) break;
  }
  // Mark all `tileCount` tiles as allocated in bitmap.
  for (let j = start; j < tileCount + start; j++) _allocSpriteTile(j);
  return start;
}

/** 1:1 decomp src/sprite.c:1486-1500:
 *  ```c
 *  u16 LoadSpriteSheet(const struct SpriteSheet *sheet) {
 *      s16 tileStart = AllocSpriteTiles(sheet->size / TILE_SIZE_4BPP);
 *      if (tileStart < 0) return 0;
 *      AllocSpriteTileRange(sheet->tag, (u16)tileStart, sheet->size / TILE_SIZE_4BPP);
 *      CpuCopy16(sheet->data, (u8 *)OBJ_VRAM0 + TILE_SIZE_4BPP * tileStart, sheet->size);
 *      return (u16)tileStart;
 *  }
 *  ```
 *  Our interface: `data` can be a direct Uint8Array (= already decompressed).
 *  Returns tile start (= tileNum), or 0 if VRAM is saturated. */
export function LoadSpriteSheet(sheet: { data: Uint8Array, size: number, tag: string | number }): number {
  const tileCount = sheet.size / TILE_SIZE_4BPP;
  // 🩸 GUARD: size 0 (asset not ported) → AllocSpriteTiles(0) = "free the whole
  // bitmap" (decomp semantics reserved for ResetSpriteData). Never wanted here.
  if (tileCount <= 0) {
    console.error(`[LoadSpriteSheet] sheet tag='${String(sheet.tag)}' size=0 — load refused (AllocSpriteTiles(0) would empty the entire OBJ bitmap).`);
    return 0;
  }
  const tileStart = AllocSpriteTiles(tileCount);
  if (tileStart < 0) return 0;
  AllocSpriteTileRange(sheet.tag, tileStart, tileCount);
  const r = _rt();
  const byteOffset = tileStart * TILE_SIZE_4BPP;
  const copySize = Math.min(sheet.size, r.gba.objVram.length - byteOffset);
  if (copySize > 0) r.gba.objVram.set(sheet.data.subarray(0, copySize), byteOffset);
  return tileStart;
}

/** 1:1 decomp src/sprite.c:1502-1507:
 *  ```c
 *  void LoadSpriteSheets(const struct SpriteSheet *sheets) {
 *      for (i = 0; sheets[i].data != NULL; i++) LoadSpriteSheet(&sheets[i]);
 *  }
 *  ```
 */
export function LoadSpriteSheets(sheets: Array<{ data: Uint8Array | null, size: number, tag: string | number }>): void {
  for (const sheet of sheets) {
    if (!sheet.data) break;
    LoadSpriteSheet(sheet as { data: Uint8Array, size: number, tag: string | number });
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// CALC CENTER-TO-CORNER VEC (sprite.c:687-700)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/sprite.c:137 sCenterToCornerVecTable[3][4][2].
 *  The decomp stores them as u8 but the values are signed (= -w/2, -h/2). */
const _sCenterToCornerVecTable: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // shape 0 = square
  [[-4, -4], [-8, -8], [-16, -16], [-32, -32]],
  // shape 1 = horizontal rectangle
  [[-8, -4], [-16, -4], [-16, -8], [-32, -16]],
  // shape 2 = vertical rectangle
  [[-4, -8], [-4, -16], [-8, -16], [-16, -32]],
];

const ST_OAM_AFFINE_DOUBLE_MASK = 2;

/** 1:1 decomp src/sprite.c:687-700:
 *  ```c
 *  void CalcCenterToCornerVec(struct Sprite *sprite, u8 shape, u8 size, u8 affineMode) {
 *      u8 x = sCenterToCornerVecTable[shape][size][0];
 *      u8 y = sCenterToCornerVecTable[shape][size][1];
 *      if (affineMode & ST_OAM_AFFINE_DOUBLE_MASK) { x *= 2; y *= 2; }
 *      sprite->centerToCornerVecX = x;
 *      sprite->centerToCornerVecY = y;
 *  }
 *  ```
 *
 *  Our interface: returns {centerToCornerVecX, centerToCornerVecY} instead of
 *  writing into the sprite (= the caller must assign). 1:1 semantics. */
export function CalcCenterToCornerVec(
  shape: number, size: number, affineMode: number,
): { centerToCornerVecX: number, centerToCornerVecY: number } {
  let [x, y] = _sCenterToCornerVecTable[shape & 3]?.[size & 3] ?? [0, 0];
  if (affineMode & ST_OAM_AFFINE_DOUBLE_MASK) { x *= 2; y *= 2; }
  return { centerToCornerVecX: x, centerToCornerVecY: y };
}

// ═══════════════════════════════════════════════════════════════════════════
// ANIMATION SECTION SPRITE (1:1 decomp sprite.c) — fold of sprite-animation.ts (E2.2b)
//   AnimateSprite / BeginAnim / ContinueAnim / AnimCmd_frame|end|jump|loop /
//   BeginAnimLoop / ContinueAnimLoop / JumpToTopOfAnimLoop / StartSpriteAnim /
//   SeekSpriteAnim / RequestSpriteFrameImageCopy / ProcessSpriteCopyRequests.
//   = the animation part of sprite.c, gathered into its single home mirror.
// ═══════════════════════════════════════════════════════════════════════════

// ─── struct AnimCmd union 1:1 decomp sprite.h:74-80 ─────────────────────────
/**
 * union AnimCmd {
 *     s16 type;
 *     struct AnimFrameCmd frame;
 *     struct AnimLoopCmd loop;
 *     struct AnimJumpCmd jump;
 * };
 *
 * Discriminated by type:
 *   type = -1 (0xFFFF, ANIMCMD_END) → end
 *   type = -2 (0xFFFE, ANIMCMD_JUMP) → jump to target
 *   type = -3 (0xFFFD, ANIMCMD_LOOP) → loop counter dec
 *   type >= 0 → frame (= imageValue)
 *
 * TS port: discriminated union with an explicit kind + the cmd data.
 */
export type AnimCmd =
  | { readonly kind: 'frame'; readonly imageValue: number; readonly duration: number; readonly hFlip: boolean; readonly vFlip: boolean }
  | { readonly kind: 'end' }
  | { readonly kind: 'jump'; readonly target: number }
  | { readonly kind: 'loop'; readonly count: number };

// ─── Decomp macros (port helpers) ───────────────────────────────────────────

/** 1:1 decomp `ANIMCMD_FRAME(imageValue, duration[, .hFlip=TRUE][, .vFlip=TRUE])`.
 *  Creates a frame AnimCmd with duration and flips. */
export function ANIMCMD_FRAME(
  imageValue: number,
  duration: number,
  opts?: { hFlip?: boolean; vFlip?: boolean },
): AnimCmd {
  return {
    kind: 'frame',
    imageValue,
    duration,
    hFlip: opts?.hFlip ?? false,
    vFlip: opts?.vFlip ?? false,
  };
}

/** 1:1 decomp `ANIMCMD_END`. Terminator (type = -1). */
export const ANIMCMD_END: AnimCmd = { kind: 'end' };

/** 1:1 decomp `ANIMCMD_JUMP(target)`. Jump to cmd index `target` (type = -2). */
export function ANIMCMD_JUMP(target: number): AnimCmd {
  return { kind: 'jump', target };
}

/** 1:1 decomp `ANIMCMD_LOOP(count)`. Loops count times (type = -3). */
export function ANIMCMD_LOOP(count: number): AnimCmd {
  return { kind: 'loop', count };
}

// ─── struct SpriteFrameImage 1:1 decomp sprite.h:26-30 ──────────────────────
/**
 * struct SpriteFrameImage {
 *     const void *data;
 *     u16 size;
 * };
 *
 * `data` = raw 4bpp bytes for 1 frame.
 * `size` = size in bytes (= width_tiles * height_tiles * 32).
 */
export interface SpriteFrameImage {
  readonly data: Uint8Array;
  readonly size: number;
}

// ─── Queue sSpriteCopyRequests 1:1 decomp sprite.c:55-58 ─────────────────────
/**
 *  #define MAX_SPRITE_COPY_REQUESTS 64
 *  static u8 sSpriteCopyRequestCount;
 *  static struct SpriteCopyRequest sSpriteCopyRequests[MAX_SPRITE_COPY_REQUESTS];
 *
 * Queue of VRAM copy jobs to run in BuildOamBuffer (= ProcessSpriteCopy
 * Requests). The TS port writes the bytes directly into rt.gba.objVram at
 * once instead of scheduling async.
 */
const MAX_SPRITE_COPY_REQUESTS = 64;

interface SpriteCopyRequest {
  src: Uint8Array;
  destTileNum: number;
  size: number;
}

const sSpriteCopyRequests: SpriteCopyRequest[] = [];
let sSpriteCopyRequestCount = 0;

/** 1:1 decomp `RequestSpriteFrameImageCopy(u16 index, u16 tileNum,
 *  const struct SpriteFrameImage *images)` (sprite.c:802-811):
 *      if (sSpriteCopyRequestCount < MAX_SPRITE_COPY_REQUESTS) {
 *          sSpriteCopyRequests[count].src  = images[index].data;
 *          sSpriteCopyRequests[count].dest = OBJ_VRAM0 + TILE_SIZE_4BPP * tileNum;
 *          sSpriteCopyRequests[count].size = images[index].size;
 *          sSpriteCopyRequestCount++;
 *      }
 *
 * In the TS port: queues the requests, drained at the next ProcessSpriteCopyRequests. */
export function RequestSpriteFrameImageCopy(
  index: number, tileNum: number, images: ReadonlyArray<SpriteFrameImage>,
): void {
  if (sSpriteCopyRequestCount >= MAX_SPRITE_COPY_REQUESTS) return;
  const img = images[index];
  if (!img) return;
  sSpriteCopyRequests[sSpriteCopyRequestCount] = {
    src: img.data,
    destTileNum: tileNum,
    size: img.size,
  };
  sSpriteCopyRequestCount++;
}

/** 1:1 decomp `ProcessSpriteCopyRequests` (sprite.c:785-800):
 *      while (sSpriteCopyRequestCount > 0)
 *          CpuCopy16(src, dest, size); sSpriteCopyRequestCount--;
 *
 * Drains the queue into rt.gba.objVram. Called from BuildOamBuffer (= main
 * frame end), before the composition. */
export function ProcessSpriteCopyRequests(rt: DecompRuntime): void {
  for (let i = 0; i < sSpriteCopyRequestCount; i++) {
    const req = sSpriteCopyRequests[i];
    const TILE_SIZE_4BPP = 32;
    const destByte = req.destTileNum * TILE_SIZE_4BPP;
    rt.gba.objVram.set(req.src.subarray(0, req.size), destByte);
  }
  sSpriteCopyRequestCount = 0;
}

/** Reset queue (= on sprite system reset). */
export function ResetSpriteCopyRequests(): void {
  sSpriteCopyRequestCount = 0;
  sSpriteCopyRequests.length = 0;
}

// ─── Sprite Anim Helpers ────────────────────────────────────────────────────

interface AnimDispatchSprite {
  oamIndex: number;
  animNum: number;
  animCmdIndex: number;
  animDelayCounter: number;
  animLoopCounter: number;
  animBeginning: boolean;
  animPaused: boolean;
  animEnded: boolean;
  hFlip: boolean;
  vFlip: boolean;
  // Flip of the CURRENT anim FRAME (≠ sprite.hFlip = MANUAL flip). 1:1 decomp:
  // oam flip = frame XOR manual (SetSpriteOamFlipBits does not touch sprite->hFlip).
  animHFlip?: boolean;
  animVFlip?: boolean;
  usingSheet: boolean;
  sheetTileStart: number;
  images: ReadonlyArray<SpriteFrameImage> | null;
  anims: ReadonlyArray<ReadonlyArray<AnimCmd>> | null;
}

/** 1:1 decomp `void SetSpriteOamFlipBits(struct Sprite *sprite, u8 hFlip,
 *  u8 vFlip)`: syncs the flip bits on the OAM if not affine. */
function SetSpriteOamFlipBits(rt: DecompRuntime, sprite: AnimDispatchSprite, hFlip: boolean, vFlip: boolean): void {
  // 1:1 decomp sprite.c:1246: `oam.matrixNum |= ((hFlip ^ sprite->hFlip) << 3)` — the frame
  // does NOT touch sprite->hFlip (= MANUAL flip); the effective OAM flip = frame XOR manual.
  // (Historical bug: we overwrote sprite.hFlip → the manual hFlip of the rectangle cursor was lost.)
  sprite.animHFlip = hFlip;
  sprite.animVFlip = vFlip;
  const oam = rt.gba.oam[sprite.oamIndex];
  if (!oam) return;
  oam.flipH = (!!hFlip) !== (!!sprite.hFlip);
  oam.flipV = (!!vFlip) !== (!!sprite.vFlip);
}

/** Decrements the delay counter (= sprite.animDelayCounter--). */
function DecrementAnimDelayCounter(sprite: AnimDispatchSprite): void {
  sprite.animDelayCounter--;
}

/** Applies a frame cmd: loads its imageValue → requests a VRAM copy (or sets
 *  sheet tileNum), applies hFlip/vFlip, sets animDelayCounter. */
function ApplyAnimFrame(rt: DecompRuntime, sprite: AnimDispatchSprite, cmd: AnimCmd): void {
  if (cmd.kind !== 'frame') return;
  let duration = cmd.duration;
  if (duration > 0) duration--;
  sprite.animDelayCounter = duration;
  const oam = rt.gba.oam[sprite.oamIndex];
  // 1:1 decomp (sprite.c:933 / 985 / 1019): `if (!(oam.affineMode & ST_OAM_AFFINE_ON_MASK))
  // SetSpriteOamFlipBits(...)`. In affine mode (affineMode 1 or 3), the hFlip/vFlip bits
  // of the OAM serve as the matrix number → NEVER overwrite them. (Bit 0 = AFFINE_ON.)
  if (oam && !(oam.affineMode & 1)) {
    SetSpriteOamFlipBits(rt, sprite, cmd.hFlip, cmd.vFlip);
  }
  // Sheet vs frame-image VRAM dispatch:
  if (sprite.usingSheet) {
    if (oam) oam.tileId = sprite.sheetTileStart + cmd.imageValue;
  } else if (sprite.images) {
    if (oam) RequestSpriteFrameImageCopy(cmd.imageValue, oam.tileId, sprite.images);
  }
}

/** 1:1 decomp `void BeginAnim(struct Sprite *sprite)` (sprite.c:909-941):
 *      sprite->animCmdIndex = 0;
 *      sprite->animEnded = FALSE;
 *      sprite->animLoopCounter = 0;
 *      imageValue = sprite->anims[sprite->animNum][0].frame.imageValue;
 *      if (imageValue != -1) {
 *          sprite->animBeginning = FALSE;
 *          ApplyFrame(0);
 *      } */
export function BeginAnim(rt: DecompRuntime, sprite: AnimDispatchSprite): void {
  sprite.animCmdIndex = 0;
  sprite.animEnded = false;
  sprite.animLoopCounter = 0;
  if (!sprite.anims) return;
  const animTable = sprite.anims[sprite.animNum];
  if (!animTable) return;
  const firstCmd = animTable[0];
  if (!firstCmd || firstCmd.kind !== 'frame') return;
  // imageValue != -1 (= type != end). If type=end, we do not advance (= 1:1
  // decomp tests `imageValue != -1` on the union, equivalent to kind!='end').
  sprite.animBeginning = false;
  ApplyAnimFrame(rt, sprite, firstCmd);
}

/** 1:1 decomp `void ContinueAnim(struct Sprite *sprite)` (sprite.c:943-966):
 *      if (animDelayCounter)  → just dec + sync flips
 *      else if (!animPaused)  → animCmdIndex++ + dispatch on cmd.type. */
export function ContinueAnim(rt: DecompRuntime, sprite: AnimDispatchSprite): void {
  if (sprite.animDelayCounter > 0) {
    DecrementAnimDelayCounter(sprite);
    // Re-sync flips in case the OAM was reset in the meantime.
    if (!sprite.anims) return;
    const animTable = sprite.anims[sprite.animNum];
    if (!animTable) return;
    const cmd = animTable[sprite.animCmdIndex];
    if (cmd && cmd.kind === 'frame') {
      // 1:1 decomp sprite.c:952: flip bits ONLY if non-affine (cf. ApplyAnimFrame).
      const oam = rt.gba.oam[sprite.oamIndex];
      if (oam && !(oam.affineMode & 1)) SetSpriteOamFlipBits(rt, sprite, cmd.hFlip, cmd.vFlip);
    }
    return;
  }
  if (sprite.animPaused) return;
  sprite.animCmdIndex++;
  if (!sprite.anims) return;
  const animTable = sprite.anims[sprite.animNum];
  if (!animTable) return;
  const cmd = animTable[sprite.animCmdIndex];
  if (!cmd) return;
  switch (cmd.kind) {
    case 'frame': AnimCmd_frame(rt, sprite, cmd); break;
    case 'end':   AnimCmd_end(sprite); break;
    case 'jump':  AnimCmd_jump(rt, sprite, cmd.target); break;
    case 'loop':  AnimCmd_loop(rt, sprite, cmd.count); break;
  }
}

/** 1:1 decomp `void AnimCmd_frame(struct Sprite *sprite)` (sprite.c:968-992):
 *      load anims[animNum][animCmdIndex].frame fields + apply. */
function AnimCmd_frame(rt: DecompRuntime, sprite: AnimDispatchSprite, cmd: Extract<AnimCmd, { kind: 'frame' }>): void {
  ApplyAnimFrame(rt, sprite, cmd);
}

/** 1:1 decomp `void AnimCmd_end(struct Sprite *sprite)` (sprite.c:994-998):
 *      sprite->animCmdIndex--; sprite->animEnded = TRUE; */
function AnimCmd_end(sprite: AnimDispatchSprite): void {
  sprite.animCmdIndex--;
  sprite.animEnded = true;
}

/** 1:1 decomp `void AnimCmd_jump(struct Sprite *sprite)` (sprite.c:1000-1026):
 *      sprite->animCmdIndex = anims[animNum][animCmdIndex].jump.target;
 *      apply frame at new index. */
function AnimCmd_jump(rt: DecompRuntime, sprite: AnimDispatchSprite, target: number): void {
  sprite.animCmdIndex = target;
  if (!sprite.anims) return;
  const animTable = sprite.anims[sprite.animNum];
  if (!animTable) return;
  const cmd = animTable[sprite.animCmdIndex];
  if (cmd && cmd.kind === 'frame') ApplyAnimFrame(rt, sprite, cmd);
}

/** 1:1 decomp `void AnimCmd_loop(struct Sprite *sprite)` (sprite.c:1028-1034):
 *      if (animLoopCounter) ContinueAnimLoop(sprite);
 *      else                 BeginAnimLoop(sprite); */
function AnimCmd_loop(rt: DecompRuntime, sprite: AnimDispatchSprite, count: number): void {
  if (sprite.animLoopCounter > 0) {
    ContinueAnimLoop(rt, sprite);
  } else {
    BeginAnimLoop(rt, sprite, count);
  }
}

/** 1:1 decomp `void BeginAnimLoop(struct Sprite *sprite)` (sprite.c:1036-1040):
 *      animLoopCounter = anims[animNum][animCmdIndex].loop.count;
 *      JumpToTopOfAnimLoop + ContinueAnim(sprite). */
function BeginAnimLoop(rt: DecompRuntime, sprite: AnimDispatchSprite, count: number): void {
  sprite.animLoopCounter = count;
  JumpToTopOfAnimLoop(sprite);
  ContinueAnim(rt, sprite);
}

/** 1:1 decomp `void ContinueAnimLoop(struct Sprite *sprite)` (sprite.c:1043-1048):
 *      animLoopCounter--;
 *      JumpToTopOfAnimLoop + ContinueAnim(sprite). */
function ContinueAnimLoop(rt: DecompRuntime, sprite: AnimDispatchSprite): void {
  sprite.animLoopCounter--;
  JumpToTopOfAnimLoop(sprite);
  ContinueAnim(rt, sprite);
}

/** 1:1 decomp `void JumpToTopOfAnimLoop(struct Sprite *sprite)` (sprite.c:1050-1065):
 *      if (sprite->animLoopCounter)
 *      {
 *          sprite->animCmdIndex--;
 *          while (anims[animNum][animCmdIndex - 1].type != -3) // -3 = ANIMCMD_LOOP
 *          {
 *              if (animCmdIndex == 0) break;
 *              animCmdIndex--;
 *          }
 *          animCmdIndex--;
 *      }
 *
 * Does nothing if animLoopCounter == 0 (= last pass → we fall onto the cmd
 * after the loop). Otherwise: first steps back OUT of the current LOOP cmd, then climbs
 * while the PREVIOUS cmd (`[animCmdIndex-1]`) is not a LOOP (= the bound opening
 * the block), finally steps back one more notch so that the `animCmdIndex++` of ContinueAnim
 * lands on the 1st frame of the block. The decomp reads `[idx-1]` (OOB read at idx=0, guarded
 * by the break); in TS `animTable[-1]` = undefined (kind != 'loop'). */
function JumpToTopOfAnimLoop(sprite: AnimDispatchSprite): void {
  if (!sprite.anims) return;
  const animTable = sprite.anims[sprite.animNum];
  if (!animTable) return;
  if (sprite.animLoopCounter) {
    sprite.animCmdIndex--;
    while (animTable[sprite.animCmdIndex - 1]?.kind !== 'loop') {
      if (sprite.animCmdIndex === 0) break;
      sprite.animCmdIndex--;
    }
    sprite.animCmdIndex--;
  }
}

/** 1:1 decomp `void AnimateSprite(struct Sprite *sprite)` (sprite.c:901-907):
 *      sAnimFuncs[sprite->animBeginning](sprite);
 *      // sAnimFuncs = [ContinueAnim, BeginAnim]
 *      // So: animBeginning=true → BeginAnim; otherwise ContinueAnim.
 *
 * Affine anim handler not yet ported here (= separate). */
export function AnimateSprite(rt: DecompRuntime, sprite: AnimDispatchSprite): void {
  if (sprite.animBeginning) {
    BeginAnim(rt, sprite);
  } else {
    ContinueAnim(rt, sprite);
  }
}

// ─── StartSpriteAnim helpers 1:1 decomp sprite.c:1346-1371 ────────────────────

/** 1:1 decomp `void StartSpriteAnim(struct Sprite *sprite, u8 animNum)`
 *  (sprite.c:1346-1351):
 *      sprite->animNum = animNum;
 *      sprite->animBeginning = TRUE;
 *      sprite->animEnded = FALSE; */
export function StartSpriteAnim(sprite: AnimDispatchSprite, animNum: number): void {
  sprite.animNum = animNum;
  sprite.animBeginning = true;
  sprite.animEnded = false;
}

/** 1:1 decomp `void StartSpriteAnimIfDifferent(struct Sprite *sprite, u8 animNum)`
 *  (sprite.c:1353-1357): skip if already on animNum. */
export function StartSpriteAnimIfDifferent(sprite: AnimDispatchSprite, animNum: number): void {
  if (sprite.animNum !== animNum) StartSpriteAnim(sprite, animNum);
}

/** 1:1 decomp `void SeekSpriteAnim(struct Sprite *sprite, u8 animCmdIndex)`
 *  (sprite.c:1359-1371): set animCmdIndex + force ContinueAnim once. */
export function SeekSpriteAnim(rt: DecompRuntime, sprite: AnimDispatchSprite, animCmdIndex: number): void {
  const tempBeginning = sprite.animBeginning;
  const tempDelayCounter = sprite.animDelayCounter;
  sprite.animBeginning = false;
  sprite.animDelayCounter = 0;
  sprite.animCmdIndex = animCmdIndex - 1;
  ContinueAnim(rt, sprite);
  if (sprite.animEnded) {
    sprite.animBeginning = tempBeginning;
    sprite.animDelayCounter = tempDelayCounter;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SPRITE LIFECYCLE (1:1 decomp sprite.c) — extracted from the harness (E2.3)
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `void DestroySprite(struct Sprite *sprite)` (sprite.c:618-631).
 *  Transitional form (explicit rt + id instead of the sprite pointer, like
 *  AnimateSprite): the harness `DecompRuntime.DestroySprite` delegates to it. Hides
 *  the OAM, marks the slot free (inUse=false), removes the callback. Does NOT reset
 *  `gSprites[id] = undefined` — 1:1 decomp, the slot stays until reallocation
 *  (child sprites still read `gSprites[parentId].data`). */
// Decomp `void DestroySprite(struct Sprite *sprite)`: takes a POINTER. The transcribed code
// therefore passes objects (`DestroySprite(list->rightArrow)`); the historical harness sites
// pass IDs. Accept both — an object passed to
// `rt.gSprites[obj]` returned undefined → SILENT no-op (orphaned pokenav_list arrows
// → their callback read the freed substruct → threw every frame →
// runSpriteCallbacks killed → main menu without options on return from Match Call).
export function DestroySprite(spriteOrId: number | DecompSprite | null | undefined): void {
  const rt = _rt();
  const sprite = typeof spriteOrId === 'number' ? rt.gSprites[spriteOrId] : spriteOrId;
  if (!sprite) return;
  // 1:1 STRICT decomp sprite.c:618-631:
  //   void DestroySprite(struct Sprite *sprite) {
  //       if (sprite->inUse) {
  //           if (!sprite->usingSheet) {
  //               u16 tileEnd = (sprite->images->size / TILE_SIZE_4BPP) + sprite->oam.tileNum;
  //               for (i = sprite->oam.tileNum; i < tileEnd; i++) FREE_SPRITE_TILE(i);
  //           }
  //           ResetSprite(sprite);
  //       }
  //   }
  if (!sprite.inUse) return;
  const oam = rt.gba.oam[sprite.oamIndex];
  // 🩸 ENGINE BUG FIXED (2026-06-29): free the INLINE tiles (= tileTag==TAG_NONE →
  // AllocSpriteTiles at creation, `usingSheet=FALSE`). Without this, the OBJ VRAM tiles of a
  // mon-pic / affine pic leaked on destruction → re-creation failed (AllocSpriteTiles
  // no longer found space) → mon-pic INVISIBLE on re-select (starter decline→re-select).
  // `oam.tileId` = decomp `sprite->oam.tileNum`; `images[0].size` = bytes of the inline frame.
  if (!sprite.usingSheet) {
    const imgSize = sprite.images?.[0]?.size ?? 0;
    if (imgSize > 0) {
      const tileNum = oam.tileId;
      const tileEnd = ((imgSize / TILE_SIZE_4BPP) | 0) + tileNum;
      for (let i = tileNum; i < tileEnd; i++) _freeSpriteTile(i);
    }
  }
  // ResetSprite (sprite.c:682-685 `*sprite = sDummySprite`) — in our FLAT model:
  // hide the owned OAM + mark the gSprites slot free (inUse=false) + remove the callback.
  oam.visible = false;
  sprite.invisible = true;
  sprite.inUse = false;
  sprite.callback = null;
  // ASSUMED divergence (flat model): the decomp frees the OAM matrix via the CALLER
  // (FreeOamMatrix before DestroySprite, or DestroySpriteAndFreeResources), NOT in
  // DestroySprite. As some battle call sites call DestroySprite without an explicit
  // FreeOamMatrix, we free it here if actually allocated (idempotent vs a FreeOamMatrix
  // from the caller = 1:1 decline path starter_choose.c:554/558).
  if (sprite.matrixNum > 0 && _isOamMatrixAllocated(sprite.matrixNum)) {
    FreeOamMatrix(sprite.matrixNum);
  }
}

/** 1:1 decomp `void ResetSpriteData(void)` (sprite.c:294-306): ResetOamRange +
 *  ResetAllSprites + ClearSpriteCopyRequests + ResetAffineAnimData + FreeSpriteTile
 *  Ranges. CRITICAL between 2 scenes (frees the OBJ VRAM tiles before the next load,
 *  otherwise overflow of the 1024 tiles → transparent frames). Transitional form `(rt)`;
 *  the harness `DecompRuntime.ResetSpriteData` delegates to it (13 call sites).
 *  E2.3b: accesses the `sSpriteTile*` arrays DIRECTLY (statics of the SAME module = 1:1
 *  decomp) instead of the `globalThis.__sprite` hack, and `setReservedSpriteTileCount(0)`. */
/** "Trash" sentinel = 1:1 decomp `gSprites[MAX_SPRITES]` (sprite.c:280: `struct Sprite
 *  gSprites[MAX_SPRITES + 1]`). Failed allocations (`CreateSprite` → returns `MAX_SPRITES`
 *  when OAM/slots are exhausted, cf. :1622) write into it WITHOUT effect — this is the decomp's "trash" sprite.
 *  The port allocated `new Array(MAX_SPRITES)` (64 slots, no index 64) → `gSprites[64].invisible = …`
 *  crashed (e.g. CreateLeftHeaderSprites → re-run loop → sprite leak). Fresh at each reset. */
function _makeTrashSprite(): DecompSprite {
  return {
    oamIndex: -1, data: new Int16Array(16) as unknown as number[], invisible: true,
    inUse: false,
    x: 0, y: 0, x2: 0, y2: 0,
    hFlip: false, vFlip: false,
    matrixNum: 0,
    centerToCornerVecX: 0, centerToCornerVecY: 0,
    animEnded: false, affineAnimEnded: false,
    callback: null,
    spriteId: MAX_SPRITES, tileBase: 0,
    objMode: 0,
    affineAnimsTableName: null,
    affineAnimNum: 0, affineAnimCmdIndex: 0, affineAnimDelayCounter: 0,
    xScale: 0x100, yScale: 0x100, rotation: 0,
    affineAnimBeginning: false, affineAnimPaused: false,
    shape: 0, size: 0,
    affineMode: 0,
    subpriority: 0xFF,
    animNum: 0, animCmdIndex: 0, animDelayCounter: 0, animLoopCounter: 0,
    animBeginning: false,
    animPaused: false,
    images: null, anims: null,
    usingSheet: false, sheetTileStart: 0,
    subspriteMode: 'off',
  };
}

export function ResetSpriteData(): void {
  const rt = _rt();
  // ⚠️ Fix 2026-05-24: before clearing gSprites + OAMs, notify the modules that
  // keep their own pool of spriteIds (= field-effect-emotes `_activeEmotes`)
  // — otherwise their state points to re-assigned slots → tickXxxSprites overwrites
  // the respawned NPCs (user bug "half of Mom"). The decomp relies on the check
  // `sprite->inUse` in the game loop; our module-level pools do not have this propagation.
  const resetCallbacks = (globalThis as Record<string, unknown>).__spriteResetCallbacks as Array<() => void> | undefined;
  if (resetCallbacks) {
    for (const cb of resetCallbacks) {
      try { cb(); } catch (e) { console.warn('[ResetSpriteData] cleanup hook failed', e); }
    }
  }
  for (let i = 0; i < 128; i++) rt.gba.oam[i].visible = false;
  rt.gSprites.fill(undefined);
  rt.gSprites[MAX_SPRITES] = _makeTrashSprite(); // 1:1 decomp sentinel (re-set after the fill)
  rt.nextOamSlot = 0;
  rt.nextSpriteId = 0;
  // FreeSpriteTileRanges: reset tile allocator (1024 tiles OBJ VRAM).
  rt.freedSpriteTileRanges.length = 0;
  // 1:1 STRICT decomp sprite.c:294-306: reset sSpriteTileRangeTags + sSpriteTileRanges
  // + sSpriteTileAllocBitmap + gReservedSpriteTileCount = 0. Arrays = statics of THIS module.
  sSpriteTileRangeTags.fill(0xFFFF);
  sSpriteTileRanges.fill(0);
  sSpriteTileAllocBitmap.fill(0);
  setReservedSpriteTileCount(0);
  // 1:1 decomp ResetAffineAnimData (sprite.c:299 → 1414-1425):
  //   gAffineAnimsDisabled = FALSE; gOamMatrixAllocBitmap = 0; ResetOamMatrices();
  //   for (i<32) AffineAnimStateReset(i);
  // The reset of the 32 AffineAnimState is MOOT here (gSprites.fill(undefined) above has
  // erased the affine state carried ON each sprite); we add ResetOamMatrices (identity
  // on the 32 affineParams slots — was MISSING, audit sprite.md 🟠) + gAffineAnimsDisabled=FALSE
  // (Lot A4: flag modelled on globalThis, cf. sprite-engine-impl:AreAffineAnimsDisabled).
  (globalThis as Record<string, unknown>).gAffineAnimsDisabled = false;
  (globalThis as Record<string, unknown>).gOamMatrixAllocBitmap = 0;
  ResetOamMatrices();
}

/** 1:1 decomp src/sprite.c:824-834 `CopyFromSprites(u8 *dest)` + 836-846 `CopyToSprites(u8 *src)`.
 *  FLAT MODEL ADAPTATION (REPRESENTATION exemption, cf. hardware-non-1to1): the decomp
 *  does a byte-by-byte memcpy of `sizeof(struct Sprite) * MAX_SPRITES` (serialization of a
 *  savestate). Our `gSprites` = array of DecompSprite OBJECTS, with NO binary struct
 *  layout, so a byte memcpy has no 1:1 meaning. We transcribe the EFFECT (snapshot/restore
 *  of the state of ALL the sprites) by deep-clone (data = replicated Int16Array → s16 wrap
 *  kept). The real web savestate takes another JS path; these fns are INERT
 *  (no call site), provided for the 1:1 completeness of the sprite.c mirror. */
export function CopyFromSprites(): Array<DecompSprite | undefined> {
  const rt = _rt();
  const out: Array<DecompSprite | undefined> = [];
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = rt.gSprites[i];
    out.push(s === undefined ? undefined : { ...s, data: Int16Array.from(s.data) as unknown as number[] });
  }
  return out;
}
export function CopyToSprites(src: ReadonlyArray<DecompSprite | undefined>): void {
  const rt = _rt();
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = src[i];
    rt.gSprites[i] = s === undefined ? undefined : { ...s, data: Int16Array.from(s.data) as unknown as number[] };
  }
}

/** 1:1-net: creates a sprite from resolved OAM fields (cfg). Low-level M3 primitive
 *  (the decomp passes a `struct SpriteTemplate`; here the tileId/paletteBank/
 *  shape/size are already resolved by the caller or the CreateSprite dispatcher). Extracted
 *  from the harness to its home sprite (E2.3d); `DecompRuntime.CreateSpriteAtOam` delegates to it
 *  (112 call sites). Scans the 1st free OAM slot + gSprites (CreateSpriteAtEnd if fromEnd),
 *  applies CalcCenterToCornerVec, writes into rt.gba.oam[] + rt.gSprites[]. */
export function CreateSpriteAtOam(rt: DecompRuntime, cfg: {
  tileId: number, paletteBank: number, x: number, y: number,
  shape: 0 | 1 | 2, size: 0 | 1 | 2 | 3, priority: number,
  paletteMode?: 0 | 1, affineMode?: 0 | 1 | 2 | 3, affineParamIndex?: number,
  /** 1:1 decomp `CreateSprite` 4th arg. Default 0xFF (= sentinel "behind"). */
  subpriority?: number,
  /** 1:1 decomp `CreateSpriteAtEnd` (sprite.c:513-522): iterates gSprites
   *  + OAM from MAX_SPRITES-1 down to 0 instead of 0 up to MAX_SPRITES-1.
   *  Used by the field-effect sprites (emote !/?/♥, etc.) that must
   *  take the HIGH slots → avoids the collision with the NPCs that take
   *  the LOW slots via `CreateSprite` (= CreateSpriteAtOam by default).
   *  Without this flag, the emote could overwrite slot 1 (= NPC MOM) → sprite
   *  MOM rendered with the emote's shape/size (16x16) = "half of Mom" bug. */
  fromEnd?: boolean,
}): { spriteId: number, oamIndex: number } {
  // Look up a free OAM slot.
  // Bug session 89 fix: before, we tested `!oam.visible` to decide whether a
  // slot was free. BUT an alive sprite with sprite.invisible=true has its
  // oam.visible=false (synced) — the slot is OWNED by that sprite, NOT free.
  // If we re-allocate the slot, we get 2 sprites pointing at the same oamIndex →
  // syncSpritesToOam overwrites the data of the older sprite every frame
  // (last write wins).
  //
  // 1:1 decomp src/sprite.c CreateSprite: allocates the first slot whose
  // sprite.inUse == false (= truly free slot, owning sprite destroyed).
  // We track the slots taken by the alive sprites and allocate a slot
  // that does not appear in this set.
  const takenSlots = new Set<number>();
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = rt.gSprites[i];
    if (s !== undefined && s.inUse) takenSlots.add(s.oamIndex);
  }
  // Session 94 fix: subsprite child OAM slots are ALSO taken — a sprite
  // with a SetSubspriteTables installed allocates N child OAM indices that
  // primary `gSprites.inUse` tracking does NOT cover. Without this, the next
  // CreateSpriteAtOam picks a slot that's shared with a button/frame child
  // OAM → the button child gets stomped (= "RKBO" garbled BACK button,
  // fragmented MAJ button, underscores rendering at wrong y with wrong
  // tile data — naming screen Session 94 root cause).
  //
  // Foundation: reusable by every scene that mixes SetSubspriteTables +
  // plain CreateSpriteAtOam (= party menu cursor, summary screen markings,
  // status condition icons, future PC system, etc.).
  const getChildOams = (globalThis as Record<string, unknown>)._getSubspriteChildOamIndices as (() => Set<number>) | undefined;
  if (getChildOams) {
    for (const idx of getChildOams()) takenSlots.add(idx);
  }
  let oamIndex = -1;
  // 1:1 STRICT decomp sprite.c:502-522:
  //   - CreateSprite       : iterates 0 → MAX_SPRITES-1 (= 1st free slot from the bottom)
  //   - CreateSpriteAtEnd  : iterates MAX_SPRITES-1 → 0 (= 1st free slot from the top)
  // These two fns wrap CreateSpriteAt(index, ...). Our `fromEnd` flag switches
  // the scan order, only for the case where the decomp uses CreateSpriteAtEnd
  // (= field-effect emote/etc. sprites that must take high slots).
  if (cfg.fromEnd) {
    for (let i = 127; i >= 0; i--) {
      if (!takenSlots.has(i)) {
        oamIndex = i;
        break;
      }
    }
  } else {
    for (let i = 0; i < 128; i++) {
      if (!takenSlots.has(i)) {
        oamIndex = i;
        break;
      }
    }
  }
  if (oamIndex === -1) {
    if (!rt._oamExhaustedWarned) {
      console.warn('[DecompRuntime] OAM slots exhausted (further warnings suppressed)');
      rt._oamExhaustedWarned = true;
    }
    return { spriteId: -1, oamIndex: -1 };
  }
  const oam = rt.gba.oam[oamIndex];
  oam.visible = true;
  oam.tileId = cfg.tileId;
  oam.paletteBank = cfg.paletteBank;
  oam.x = cfg.x;
  oam.y = cfg.y;
  oam.shape = cfg.shape;
  oam.size = cfg.size;
  oam.priority = cfg.priority;
  oam.paletteMode = cfg.paletteMode ?? 0;
  oam.affineMode = (cfg.affineMode ?? 0) as 0 | 1 | 2 | 3;
  oam.affineParamIndex = cfg.affineParamIndex ?? 0;
  oam.flipH = false;
  oam.flipV = false;

  // 1:1 decomp src/sprite.c:CreateSpriteAt — CalcCenterToCornerVec
  // applied SYSTEMATICALLY at creation (not only for affine
  // sprites). oam.x = sprite.x + sprite.x2 + centerToCornerVecX (line 354).
  // Without this, the non-affine sprites are rendered with their top-left at
  // (sprite.x, sprite.y) instead of their CENTER.
  // Cf. ground truth VBA-M Birch dump: sprite.x=136 (= 0x88) → oam.x=104,
  // diff = -32 = centerToCornerVecX for shape=square size=64x64.
  const ctcv = CalcCenterToCornerVec(cfg.shape, cfg.size, (cfg.affineMode ?? 0));

  // 1:1 decomp src/sprite.c CreateSprite: gSprites = fixed array
  // MAX_SPRITES(64); allocates the 1st slot with inUse==FALSE (reuses the
  // destroyed sprites), returns MAX_SPRITES if all 64 are taken.
  // BEFORE: nextSpriteId++ MONOTONIC → id≥64 (1) collides with the failure sentinel
  // MAX_SPRITES=64 for callers using `!= MAX_SPRITES` (orphaned bag icon
  // at oam(-16,-16), x2/y2 never set, never destroyed)
  // (2) unbounded gSprites leak. = 4th instance of the monotonic allocator
  // without-reuse pattern (cf. palette/tiles/OAM already fixed).
  let spriteId = -1;
  // 1:1 STRICT decomp sprite.c:502-522: CreateSprite scans 0→63,
  // CreateSpriteAtEnd scans 63→0. The same `fromEnd` flag switches.
  if (cfg.fromEnd) {
    for (let i = 63; i >= 0; i--) {
      const ex = rt.gSprites[i];
      if (ex === undefined || ex.inUse === false) { spriteId = i; break; }
    }
  } else {
    for (let i = 0; i < 64; i++) {
      const ex = rt.gSprites[i];
      if (ex === undefined || ex.inUse === false) { spriteId = i; break; }
    }
  }
  if (spriteId === -1) {
    // 64 slots inUse → 1:1 failure (return MAX_SPRITES). Frees the reserved OAM.
    rt.gba.oam[oamIndex].visible = false;
    if (!rt._oamExhaustedWarned) {
      console.warn('[DecompRuntime] gSprites (64) saturated — CreateSprite=MAX_SPRITES');
      rt._oamExhaustedWarned = true;
    }
    return { spriteId: 64 /* MAX_SPRITES */, oamIndex: -1 };
  }
  if (spriteId >= rt.nextSpriteId) rt.nextSpriteId = spriteId + 1;
  const sprite: DecompSprite = {
    oamIndex, data: new Int16Array(16) as unknown as number[], invisible: false,
    inUse: true,
    x: cfg.x, y: cfg.y, x2: 0, y2: 0,
    hFlip: false, vFlip: false,
    matrixNum: cfg.affineParamIndex ?? 0,
    centerToCornerVecX: ctcv.centerToCornerVecX,
    centerToCornerVecY: ctcv.centerToCornerVecY,
    animEnded: false, affineAnimEnded: false,
    callback: null,
    spriteId, tileBase: 0,
    objMode: 0,
    affineAnimsTableName: null,
    affineAnimNum: 0, affineAnimCmdIndex: 0, affineAnimDelayCounter: 0,
    xScale: 0x100, yScale: 0x100, rotation: 0,
    affineAnimBeginning: false, affineAnimPaused: false,
    shape: cfg.shape, size: cfg.size,
    affineMode: (cfg.affineMode ?? 0) as 0 | 1 | 2 | 3,
    subpriority: cfg.subpriority ?? 0xFF,
    // C1.1 — 1:1 STRICT defaults of the sprite anim fields (sprite.h:209-236).
    animNum: 0, animCmdIndex: 0, animDelayCounter: 0, animLoopCounter: 0,
    animBeginning: true,    // 1:1 decomp: a new sprite starts with BeginAnim
    animPaused: false,
    images: null, anims: null,
    usingSheet: false, sheetTileStart: 0,
    subspriteMode: 'off',
  };
  rt.gSprites[spriteId] = sprite;
  return { spriteId, oamIndex };
}

/** 1:1 decomp `struct SpriteTemplate` (include/sprite.h:96) consumed by `CreateSprite`.
 *  `tileTag`/`paletteTag` = TAGS (u16 in the decomp; ours are strings for the sheets loaded by
 *  tag name — e.g. `'TAG_VERSION'` — or number for the runtime tags — e.g. ball). `oam` = OamData
 *  decoded (numeric shape/size). `images` present ⟺ path `tileTag == TAG_NONE` (inline tiles).
 *  `anims` = AnimCmd[][] table (1:1 `const union AnimCmd *const *`). `affineAnims` = NAME of table
 *  M3 (sprite-affine-extras.ts). `callback` = the function. PHASE E2.B: this is the 1:1 decomp object
 *  toward which the string-catalogue templates converge (cf. plan, settles the debt). */
export interface SpriteTemplate {
  tileTag?: string | number;
  paletteTag?: string | number;
  oam: {
    shape: 0 | 1 | 2; size: 0 | 1 | 2 | 3;
    priority?: number; paletteNum?: number;
    affineMode?: 0 | 1 | 2 | 3; paletteMode?: 0 | 1; objMode?: 0 | 1 | 2;
  };
  images?: ReadonlyArray<{ data: Uint8Array; size: number }> | null;
  anims?: ReadonlyArray<ReadonlyArray<unknown>> | null;
  affineAnims?: string | null;
  callback?: ((sprite: DecompSprite, rt: DecompRuntime) => void) | null;
}

/** 1:1 decomp `u8 CreateSprite(const struct SpriteTemplate *template, s16 x, s16 y, u8 subpriority)`
 *  (sprite.c:502) — PUBLIC no-rt API (decycled from the bridge, Phase G). 3-path router:
 *    • INLINE template (`images` array) or by-TAG (`tileTag` + `oam`) → `_CreateSpriteAtTemplate`.
 *  Injects the runtime via `_rt()` (injected getter, anti-cycle). The by-name path (registry
 *  sprite-system.ts `CreateSpriteFromTemplate`) is REMOVED (decomp-data dissolution): all
 *  templates are direct OBJECTS (intro/title/starter/credits/battle). */
export function CreateSprite(template: any, x: number, y: number, subpriority: number = 0xFF): number {
  const rt = _rt();
  if (template && typeof template === 'object' && Array.isArray(template.images)) {
    return _CreateSpriteAtTemplate(rt, template, x, y, subpriority);
  }
  if (template && typeof template === 'object'
      && (typeof template.tileTag === 'number' || typeof template.tileTag === 'string')
      && template.oam && typeof template.oam === 'object') {
    return _CreateSpriteAtTemplate(rt, template, x, y, subpriority);
  }
  // No more by-name path (registry dissolved): a non-object template = programming error.
  console.warn('[CreateSprite] by-name template not supported (registry dissolved) — pass a SpriteTemplate OBJECT', template);
  return MAX_SPRITES;
}

/** 1:1 decomp `u8 CreateInvisibleSpriteWithCallback(void (*callback)(struct Sprite *))`
 *  (util.c:119-125):
 *  ```c
 *  u8 sprite = CreateSprite(&sInvisibleSpriteTemplate, DISPLAY_WIDTH+8, DISPLAY_HEIGHT+8, 14);
 *  gSprites[sprite].invisible = TRUE; gSprites[sprite].callback = callback; return sprite;
 *  ```
 *  Creates an invisible off-screen "ticker" sprite (renders nothing), ticked every frame by
 *  AnimateSprites (runSpriteCallbacks). Drives SpriteCB_BounceEffect (mon/healthbox bob),
 *  SpriteCB_WaitForBattlerBallReleaseAnim, etc.
 *
 *  HOME = sprite layer: `util.ts:6` explicitly defers this function from util.c here
 *  (coupled to CreateSprite/gSprites). SUBSTRATE ADAPTATION: the decomp does
 *  `CreateSprite(&sInvisibleSpriteTemplate, …)` (dummy template `tileTag=0`); as the
 *  sprite is immediately invisible (no tile displayed), we allocate the slot directly via
 *  `CreateSpriteAtOam` (tileId/paletteBank 0) — which avoids the "sheet tag 0 not loaded"
 *  warning that the `CreateSprite` dispatcher would raise. Consolidated precedent:
 *  the local copy `_CreateInvisibleSpriteWithCallback` in battle_main.ts (same values).
 *  `callback` typed `(sprite: any)`: the battle callbacks use the local structural type
 *  `BattleSprite` (≠ DecompSprite) → type bridge, 1:1 behaviour. */
export function CreateInvisibleSpriteWithCallback(callback: (sprite: any) => void): number {
  const rt = _rt();
  const { spriteId } = CreateSpriteAtOam(rt, {
    tileId: 0, paletteBank: 0,
    x: 248 /* DISPLAY_WIDTH + 8 */, y: 168 /* DISPLAY_HEIGHT + 8 */,
    shape: 0, size: 0, priority: 0, subpriority: 14,
  });
  if (spriteId < 0 || spriteId >= MAX_SPRITES) return -1;
  const s = rt.gSprites[spriteId];
  if (s) {
    s.invisible = true;
    s.callback = callback as DecompSprite['callback'];
  }
  return spriteId;
}

/** 1:1 decomp `CreateSprite` inline/by-tag creator (sprite.c:502+540 merged via
 *  `CreateSpriteAtOam`). Branches on `tileTag`:
 *    • `tileTag == TAG_NONE` (template with `images`) → inline tiles (AllocSpriteTiles + write OBJ VRAM).
 *    • otherwise → sheet already loaded by tag (GetSpriteTileStartByTag + sheetTileStart).
 *  Called by the `CreateSprite` router above + the intro/title auto-callbacks (explicit rt).
 *  Returns the spriteId (MAX_SPRITES = failure). */
export function _CreateSpriteAtTemplate(rt: DecompRuntime, template: SpriteTemplate, x: number, y: number, subpriority: number = 0xFF): number {
  // ── decomp path `tileTag == TAG_NONE`: a sprite without a sheet allocates its own tiles
  //    OBJ VRAM via AllocSpriteTiles (sprite.c:562-575). = ex-`DecompRuntime.CreateSpriteInline`. ──
  if (Array.isArray(template.images)) {
    const img0 = template.images[0];
    const byteSize = img0?.size ?? img0?.data.length ?? 0;
    const tileCount = byteSize >> 5;  // 32 bytes / tile (4bpp)
    // F77 C0-root: first mark the REAL occupants (mons/healthbox created by direct OAM
    // do not mark the bitmap) — otherwise an inline alloc of ≥64 tiles (Role Play/Transform peak)
    // goes first-fit at 0 = overwrites the healthbox zone. Hook set by battle-anim-interpreter.
    ((globalThis as Record<string, unknown>).__markLiveSpriteTiles as (() => void) | undefined)?.();
    const tileStart = AllocSpriteTiles(tileCount);
    if (tileStart < 0) {
      console.warn('[CreateSprite] inline (tileTag==TAG_NONE): AllocSpriteTiles failed (OBJ VRAM saturated)');
      return MAX_SPRITES;  // = 1:1 decomp failure (return MAX_SPRITES)
    }
    if (img0) rt._writeToObjVram(img0.data, tileStart * TILE_SIZE_4BPP);
    // 1:1 decomp sprite.c:615-618 (CreateSpriteAt): if the template carries a
    // paletteTag, oam.paletteNum = IndexOfSpritePaletteTag(tag) — for ALL the
    // paths, including inline tiles (TAG_NONE tileTag). Without this the player icon of the
    // naming screen (CreateObjectGraphicsSprite → images path) rendered with the
    // bank 0 = keyboard UI palette (bug "corrupted sprite, wrong palette").
    let inlinePaletteBank = template.oam.paletteNum ?? 0;
    if (template.paletteTag !== undefined && template.paletteTag !== TAG_NONE) {
      const palIdx = IndexOfSpritePaletteTag(template.paletteTag);
      if (palIdx !== 0xFF) inlinePaletteBank = palIdx;
    }
    const { spriteId } = CreateSpriteAtOam(rt, {
      tileId: tileStart,
      paletteBank: inlinePaletteBank,
      x, y,
      shape: template.oam.shape, size: template.oam.size,
      priority: template.oam.priority ?? 1,
      paletteMode: template.oam.paletteMode ?? 0,
      affineMode: template.oam.affineMode ?? 0,
      subpriority,
    });
    if (spriteId >= 0 && spriteId < MAX_SPRITES) {
      const s = rt.gSprites[spriteId];
      if (s) {
        s.callback = template.callback ?? null;
        s.images = template.images;
        s.anims = template.anims ?? null;
        s.usingSheet = false;
        s.tileBase = tileStart;
      }
    }
    return spriteId;
  }
  // ── decomp path `tileTag != TAG_NONE`: sheet + palette already loaded by TAG (e.g. `LoadBallGfx`
  //    → gBallSpriteSheets/Palettes). Resolves tileNum via GetSpriteTileStartByTag + paletteNum via
  //    IndexOfSpritePaletteTag (sprite.c:577-586). = ex-manual tileTag-path block of the bridge. ──
  const oam = template.oam;
  const tileTag = template.tileTag;
  if (tileTag === undefined) {
    console.warn('[CreateSprite] template without `images` or `tileTag` — unknown path');
    return -1;
  }
  const affineMode = oam.affineMode ?? 0;
  // GetSpriteTileStartByTag/IndexOfSpritePaletteTag accept string|number (PHASE E2.B:
  // the real SpriteTemplates have STRING tags e.g. 'TAG_VERSION'; battle keeps number tags).
  const tileStart = GetSpriteTileStartByTag(tileTag);
  if (tileStart === 0xFFFF) {
    console.warn(`[CreateSprite] sheet tag ${tileTag} not loaded (GetSpriteTileStartByTag=0xFFFF) — LoadXxxGfx required before CreateSprite`);
  }
  const palSlot = (template.paletteTag !== undefined) ? IndexOfSpritePaletteTag(template.paletteTag) : 0xFF;
  // Affine: allocates the OAM matrix BEFORE creation so that CalcCenterToCornerVec
  // (in CreateSpriteAtOam) correctly centers the sprite in AFFINE_DOUBLE/NORMAL.
  let matrixNum = 0;
  if (affineMode !== 0) {
    const m = AllocOamMatrix();
    if (m > 0) matrixNum = m;
  }
  const created = CreateSpriteAtOam(rt, {
    tileId: tileStart === 0xFFFF ? 0 : tileStart,
    paletteBank: palSlot === 0xFF ? 0 : palSlot,
    x, y,
    shape: oam.shape, size: oam.size,
    priority: oam.priority ?? 1,
    paletteMode: oam.paletteMode ?? 0,
    affineMode,
    affineParamIndex: matrixNum,
    subpriority,
  });
  const spriteId = created.spriteId;
  if (spriteId >= 0 && spriteId < MAX_SPRITES) {
    const s = rt.gSprites[spriteId];
    if (s) {
      s.callback = template.callback ?? null;
      s.anims = template.anims ?? null;
      // 1:1 oam.objMode of the template (gOamData_*_ObjBlend/ObjWindow) set on the SPRITE side:
      // syncSpritesToOam rewrites oam.objMode from this field EVERY frame (AUDIT OBJMODE
      // 2026-06-12 — otherwise all the anims with Blend templates rendered opaque).
      s.objMode = oam.objMode ?? 0;
      // Mirror: `template.affineAnims` = the NAME of the registered table (sprite-affine-extras.ts).
      s.affineAnimsTableName = (typeof template.affineAnims === 'string') ? template.affineAnims : null;
      s.usingSheet = true;
      s.tileBase = tileStart === 0xFFFF ? 0 : tileStart;
      // 1:1 decomp `sprite->sheetTileStart = GetSpriteTileStartByTag(tileTag)`: the anim system
      // recomputes every frame `oam.tileNum = sheetTileStart + frame.imageValue` (otherwise the ball is a cube).
      s.sheetTileStart = tileStart === 0xFFFF ? 0 : tileStart;
      if (affineMode !== 0 && matrixNum > 0) {
        s.matrixNum = matrixNum;
        // Starts the affine anim at index 0 (static); the caller switches later
        // (StartSpriteAffineAnim(ball, 4) = the SPIN of the send-out). AllocOamMatrix set the identity.
        if (s.affineAnimsTableName) rt.StartSpriteAffineAnim(spriteId, 0);
      }
    }
  }
  return spriteId;
}

/** 1:1 decomp `static void RunSpriteCallbacks(void)` (sprite.c) — for each slot
 *  inUse, runs its `callback(sprite)`. Snapshot of the sprites present at the start (a
 *  callback may create/destroy during the loop) → identical behaviour via
 *  indexed access. Relocated from the harness (workstream A1); the runtime method delegates. */
export function runSpriteCallbacks(rt: DecompRuntime): void {
  const snapshot: DecompSprite[] = [];
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = rt.gSprites[i];
    if (s !== undefined) snapshot.push(s);
  }
  for (const sprite of snapshot) {
    if (rt.gSprites[sprite.spriteId] !== undefined && sprite.inUse && sprite.callback) {
      sprite.callback(sprite, rt);
    }
  }
}

/** Syncs the sprite fields → gba.oam. 1:1 decomp `BuildOamBuffer` + `UpdateOamCoords`
 *  (sprite.c:339-359):
 *    oam.x = sprite.x + sprite.x2 + sprite.centerToCornerVecX (+ gSpriteCoordOffsetX
 *            if coordOffsetEnabled → follows the camera)
 *  centerToCornerVec = -w/2,-h/2 (×2 if AFFINE_DOUBLE) → (sprite.x,y) = displayed center.
 *  subspriteMode==on → skip primary OAM (the child OAMs render in its place).
 *  affineMode: merge sprite.affineMode | oam.affineMode (the auto-callbacks write
 *  to oam.affineMode, the others to sprite.affineMode); explicit OFF (affineMode==0
 *  + matrixNum==0 = teardown via FreeOamMatrix) → propagates OFF. Relocated (workstream A1). */
export function syncSpritesToOam(rt: DecompRuntime): void {
  for (let i = 0; i < MAX_SPRITES; i++) {
    const sprite = rt.gSprites[i];
    if (sprite === undefined || !sprite.inUse) continue;
    const oam = rt.gba.oam[sprite.oamIndex];
    if (sprite.coordOffsetEnabled) {
      oam.x = sprite.x + sprite.x2 + sprite.centerToCornerVecX + rt.gSpriteCoordOffsetX;
      oam.y = sprite.y + sprite.y2 + sprite.centerToCornerVecY + rt.gSpriteCoordOffsetY;
    } else {
      oam.x = sprite.x + sprite.x2 + sprite.centerToCornerVecX;
      oam.y = sprite.y + sprite.y2 + sprite.centerToCornerVecY;
    }
    oam.visible = !sprite.invisible && sprite.subspriteMode !== 'on';
    // 1:1 decomp: effective OAM flip = sprite.hFlip (MANUAL) XOR flip of the current anim frame.
    oam.flipH = sprite.hFlip !== ((sprite as { animHFlip?: boolean }).animHFlip ?? false);
    oam.flipV = sprite.vFlip !== ((sprite as { animVFlip?: boolean }).animVFlip ?? false);
    oam.affineParamIndex = sprite.matrixNum;
    oam.objMode = sprite.objMode as 0 | 1 | 2;
    oam.subpriority = sprite.subpriority;
    // 1:1 decomp `BuildOamBuffer` copies `sprite->oam` IN FULL (mosaic:1 included,
    // sprite.h). The compositor already does mosaic PER SPRITE (renderOamSpriteNormal:465-466,
    // tested via oam.mosaic) but the bit never arrived → the evolution/contest mon
    // (bit carried by the OAM template) was inert. `sprite.mosaic` optional (the field
    // is not declared on DecompSprite — decomp-runtime.ts edited in parallel; same
    // cast pattern as animHFlip above). Default false = no mosaic.
    oam.mosaic = (sprite as { mosaic?: boolean }).mosaic ?? false;
    // SINGLE source of truth (item 6, affine switch-off consolidation): the C field
    // `sprite->oam.affineMode` = our sprite.affineMode; the OAM is a pure output
    // of the sync, 1:1 decomp BuildOamBuffer which copies sprite->oam IN FULL. (The old
    // merge `sprite | oam` kept the residual shadow OAM winning → any 1:1 switch-off
    // on the sprite side was switched back on — bug paid for: CONDITION submenus overlapping.)
    oam.affineMode = sprite.affineMode;
  }
}

/** HOTFIX 2026-05-09: the auto-extracted SPRITE_ANIMS data store tileNum as a
 *  STRING for unresolved constants (= "VERSION_BANNER_RIGHT_TILEOFFSET").
 *  Resolved via decomp-constants at runtime (without it: every sprite with a named tile
 *  offset shares tileNum=0 → title screen bug "VERSI EMERA" duplicated).
 *  Relocated from the harness (workstream A2); the harness imports it for its 3 other sites. */
export function _resolveTileNum(raw: number | string | undefined): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string') return 0;
  const resolved = resolveDecompConstant(raw);
  return typeof resolved === 'number' ? resolved : 0;
}

/** Converts an anim table of the M3 catalogue (`SPRITE_ANIM_TABLES`/`SPRITE_ANIMS` +
 *  runtime registries `_extraAnimTables`/`_extraAnims`) into `AnimCmd[][]` (= the inline
 *  decomp format `const union AnimCmd *const *anims`). SAME data as the decomp (frames =
 *  ANIMCMD_FRAME(imageValue, duration[, flips]), terminator END/JUMP), re-materialized in
 *  the structure that AnimateSprite/BeginAnim/ContinueAnim consume. CONVERGENCE tool:
 *  migrates the `spriteAnimStates` consumers (legacy state-machine) to `sprite.anims` (1:1).
 *  The `imageValue` = tile offset (sheet model `oam.tileId = sheetTileStart + imageValue`,
 *  same as the legacy `tileBase + tileNum`). Returns null if the table is not found. */
export function resolveAnimTableToAnimCmds(rt: DecompRuntime, animTableName: string): ReadonlyArray<ReadonlyArray<AnimCmd>> | null {
  // EXTRA registry = SINGLE source (sprite-system.ts SPRITE_ANIMS/ANIM_TABLES dissolved: all the
  // consumers — bag/swap-line/mon-front/overworld NPCs — register via registerExtraAnim/Table).
  const animTable = rt._extraAnimTables.get(animTableName);
  if (!animTable) return null;
  const out: AnimCmd[][] = [];
  for (const animName of animTable.anims) {
    const anim = rt._extraAnims.get(animName);
    const cmds: AnimCmd[] = [];
    if (anim) {
      for (const f of anim.frames) {
        cmds.push(ANIMCMD_FRAME(_resolveTileNum(f.tileNum), f.duration, { hFlip: f.hFlip, vFlip: f.vFlip }));
      }
      // 1:1 terminator: JUMP(jumpTo) loops back (walk loop), END holds the last frame.
      if (anim.terminator === 'JUMP') cmds.push(ANIMCMD_JUMP(anim.jumpTo ?? 0));
      else cmds.push(ANIMCMD_END);
    } else {
      cmds.push(ANIMCMD_END);  // anim missing → empty sequence ended (safe skip, = legacy delete).
    }
    out.push(cmds);
  }
  return out;
}

/** 1:1 decomp `sprite->anims = template->anims` + `StartSpriteAnim` (sprite.c:544 + :1346).
 *  CONVERGENCE: attaches the resolved AnimCmd table to the sprite + usingSheet/sheetTileStart
 *  (sheet model) and starts the anim `animIdx`. Replaces `spriteAnimStatesRegister` (legacy) →
 *  the sprite is now ticked by `AnimateSprite` (the decomp inline path = what the live overworld
 *  already does), no longer by the `spriteAnimStates` state-machine. Returns false if the table
 *  is not found (the caller then keeps its legacy path). */
export function setSpriteAnims(rt: DecompRuntime, spriteId: number, animTableName: string, animIdx: number, tileBase: number): boolean {
  const anims = resolveAnimTableToAnimCmds(rt, animTableName);
  if (!anims) return false;
  const s = rt.gSprites[spriteId];
  if (!s) return false;
  s.anims = anims;
  s.usingSheet = true;
  s.sheetTileStart = tileBase;
  // 1:1 StartSpriteAnim: animNum + animBeginning=true + animEnded=false (BeginAnim applies
  // frame 0 at the next AnimateSprite). animCmdIndex/animDelayCounter reset to 0 (creation).
  s.animNum = animIdx;
  s.animBeginning = true;
  s.animEnded = false;
  s.animCmdIndex = 0;
  s.animDelayCounter = 0;
  return true;
}

/** 1:1 decomp tick of the anims of `AnimateSprites` (sprite.c): for each inUse sprite with a
 *  `.anims` table, AnimateSprite (BeginAnim/ContinueAnim + drain ProcessSpriteCopyRequests).
 *  Relocated from the harness (workstream A2). The legacy `spriteAnimStates` state-machine (Map ≠
 *  decomp) was REMOVED (convergence 2026-06-22: bag/intro/title/OW-graphics/swap-line/
 *  mon-front all use `sprite.anims` 1:1 via setSpriteAnims → no consumer left). */
export function tickSpriteAnims(rt: DecompRuntime): void {
  for (let i = 0; i < MAX_SPRITES; i++) {
    const sprite = rt.gSprites[i];
    if (sprite === undefined || !sprite.inUse) continue;
    if (sprite.anims === null) continue;
    AnimateSprite(rt, sprite as never);
  }
  ProcessSpriteCopyRequests(rt);
}

/** 1:1 decomp `void AnimateSprites(void)` (sprite.c:308) — for each inUse slot:
 *  runs its callback, then (if still inUse) AnimateSprite. Called by the non-MainCB2 CB2s
 *  (CB2_MainMenu, NewGame…) that do not go through the tick loop (where
 *  runOneFrame gates the anims via `isMainCB2`). Without it: player-shrink stuck.
 *  Relocated from the harness to its home sprite (E2.3e); the hot-path loop stays in
 *  DecompRuntime (per-frame methods), this wrapper triggers it for these callbacks. */
export function AnimateSprites(): void {
  const r = _rt();
  r.runSpriteCallbacksPublic();   // sprite.callback(sprite) each frame
  r.tickSpriteAnimsPublic();      // frame anims (StartSpriteAnim + duration)
  r.tickAllAffineAnimsPublic();   // affine anims (scale/rotation deltas)
}

/** 1:1 decomp `void BuildOamBuffer(void)` (sprite.c:325) — sync sprite state → OAM
 *  buffer (position/visibility/affine matrix) = AddSpritesToOamBuffer + co. */
export function BuildOamBuffer(): void {
  _rt().syncSpritesToOamPublic();
}

// ─── Globals 1:1 (kernel transpiler) ─────────────────────────────────────────

/** 1:1 decomp `gSprites[MAX_SPRITES + …]` (sprite.c) — lazy proxy to
 *  rt.gSprites: the mirror/transpiled code writes `gSprites[id].x` like the
 *  decomp (via makeStateProxy, anti-cycle: sprite.ts does not import
 *  decomp-globals, injected getter _rt). */
export const gSprites = makeStateProxy<(DecompSprite | undefined)[]>(() => _rt(), 'gSprites');

/** 1:1 decomp `gDummyOamData = DUMMY_OAM_DATA` (sprite.c:101-116, :171). */
export const gDummyOamData = {
  y: 160 /* DISPLAY_HEIGHT */, affineMode: 0, objMode: 0, mosaic: false, bpp: 0,
  shape: 0 /* SPRITE_SHAPE(8x8) */, x: 240 + 64 /* DISPLAY_WIDTH + 64 */, matrixNum: 0,
  size: 0 /* SPRITE_SIZE(8x8) */, tileNum: 0, priority: 3, paletteNum: 0, affineParam: 0,
} as const;

/** 1:1 decomp `gDummySpriteAnimTable[] = { &sDummyAnim }` (sprite.c:173-175) —
 *  a single anim: ANIM_END immediately. */
export const gDummySpriteAnimTable: AnimCmd[][] = [[ANIMCMD_END]];

/** 1:1 decomp `gDummySpriteAffineAnimTable[]` (sprite.c:177-179). Mirror
 *  convention: `template.affineAnims` = NAME of the table registered in
 *  sprite-affine-extras.ts (where the dummy table — one END anim immediately — is
 *  registered). */
export const gDummySpriteAffineAnimTable = 'gDummySpriteAffineAnimTable';
