/**
 * dma3_manager.ts — 1:1 mirror of decomp `src/dma3_manager.c` (software DMA3 queue)
 * + relocation of `IsDma3ManagerBusyWithBgCopy` (decomp `bg.c:440`).
 *
 * ══ ENGINE ADAPTATION (documented) ══════════════════════════════════════════
 * On GBA, `RequestDma3Copy/Fill` push requests into `sDma3Requests`,
 * which `ProcessDma3Requests` (called on VBlank by main.c) drains with REAL
 * hardware DMA (`DmaCopy##bit` on raw VRAM/RAM addresses, cf. include/dma3.h).
 * Our port does NOT model a flat GBA memory space: all the « DMA copies »
 * are done SYNCHRONOUSLY via the runtime abstractions (LoadBgTiles,
 * CpuFill16, async asset loads). => the `sDma3Requests` queue stays
 * STRUCTURALLY EMPTY: nobody pushes a request onto THIS module (the only
 * `RequestDma3Copy` calls in the repo are local `__wireTodo` of other flows, not
 * wired here), so `ProcessDma3Requests` never enters its loop. These
 * functions are transcribed 1:1 for the completeness of the mirror but remain
 * INERT (CLAUDE.md Rule 1: « Inert-but-1:1 > testable-but-improvised »).
 *
 * The ONLY LIVE state = the « bg copies in flight » counter of
 * `IsDma3ManagerBusyWithBgCopy()`. Precedent: this counter lived in
 * `battle_bg.ts:660` (`_bgCopiesInFlight`, incremented by
 * `loadBattleTextboxAndBackground1to1`). It is relocated here (`markBgCopyStarted`/
 * `markBgCopyDone`) — it is the mirror of `bg.c:440 IsDma3ManagerBusyWithBgCopy()`
 * which, on GBA, scans `sDmaBusyBitfield` to know whether BG copies (queued
 * via LoadBgTiles→RequestDma3Copy with a tracking bit) are still in flight. Here,
 * these BG copies = the ASYNC tiles/tilemap/palette loads of the battle
 * boot; the counter tracks them so that the `!IsDma3ManagerBusyWithBgCopy()` gate
 * (case 0 of CB2_HandleStartBattle, etc.) waits for their end.
 * ════════════════════════════════════════════════════════════════════════════
 */

// 1:1 decomp dma3_manager.c:4 — #define MAX_DMA_REQUESTS 128
const MAX_DMA_REQUESTS = 128;

// 1:1 decomp dma3_manager.c:6-9 — request modes.
const DMA_REQUEST_COPY32 = 1;
const DMA_REQUEST_FILL32 = 2;
const DMA_REQUEST_COPY16 = 3;
const DMA_REQUEST_FILL16 = 4;

// 1:1 decomp dma3_manager.c:11-18 — struct Dma3Request.
// Pointer→view adaptation: `const u8 *src` / `u8 *dest` → `Uint8Array | null`
// (the port's standard for u8*, cf. pokemon_storage_system.ts « u8[N] → Uint8Array »).
// NULL → null.
interface Dma3Request {
  src: Uint8Array | null;
  dest: Uint8Array | null;
  size: number;   // u16
  mode: number;   // u16
  value: number;  // u32
}

// 1:1 decomp dma3_manager.c:20 — static struct Dma3Request sDma3Requests[MAX_DMA_REQUESTS].
const sDma3Requests: Dma3Request[] = Array.from({ length: MAX_DMA_REQUESTS }, () => ({
  src: null, dest: null, size: 0, mode: 0, value: 0,
}));

// 1:1 decomp dma3_manager.c:22-23.
let sDma3ManagerLocked = false;  // vbool8
let sDma3RequestCursor = 0;      // u8

// ─── DMA primitives (include/dma3.h:26-47) ──────────────────────────────────
// Macros `Dma3CopyLarge16_/32_` / `Dma3FillLarge16_/32_` = hardware DMA in blocks
// of MAX_DMA_BLOCK_SIZE. Adaptation: typed-array copy/fill (src/dest =
// Uint8Array views). INERT (empty queue) — transcribed for the completeness of the
// mirror of `ProcessDma3Requests`. `size` is in BYTES in both variants
// (the 16/32 width = just the DMA transfer width, no effect on the
// bytes copied); only `Dma3FillLarge*` distinguishes the width from the value.
function Dma3CopyLarge16_(src: Uint8Array | null, dest: Uint8Array | null, size: number): void {
  if (!src || !dest) return;
  dest.set(src.subarray(0, size));
}
function Dma3CopyLarge32_(src: Uint8Array | null, dest: Uint8Array | null, size: number): void {
  if (!src || !dest) return;
  dest.set(src.subarray(0, size));
}
function Dma3FillLarge16_(value: number, dest: Uint8Array | null, size: number): void {
  if (!dest) return;
  const lo = value & 0xFF, hi = (value >> 8) & 0xFF;
  for (let i = 0; i < size; i++) dest[i] = (i & 1) ? hi : lo;
}
function Dma3FillLarge32_(value: number, dest: Uint8Array | null, size: number): void {
  if (!dest) return;
  for (let i = 0; i < size; i++) dest[i] = (value >>> (8 * (i & 3))) & 0xFF;
}

// 1:1 decomp dma3_manager.c:58 — `*(u8 *)REG_ADDR_VCOUNT`. VCOUNT (current
// scanline) is NOT emulated by the port (cf. decomp-runtime.ts:945: DISPSTAT/
// VCOUNT = HW not emulated) → read as 0. The vblank guard below is therefore
// never passed; anyway the loop never enters (empty queue).
function readVCount(): number { return 0; }

// 1:1 decomp dma3_manager.c:25-40.
export function ClearDma3Requests(): void {
  let i: number;

  sDma3ManagerLocked = true;
  sDma3RequestCursor = 0;

  for (i = 0; i < MAX_DMA_REQUESTS; i++) {
    sDma3Requests[i].size = 0;
    sDma3Requests[i].src = null;
    sDma3Requests[i].dest = null;
  }

  sDma3ManagerLocked = false;
}

// 1:1 decomp dma3_manager.c:42-96 — INERT (structurally empty queue, cf. header).
export function ProcessDma3Requests(): void {
  let bytesTransferred: number;

  if (sDma3ManagerLocked)
    return;

  bytesTransferred = 0;

  // as long as there are DMA requests to process (unless size or vblank is an issue), do not exit
  while (sDma3Requests[sDma3RequestCursor].size !== 0) {
    bytesTransferred += sDma3Requests[sDma3RequestCursor].size;

    if (bytesTransferred > 40 * 1024)
      return; // don't transfer more than 40 KiB
    if (readVCount() > 224)
      return; // we're about to leave vblank, stop

    switch (sDma3Requests[sDma3RequestCursor].mode) {
      case DMA_REQUEST_COPY32: // regular 32-bit copy
        Dma3CopyLarge32_(sDma3Requests[sDma3RequestCursor].src,
                         sDma3Requests[sDma3RequestCursor].dest,
                         sDma3Requests[sDma3RequestCursor].size);
        break;
      case DMA_REQUEST_FILL32: // repeat a single 32-bit value across RAM
        Dma3FillLarge32_(sDma3Requests[sDma3RequestCursor].value,
                         sDma3Requests[sDma3RequestCursor].dest,
                         sDma3Requests[sDma3RequestCursor].size);
        break;
      case DMA_REQUEST_COPY16:    // regular 16-bit copy
        Dma3CopyLarge16_(sDma3Requests[sDma3RequestCursor].src,
                         sDma3Requests[sDma3RequestCursor].dest,
                         sDma3Requests[sDma3RequestCursor].size);
        break;
      case DMA_REQUEST_FILL16: // repeat a single 16-bit value across RAM
        Dma3FillLarge16_(sDma3Requests[sDma3RequestCursor].value,
                         sDma3Requests[sDma3RequestCursor].dest,
                         sDma3Requests[sDma3RequestCursor].size);
        break;
    }

    // Free the request
    sDma3Requests[sDma3RequestCursor].src = null;
    sDma3Requests[sDma3RequestCursor].dest = null;
    sDma3Requests[sDma3RequestCursor].size = 0;
    sDma3Requests[sDma3RequestCursor].mode = 0;
    sDma3Requests[sDma3RequestCursor].value = 0;
    sDma3RequestCursor++;

    if (sDma3RequestCursor >= MAX_DMA_REQUESTS) // loop back to the first DMA request
      sDma3RequestCursor = 0;
  }
}

// 1:1 decomp dma3_manager.c:98-128.
export function RequestDma3Copy(src: Uint8Array | null, dest: Uint8Array | null, size: number, mode: number): number {
  let cursor: number;
  let i = 0;

  sDma3ManagerLocked = true;
  cursor = sDma3RequestCursor;

  while (i < MAX_DMA_REQUESTS) {
    if (sDma3Requests[cursor].size === 0) { // an empty request was found.
      sDma3Requests[cursor].src = src;
      sDma3Requests[cursor].dest = dest;
      sDma3Requests[cursor].size = size;

      if (mode === 1)
        sDma3Requests[cursor].mode = DMA_REQUEST_COPY32;
      else
        sDma3Requests[cursor].mode = DMA_REQUEST_COPY16;

      sDma3ManagerLocked = false;
      return cursor;
    }
    if (++cursor >= MAX_DMA_REQUESTS) // loop back to start.
      cursor = 0;
    i++;
  }
  sDma3ManagerLocked = false;
  return -1;  // no free DMA request was found
}

// 1:1 decomp dma3_manager.c:130-161.
export function RequestDma3Fill(value: number, dest: Uint8Array | null, size: number, mode: number): number {
  let cursor: number;
  let i = 0;

  cursor = sDma3RequestCursor;
  sDma3ManagerLocked = true;

  while (i < MAX_DMA_REQUESTS) {
    if (sDma3Requests[cursor].size === 0) { // an empty request was found.
      sDma3Requests[cursor].dest = dest;
      sDma3Requests[cursor].size = size;
      sDma3Requests[cursor].mode = mode;
      sDma3Requests[cursor].value = value;

      if (mode === 1)
        sDma3Requests[cursor].mode = DMA_REQUEST_FILL32;
      else
        sDma3Requests[cursor].mode = DMA_REQUEST_FILL16;

      sDma3ManagerLocked = false;
      return cursor;
    }
    if (++cursor >= MAX_DMA_REQUESTS) // loop back to start.
      cursor = 0;
    i++;
  }
  sDma3ManagerLocked = false;
  return -1;  // no free DMA request was found
}

// 1:1 decomp dma3_manager.c:163-183.
export function CheckForSpaceForDma3Request(index: number): number {
  let i = 0;

  if (index === -1) { // check if all requests are free
    while (i < MAX_DMA_REQUESTS) {
      if (sDma3Requests[i].size !== 0)
        return -1;
      i++;
    }
    return 0;
  } else { // check the specified request
    if (sDma3Requests[index].size !== 0)
      return -1;
    return 0;
  }
}

// ─── « bg copies in flight » counter (relocated from battle_bg.ts:660) ───
// = the module's only LIVE state, mirror of `bg.c:440 IsDma3ManagerBusyWithBgCopy`
// (see header). Adaptation: our « BG copies » = async loads, tracked by
// a counter instead of the hardware `sDmaBusyBitfield`.
let sBgCopiesInFlight = 0;

/** Engine adaptation: an async BG copy starts. Precedent: `_bgCopiesInFlight++`
 *  (battle_bg.ts:645, in loadBattleTextboxAndBackground1to1). */
export function markBgCopyStarted(): void { sBgCopiesInFlight++; }

/** Engine adaptation: an async BG copy ends (finally). Precedent:
 *  `_bgCopiesInFlight--` (battle_bg.ts:651). */
export function markBgCopyDone(): void { sBgCopiesInFlight--; }

/** 1:1 decomp `bool8 IsDma3ManagerBusyWithBgCopy(void)` (bg.c:440-462).
 *  On GBA: scans `sDmaBusyBitfield` (bits set by the BG copies queued via
 *  RequestDma3Copy) and returns TRUE as long as a BG request has not found
 *  a free slot (= copy still in flight). ADAPTATION: the port does its BG copies
 *  async; `sBgCopiesInFlight` stands in for the bitfield (TRUE as long as at least
 *  one async copy has not ended). */
export function IsDma3ManagerBusyWithBgCopy(): boolean { return sBgCopiesInFlight > 0; }
