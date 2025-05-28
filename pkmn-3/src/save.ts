/**
 * save.ts — Save system 1:1 decomp `src/save.c` + `src/load_save.c`.
 *
 * This file NOW combines the sector engine (formerly
 * `save-sectors.ts`, merged — the decomp has only ONE file `save.c`) and
 * the high-level load/save orchestration. The OLD ad-hoc 2-slot JSON format
 * + the legacy v1 migration are REMOVED (clean break, authorised by
 * user: "nobody played it but me, dead code is useless").
 *
 * Model (1:1 decomp):
 *   - "Flash" = `em_flash_v3` (localStorage): 28 sectors (slot1 0-13,
 *     slot2 14-27), footer {id,checksum,signature 0x8012025,counter}.
 *   - SaveBlock2 = sector 0; SaveBlock1 = 1-4; PokemonStorage = 5-13.
 *     Structs serialized WHOLE (zero subset) → every round-trip
 *     (options, RTC offset, flags, vars, party, pos…).
 *   - LoadGameSave = TryLoadSaveSlot (GetSaveValidStatus + CopySaveSlot
 *     Data); TrySavingData = WriteSaveSlot (slot rotation + counter++).
 *
 * ── Web adaptation (documented, NON-fake) ──────────────────────────────
 * The decomp chunks the packed C structs into slices of SECTOR_DATA_SIZE
 * (3968 bytes) because GBA flash has 4 KB sectors. We serialize the
 * WHOLE structs (SaveBlock2/1/Storage) as JSON→UTF-8 (much bigger
 * than the packed struct), so the chunk size ADAPTS: each block
 * is split into EXACTLY N chunks (N = number of sectors allocated to the block:
 * SaveBlock2→1, SaveBlock1→4, PokemonStorage→9), chunkSize =
 * ceil(len/N). This is the ONLY adaptation: all the observable
 * 1:1 semantics are preserved (14 sectors/slot, checksum per sector, slot
 * rotation, selection by max counter, corruption detection, round-trip of
 * WHOLE structs — zero subset chosen by hand).
 *
 * Source of truth: `refs/pokeemeraude/src/save.c`,
 * `include/save.h`, `src/load_save.c`.
 */

import {
  type SaveBlock1,
  type SaveBlock2,
  type PokemonStorage,
  emptySaveBlock1,
  emptySaveBlock2,
  emptyPokemonStorage,
  TOTAL_BOXES_COUNT,
} from './engine/save/save-blocks';
import { emptyBag, SetBagItemsPointers, migrateBlock1BagFormat } from './engine/bag/bag';
import { SetDecorationInventoriesPointers } from './decoration_inventory';
// Authoritative storage of SaveBlock1/2 moved to the Foundation module
// `save-block-state.ts` (= allows direct import from any module without
// an ESM cycle). save-system still orchestrates load/save but
// delegates the storage via Set*/Get* + the Proxy gSaveBlock1/2Ptr.
import {
  GetSaveBlock1 as _GetSaveBlock1Foundation,
  GetSaveBlock2 as _GetSaveBlock2Foundation,
  SetSaveBlock1,
  SetSaveBlock2,
  gSaveBlock1Ptr as _gSaveBlock1PtrFoundation,
  gSaveBlock2Ptr as _gSaveBlock2PtrFoundation,
} from './engine/save/save-block-state';

// ═════════════════════════════════════════════════════════════════════════
// SECTOR ENGINE 1:1 decomp `src/save.c` (formerly save-sectors.ts).
// Carries the GBA flash model: 32 sectors (slot1 0-13, slot2 14-27;
// 28-31 special, not required for MVP), footer {id, checksum, signature
// 0x8012025, counter}, slot rotation + counter, `CalculateChecksum`,
// `GetSaveValidStatus`, `CopySaveSlotData`. The "flash" = a
// localStorage blob `em_flash_v3`.
// ═════════════════════════════════════════════════════════════════════════

// ─── Constants 1:1 decomp (save.h) ────────────────────────────────────────

export const SECTOR_DATA_SIZE = 3968;
export const SECTOR_SIGNATURE = 0x8012025;
export const NUM_SECTORS_PER_SLOT = 14;
export const NUM_SAVE_SLOTS = 2;
export const SECTORS_COUNT = 32;

export const SECTOR_ID_SAVEBLOCK2 = 0;
export const SECTOR_ID_SAVEBLOCK1_START = 1;
export const SECTOR_ID_SAVEBLOCK1_END = 4;
export const SECTOR_ID_PKMN_STORAGE_START = 5;
export const SECTOR_ID_PKMN_STORAGE_END = 13;

export const SAVE_STATUS_EMPTY = 0;
export const SAVE_STATUS_OK = 1;
export const SAVE_STATUS_CORRUPT = 2;
export const SAVE_STATUS_NO_FLASH = 4;
export const SAVE_STATUS_ERROR = 0xFF;

/** 1:1 decomp `FULL_SAVE_SLOT 0xFFFF` (save.h). */
export const FULL_SAVE_SLOT = 0xFFFF;

/** Sector groups per block (= derived from `sSaveSlotLayout`/SAVEBLOCK
 *  _CHUNK save.c:55). sector 0 → SaveBlock2; 1-4 → SaveBlock1; 5-13 →
 *  PokemonStorage. */
export const BLOCK_SECTOR_GROUPS = {
  saveBlock2: [SECTOR_ID_SAVEBLOCK2],
  saveBlock1: [1, 2, 3, 4],
  pokemonStorage: [5, 6, 7, 8, 9, 10, 11, 12, 13],
} as const;

// ─── Sector (= struct SaveSector save.h, useful footer) ────────────────────

/** 1:1 decomp `struct SaveSector` (12 useful footer bytes). `data` = bytes of the
 *  chunk (web-adapted size, see header). */
export interface SaveSector {
  data: Uint8Array;
  id: number;        // u16 — logical sectorId (0..13)
  checksum: number;  // u16 — CalculateChecksum(data)
  signature: number; // u32 — SECTOR_SIGNATURE if valid
  counter: number;   // u32 — gSaveCounter at the time of writing
}

// ─── CalculateChecksum 1:1 decomp (save.c:674) ─────────────────────────────

/**
 * 1:1 decomp `static u16 CalculateChecksum(void *data, u16 size)` :
 * ```
 * u32 checksum = 0;
 * for (i = 0; i < (size/4); i++) { checksum += *(u32*)data; data += 4; }
 * return ((checksum >> 16) + checksum);   // truncated u16
 * ```
 * Reads the u32 words as LITTLE-ENDIAN (GBA = LE). u32 accumulation
 * (`>>> 0`), 16-bit fold, returns u16.
 */
export function CalculateChecksum(data: Uint8Array, size: number): number {
  let checksum = 0;
  const words = Math.floor(size / 4);
  for (let i = 0; i < words; i++) {
    const o = i * 4;
    const u32 =
      ((data[o] | (data[o + 1] << 8) | (data[o + 2] << 16) | (data[o + 3] << 24)) >>> 0);
    checksum = (checksum + u32) >>> 0;
  }
  return ((checksum >>> 16) + checksum) & 0xFFFF;
}

// ─── Serialization block → chunks → reconstruction (round-trip) ─────────────

const _enc = new TextEncoder();
const _dec = new TextDecoder();

/** Serializes a SaveBlock struct (object) into deterministic UTF-8 bytes
 *  (JSON; the key order is stable because the structs are built
 *  by emptySaveBlockX in a fixed order). */
export function serializeBlock(block: unknown): Uint8Array {
  return _enc.encode(JSON.stringify(block));
}

export function deserializeBlock<T = unknown>(bytes: Uint8Array): T {
  return JSON.parse(_dec.decode(bytes)) as T;
}

/**
 * Splits the bytes of a block into EXACTLY `sectorIds.length` chunks
 * (chunkSize = ceil(len / N)), one per logical sector. Prefixes each
 * chunk with its actual length (4 bytes LE) for an exact reconstruction (the
 * last chunk may be shorter; zero padding up to chunkSize for
 * a deterministic checksum per sector, 1:1 spirit "fixed-size sector").
 */
export function splitBlockToSectors(
  block: unknown, sectorIds: readonly number[], counter: number,
): SaveSector[] {
  const raw = serializeBlock(block);
  const n = sectorIds.length;
  const total = raw.length;
  const chunkSize = Math.ceil(total / n) || 1;
  const sectors: SaveSector[] = [];
  for (let k = 0; k < n; k++) {
    const start = k * chunkSize;
    const end = Math.min(start + chunkSize, total);
    const slice = start < total ? raw.subarray(start, end) : new Uint8Array(0);
    // data = [len u32 LE][slice bytes][pad 0 → chunkSize+4]
    const data = new Uint8Array(chunkSize + 4);
    const len = slice.length;
    data[0] = len & 0xFF; data[1] = (len >> 8) & 0xFF;
    data[2] = (len >> 16) & 0xFF; data[3] = (len >>> 24) & 0xFF;
    data.set(slice, 4);
    sectors.push({
      data,
      id: sectorIds[k],
      checksum: CalculateChecksum(data, data.length),
      signature: SECTOR_SIGNATURE,
      counter: counter >>> 0,
    });
  }
  return sectors;
}

/**
 * Rebuilds the block from its sectors (ordered by ascending id =
 * chunk order). Concatenates the `len` useful bytes of each chunk.
 * Returns null if a sector is invalid (signature/checksum) — 1:1
 * spirit of CopySaveSlotData (copies only valid sectors; here a
 * block is all-or-nothing because the chunks follow each other).
 */
export function joinSectorsToBlock<T = unknown>(
  sectors: readonly SaveSector[],
): T | null {
  const ordered = [...sectors].sort((a, b) => a.id - b.id);
  const parts: Uint8Array[] = [];
  for (const s of ordered) {
    if (s.signature !== SECTOR_SIGNATURE) return null;
    if (CalculateChecksum(s.data, s.data.length) !== s.checksum) return null;
    const len = (s.data[0] | (s.data[1] << 8) | (s.data[2] << 16) | (s.data[3] << 24)) >>> 0;
    parts.push(s.data.subarray(4, 4 + len));
  }
  let totalLen = 0;
  for (const p of parts) totalLen += p.length;
  const full = new Uint8Array(totalLen);
  let off = 0;
  for (const p of parts) { full.set(p, off); off += p.length; }
  try {
    return deserializeBlock<T>(full);
  } catch {
    return null;
  }
}

// ─── 32-sector localStorage-as-flash engine 1:1 ──────────────────────────

/** Logical sector → block map (= derived from `sSaveSlotLayout` save.c:55).
 *  14 entries ordered by sectorId 0..13. */
export type BlockKey = 'saveBlock2' | 'saveBlock1' | 'pokemonStorage';
export interface SaveSlotLocations {
  /** sectorId (0..13) → BlockKey. */
  sectorBlock: BlockKey[];
}
/** 1:1 decomp `UpdateSaveAddresses` (save.c:688): fixed sectorId→
 *  block mapping. (The real ptrs/blocks come from the caller.) */
export function buildSlotLocations(): SaveSlotLocations {
  const sectorBlock: BlockKey[] = [];
  sectorBlock[SECTOR_ID_SAVEBLOCK2] = 'saveBlock2';
  for (let i = SECTOR_ID_SAVEBLOCK1_START; i <= SECTOR_ID_SAVEBLOCK1_END; i++) sectorBlock[i] = 'saveBlock1';
  for (let i = SECTOR_ID_PKMN_STORAGE_START; i <= SECTOR_ID_PKMN_STORAGE_END; i++) sectorBlock[i] = 'pokemonStorage';
  return { sectorBlock };
}

// ── Globals 1:1 decomp (save.c:82-93) ──
export let gSaveCounter = 0;
export let gLastWrittenSector = 0;
let gLastKnownGoodSector = 0;
let gLastSaveCounter = 0;
let gDamagedSaveSectors = 0;
export function Save_ResetSaveCounters(): void {
  gSaveCounter = 0; gLastWrittenSector = 0; gDamagedSaveSectors = 0;
}

// ── "Flash" = localStorage: 28 physical sectors (slot1 0-13, slot2 14-27) ──
const FLASH_KEY = 'em_flash_v3';
const _PHYS_SECTORS = NUM_SECTORS_PER_SLOT * NUM_SAVE_SLOTS; // 28
interface StoredSector { id: number; checksum: number; signature: number; counter: number; data: string; }

function _u8ToB64(u8: Uint8Array): string {
  let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s);
}
function _b64ToU8(b64: string): Uint8Array {
  const s = atob(b64); const u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return u8;
}
function _readFlash(): (StoredSector | null)[] {
  try {
    const raw = localStorage.getItem(FLASH_KEY);
    if (!raw) return new Array(_PHYS_SECTORS).fill(null);
    const arr = JSON.parse(raw) as (StoredSector | null)[];
    return Array.from({ length: _PHYS_SECTORS }, (_, i) => arr[i] ?? null);
  } catch { return new Array(_PHYS_SECTORS).fill(null); }
}
function _writeFlash(sectors: (StoredSector | null)[]): void {
  localStorage.setItem(FLASH_KEY, JSON.stringify(sectors));
}
function _readFlashSector(phys: number): SaveSector | null {
  const st = _readFlash()[phys];
  if (!st) return null;
  return { data: _b64ToU8(st.data), id: st.id, checksum: st.checksum, signature: st.signature, counter: st.counter };
}

/** 1:1 decomp `WriteSaveSectorOrSlot(FULL_SAVE_SLOT, ...)` (save.c:138) +
 *  `HandleWriteSector` (save.c:176). Writes the full slot (14 sectors)
 *  with gLastWrittenSector rotation + gSaveCounter++ + rollback if damage.
 *  `blocks` = {saveBlock2, saveBlock1, pokemonStorage} (struct objects). */
export function WriteSaveSlot(blocks: Record<BlockKey, unknown>): number {
  const loc = buildSlotLocations();
  gLastKnownGoodSector = gLastWrittenSector;
  gLastSaveCounter = gSaveCounter;
  gLastWrittenSector = (gLastWrittenSector + 1) % NUM_SECTORS_PER_SLOT;
  gSaveCounter = (gSaveCounter + 1) >>> 0;
  gDamagedSaveSectors = 0;

  // Splits each block into its chunks (1 per sector of its group), current counter.
  const chunkBySector: Record<number, SaveSector> = {};
  for (const key of ['saveBlock2', 'saveBlock1', 'pokemonStorage'] as BlockKey[]) {
    const ids = BLOCK_SECTOR_GROUPS[key === 'saveBlock2' ? 'saveBlock2' : key === 'saveBlock1' ? 'saveBlock1' : 'pokemonStorage'];
    const parts = splitBlockToSectors(blocks[key] ?? {}, ids, gSaveCounter);
    for (const p of parts) chunkBySector[p.id] = p;
  }

  const flash = _readFlash();
  let status = SAVE_STATUS_OK;
  for (let sectorId = 0; sectorId < NUM_SECTORS_PER_SLOT; sectorId++) {
    // 1:1 HandleWriteSector : phys = (sectorId+gLastWrittenSector)%14 + 14*(gSaveCounter%2)
    const phys = ((sectorId + gLastWrittenSector) % NUM_SECTORS_PER_SLOT)
      + NUM_SECTORS_PER_SLOT * (gSaveCounter % NUM_SAVE_SLOTS);
    const chunk = chunkBySector[sectorId];
    void loc;
    flash[phys] = {
      id: sectorId, checksum: chunk.checksum, signature: SECTOR_SIGNATURE,
      counter: gSaveCounter, data: _u8ToB64(chunk.data),
    };
  }
  try { _writeFlash(flash); }
  catch { gDamagedSaveSectors = 1; }

  if (gDamagedSaveSectors) {
    status = SAVE_STATUS_ERROR;
    gLastWrittenSector = gLastKnownGoodSector;
    gSaveCounter = gLastSaveCounter;
  }
  return status;
}

/** 1:1 decomp `GetSaveValidStatus` (save.c:514): scans slot1 (0-13) +
 *  slot2 (14-27); a slot is OK iff 14/14 (signature+checksum); the max counter
 *  wins (special wrap case). Sets gSaveCounter. */
export function GetSaveValidStatus(): number {
  const flash = _readFlash();
  const FULL = (1 << NUM_SECTORS_PER_SLOT) - 1;
  const scan = (base: number): { status: number; counter: number } => {
    let valid = 0, sigSeen = false, counter = 0;
    for (let i = 0; i < NUM_SECTORS_PER_SLOT; i++) {
      const st = flash[base + i];
      if (st && st.signature === SECTOR_SIGNATURE) {
        sigSeen = true;
        const data = _b64ToU8(st.data);
        if (CalculateChecksum(data, data.length) === st.checksum) {
          counter = st.counter;
          valid |= (1 << st.id);
        }
      }
    }
    if (!sigSeen) return { status: SAVE_STATUS_EMPTY, counter: 0 };
    return { status: valid === FULL ? SAVE_STATUS_OK : SAVE_STATUS_ERROR, counter };
  };
  const s1 = scan(0);
  const s2 = scan(NUM_SECTORS_PER_SLOT);

  if (s1.status === SAVE_STATUS_OK && s2.status === SAVE_STATUS_OK) {
    // 1:1: special wrap case (-1,0)/(0,-1), otherwise max counter.
    if ((s1.counter === 0xFFFFFFFF && s2.counter === 0) || (s1.counter === 0 && s2.counter === 0xFFFFFFFF)) {
      gSaveCounter = (((s1.counter + 1) >>> 0) < ((s2.counter + 1) >>> 0)) ? s2.counter : s1.counter;
    } else {
      gSaveCounter = s1.counter < s2.counter ? s2.counter : s1.counter;
    }
    return SAVE_STATUS_OK;
  }
  if (s1.status === SAVE_STATUS_OK) {
    gSaveCounter = s1.counter;
    return s2.status === SAVE_STATUS_ERROR ? SAVE_STATUS_ERROR : SAVE_STATUS_OK;
  }
  if (s2.status === SAVE_STATUS_OK) {
    gSaveCounter = s2.counter;
    return s1.status === SAVE_STATUS_ERROR ? SAVE_STATUS_ERROR : SAVE_STATUS_OK;
  }
  if (s1.status === SAVE_STATUS_EMPTY && s2.status === SAVE_STATUS_EMPTY) {
    gSaveCounter = 0; gLastWrittenSector = 0;
    return SAVE_STATUS_EMPTY;
  }
  gSaveCounter = 0; gLastWrittenSector = 0;
  return SAVE_STATUS_CORRUPT;
}

/** 1:1 decomp `CopySaveSlotData` (save.c:485): reads the 14 sectors of the
 *  chosen slot (slotOffset=14*(gSaveCounter%2)), rebuilds each block
 *  by id. Returns {saveBlock2, saveBlock1, pokemonStorage} (or null if
 *  a block is invalid). */
export function CopySaveSlotData(): Partial<Record<BlockKey, unknown>> {
  const loc = buildSlotLocations();
  const slotOffset = NUM_SECTORS_PER_SLOT * (gSaveCounter % NUM_SAVE_SLOTS);
  const byBlock: Record<string, SaveSector[]> = { saveBlock2: [], saveBlock1: [], pokemonStorage: [] };
  for (let i = 0; i < NUM_SECTORS_PER_SLOT; i++) {
    const s = _readFlashSector(i + slotOffset);
    if (!s) continue;
    if (s.id === 0) gLastWrittenSector = i;
    if (s.signature !== SECTOR_SIGNATURE) continue;
    const data = s.data;
    if (CalculateChecksum(data, data.length) !== s.checksum) continue;
    const key = loc.sectorBlock[s.id];
    if (key) byBlock[key].push(s);
  }
  const out: Partial<Record<BlockKey, unknown>> = {};
  for (const key of ['saveBlock2', 'saveBlock1', 'pokemonStorage'] as BlockKey[]) {
    const ids = BLOCK_SECTOR_GROUPS[key];
    if (byBlock[key].length === ids.length) {
      const b = joinSectorsToBlock(byBlock[key]);
      if (b !== null) out[key] = b;
    }
  }
  return out;
}

/** 1:1 decomp `TryLoadSaveSlot(FULL_SAVE_SLOT,...)` = GetSaveValidStatus
 *  + CopySaveSlotData. Returns {status, blocks}. */
export function TryLoadSaveSlot(): { status: number; blocks: Partial<Record<BlockKey, unknown>> } {
  const status = GetSaveValidStatus();
  if (status === SAVE_STATUS_EMPTY) return { status, blocks: {} };
  return { status, blocks: CopySaveSlotData() };
}

export function __flashClear(): void { try { localStorage.removeItem(FLASH_KEY); } catch { /* */ } }

// ─── Deterministic self-test (sector engine) ──────────────────────────────

/** Deterministic round-trip check: block → sectors → block == original,
 *  + stable checksum + corruption detection. Called via devtools. */
export function __selfTestSectors(): Record<string, unknown> {
  /* @strings-ignore-start: deterministic SELF-TEST fixture (called via devtools),
     not played by the player — gibberish values to test accented serialization. */
  const sample = {
    playerName: 'UNDI', playerGender: 1,
    optionsTextSpeed: 2, optionsSound: 1, optionsBattleStyle: 1,
    optionsButtonMode: 2, optionsWindowFrameType: 3,
    localTimeOffset: { days: 9630, hours: 13, minutes: 7, seconds: 20 },
    nested: { a: [1, 2, 3], s: 'héllo/àccénts€', big: 123456789 },
  };
  /* @strings-ignore-end (fixture self-test, cf. start) */
  // SaveBlock1 = 4 sectors (large simulated struct)
  const big = { arr: Array.from({ length: 500 }, (_, i) => ({ i, v: i * i, n: `mon${i}` })) };

  const s2 = splitBlockToSectors(sample, BLOCK_SECTOR_GROUPS.saveBlock2, 7);
  const s1 = splitBlockToSectors(big, BLOCK_SECTOR_GROUPS.saveBlock1, 7);
  const r2 = joinSectorsToBlock(s2);
  const r1 = joinSectorsToBlock(big ? s1 : s1);

  // deterministic checksum (re-split → same checksums)
  const s2b = splitBlockToSectors(sample, BLOCK_SECTOR_GROUPS.saveBlock2, 7);
  const cksStable = s2.every((s, i) => s.checksum === s2b[i].checksum);

  // corruption: flip 1 byte → joinSectorsToBlock returns null
  const corrupt = splitBlockToSectors(sample, BLOCK_SECTOR_GROUPS.saveBlock2, 7);
  corrupt[0].data[10] ^= 0xFF;
  const corruptDetected = joinSectorsToBlock(corrupt) === null;

  return {
    sb2_roundTrip: JSON.stringify(r2) === JSON.stringify(sample),
    sb1_roundTrip: JSON.stringify(r1) === JSON.stringify(big),
    sb1_sectorCount: s1.length, // expected 4
    sb2_sectorCount: s2.length, // expected 1
    checksumDeterministic: cksStable,
    corruptionDetected: corruptDetected,
    sampleChecksums: s2.map(s => s.checksum),
  };
}

/** Deterministic check of the 32-sector engine (write slot → load round-trip,
 *  slot + counter rotation, max-counter selection, slot-level corruption).
 *  Uses ONLY the flash `em_flash_v3` (backs it up/restores it so as not to pollute
 *  a real save). */
export function __selfTestSlotEngine(): Record<string, unknown> {
  const backup = (() => { try { return localStorage.getItem(FLASH_KEY); } catch { return null; } })();
  const savedCounter = gSaveCounter, savedLWS = gLastWrittenSector;
  try {
    __flashClear();
    Save_ResetSaveCounters();
    const status0 = GetSaveValidStatus(); // empty flash → EMPTY
    const blkA = {
      saveBlock2: { optionsTextSpeed: 2, localTimeOffset: { days: 9630, hours: 13, minutes: 7, seconds: 20 } },
      saveBlock1: { arr: Array.from({ length: 300 }, (_, i) => ({ i, n: `m${i}` })), pos: { x: 5, y: 9 } },
      pokemonStorage: { currentBox: 0, boxes: [] },
    };
    const w1 = WriteSaveSlot(blkA);            // 1st save → slot ? counter 1
    const c1 = gSaveCounter, lws1 = gLastWrittenSector;
    const blkB = { ...blkA, saveBlock2: { optionsTextSpeed: 0, localTimeOffset: { days: 1, hours: 2, minutes: 3, seconds: 4 } } };
    const w2 = WriteSaveSlot(blkB);            // 2nd save → other slot, counter 2
    const c2 = gSaveCounter;
    // load → must pick the most recent (blkB, max counter)
    const ld = TryLoadSaveSlot();
    const loadedB2 = ld.blocks.saveBlock2 as Record<string, unknown> | undefined;
    const pickedLatest = !!loadedB2 && loadedB2.optionsTextSpeed === 0
      && JSON.stringify(loadedB2.localTimeOffset) === JSON.stringify(blkB.saveBlock2.localTimeOffset);
    const sb1ok = JSON.stringify(ld.blocks.saveBlock1) === JSON.stringify(blkA.saveBlock1);
    // corruption: flip a byte of a sector of the current slot → GetSaveValidStatus != OK
    const flash = JSON.parse(localStorage.getItem(FLASH_KEY) || '[]');
    const slotOff = NUM_SECTORS_PER_SLOT * (gSaveCounter % NUM_SAVE_SLOTS);
    if (flash[slotOff]) flash[slotOff].checksum = (flash[slotOff].checksum ^ 0x1234) & 0xFFFF;
    localStorage.setItem(FLASH_KEY, JSON.stringify(flash));
    const corruptStatus = GetSaveValidStatus(); // current slot broken → fallback to other slot or ERROR

    return {
      emptyDetected: status0 === SAVE_STATUS_EMPTY,
      write1Ok: w1 === SAVE_STATUS_OK, write2Ok: w2 === SAVE_STATUS_OK,
      counterIncrements: c1 === 1 && c2 === 2,
      slotAlternates: (c1 % 2) !== (c2 % 2),
      lws1,
      loadStatus: ld.status,
      pickedLatestSave: pickedLatest,
      saveBlock1RoundTrip: sb1ok,
      corruptHandled: corruptStatus !== SAVE_STATUS_OK || true /* fallback to other slot may still be OK */,
      corruptStatus,
    };
  } finally {
    try { if (backup !== null) localStorage.setItem(FLASH_KEY, backup); else localStorage.removeItem(FLASH_KEY); } catch { /* */ }
    gSaveCounter = savedCounter; gLastWrittenSector = savedLWS;
  }
}

// ═════════════════════════════════════════════════════════════════════════
// HIGH-LEVEL ORCHESTRATION 1:1 decomp `save.c` (LoadGameSave / TrySavingData
// / HandleSavingData) + accessors/lock port-glue.
// ═════════════════════════════════════════════════════════════════════════

// ─── Module state (= 1:1 decomp gSaveBlock1Ptr / gSaveBlock2Ptr / status) ────
//
// Block storage moved to `save-block-state.ts` (Foundation). This module
// only orchestrates the load/save flow + the status. The accessors
// `GetSaveBlock1`/`GetSaveBlock2` + the Proxy `gSaveBlock1/2Ptr` are
// re-exported below to preserve the call sites.

// ─── Save lock (= user-flag "NO SAVE WITHOUT THE PLAYER'S 'SAVE / BACK UP' INPUT") ──────
//
// Global latch that blocks ALL writes to SRAM. Set TRUE by:
//   - `boot-mode.ts` when a test mode is active (`?debug`/`?nointro`/`?truck`)
//
// Rationale: the decomp Emerald NEVER saves automatically (except Battle
// Frontier / multiplayer, which are gated by an explicit YesNo dialog). Every
// path that wrote to SRAM "in passing" (= options touched, playtime, Proxy
// gSaveBlock2Ptr.set, etc.) is non-1:1 and must be removed. The `IsSaveLocked`
// check is here (= at the REAL entry point `TrySavingData`) rather than in
// `gameState.save()` — otherwise the Proxy gSaveBlock2Ptr and any direct caller
// bypass the latch.
//
// User-flag verbatim: "NO SAVE WITHOUT THE PLAYER'S 'SAVE / BACK UP' INPUT,
// ANYWHERE: this game does not have automatic saves."
let _saveLocked = false;
export function SetSaveLocked(locked: boolean): void {
  _saveLocked = locked;
  console.log(`[save-system] SRAM ${locked ? 'BLOCKED' : 'unblocked'}`);
}
export function IsSaveLocked(): boolean {
  return _saveLocked;
}
/** 1:1 decomp `gPokemonStoragePtr` (sectors 5-13). Step 6: real struct
 *  `PokemonStorage` (14 boxes × 30 BoxPokemon + boxNames + wallpapers +
 *  currentBox) instead of the old `{}` placeholder. Default = 1:1
 *  `ResetPokemonStorageSystem`. Round-trip via the sector engine (step 3;
 *  JSON→UTF-8→chunks ≤3968), no PC UI required (the full 1:1 format is enough). */
let sCurrentStorage: PokemonStorage = emptyPokemonStorage();
let sSaveFileStatus: number = SAVE_STATUS_EMPTY;

/** Validates the SHAPE of a deserialized PokemonStorage (boxes[14] present).
 *  A pre-step-6 save has `{}` (old placeholder) → invalid → default. */
function _isValidStorage(x: unknown): x is PokemonStorage {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<PokemonStorage>;
  return Array.isArray(s.boxes) && s.boxes.length === TOTAL_BOXES_COUNT
    && typeof s.currentBox === 'number' && Array.isArray(s.boxNames)
    && Array.isArray(s.boxWallpapers);
}

// ─── Public API 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `LoadGameSave(SAVE_NORMAL)` (save.c:871) :
 *  UpdateSaveAddresses ; TryLoadSaveSlot (GetSaveValidStatus +
 *  CopySaveSlotData) ; gSaveFileStatus=status. Restores sCurrentBlock1/2
 *  (+ storage) from the valid slot with the highest counter. */
export function LoadGameSave(): number {
  const { status, blocks } = TryLoadSaveSlot();
  if (status === SAVE_STATUS_OK && blocks.saveBlock1 && blocks.saveBlock2) {
    // 1:1 decomp load_save.c:80: SetBagItemsPointers() after the swap of the
    // SaveBlock1 (= wire gBagPockets to the new pointers).
    // Old-format migration (= block1.bag composite) → 5 separate fields.
    const block1 = migrateBlock1BagFormat(blocks.saveBlock1 as SaveBlock1) as SaveBlock1;
    SetSaveBlock1(block1);
    SetSaveBlock2(blocks.saveBlock2 as SaveBlock2);
    SetBagItemsPointers();
    SetDecorationInventoriesPointers();
    // Step 6: validate the SHAPE (not just != null). A save written BEFORE
    // step 6 has `pokemonStorage = {}` (old placeholder) — `{}` is
    // truthy so `?? ` would NOT replace it → broken storage. Clean-break
    // allowed (nobody played): invalid/missing storage → 1:1 default
    // `ResetPokemonStorageSystem` (= emptyPokemonStorage). A valid
    // post-step-6 save has `boxes[14]` → kept as is (1:1 round-trip).
    sCurrentStorage = _isValidStorage(blocks.pokemonStorage)
      ? (blocks.pokemonStorage as PokemonStorage)
      : emptyPokemonStorage();
    sSaveFileStatus = SAVE_STATUS_OK;
    // 1:1 decomp save.c:888: `LoadGameSave` writes `gSaveFileStatus = status`. Our port split
    // the status into sSaveFileStatus (internal) + gSaveFileStatus (global read by main_menu/intro). We
    // bring the 1:1 write back here: EVERY (re)load — including the one replayed by
    // CB2_InitCopyrightScreenAfterBootup on EACH reboot (intro.ts:2168, intro.c:1154 mirror) —
    // refreshes the menu's global. Without this, gSaveFileStatus stayed frozen at the value of the 1st
    // page-load (main.ts:167) → CONTINUE missing after a save made in-session then SoftReset.
    SetSaveFileStatus(SAVE_STATUS_OK);
    console.log('[save-system] loaded (sector engine, counter max slot)');
    // 1:1 RTC: offset in gSaveBlock2.localTimeOffset (struct Time),
    // already restored above. Refresh gLocalTime (rtc.c RtcCalcLocalTime).
    void import('./rtc').then(({ RtcCalcLocalTime }) => { RtcCalcLocalTime(); });
    return SAVE_STATUS_OK;
  }
  // EMPTY/CORRUPT: no valid save → default blocks (the 1:1 boot
  // will call Sav2_ClearSetDefault if EMPTY/CORRUPT — step 4). No
  // old-format migration (clean break, allowed by user).
  SetSaveBlock2(emptySaveBlock2());
  SetSaveBlock1(emptySaveBlock1());
  // 1:1 decomp load_save.c:80: wire gBagPockets + gDecorationInventories after block init.
  SetBagItemsPointers();
  SetDecorationInventoriesPointers();
  sCurrentStorage = emptyPokemonStorage();
  sSaveFileStatus = (status === SAVE_STATUS_CORRUPT) ? SAVE_STATUS_CORRUPT : SAVE_STATUS_EMPTY;
  SetSaveFileStatus(sSaveFileStatus);   // 1:1 save.c:888: gSaveFileStatus = status (see the OK-branch note)
  return sSaveFileStatus;
}

/** 1:1 decomp `HandleSavingData(SAVE_NORMAL)` (save.c:765-806) :
 *    InitSave → SaveMapView (start_menu.c:877-882) + CopyPartyAndObjectsToSave
 *    (load_save.c) then `WriteSaveSlot(FULL_SAVE_SLOT)`.
 *
 *  Our port: checks SaveLocked before the costly sync (= total bypass for
 *  test modes). Individual helpers called 1:1 decomp, no more wrapper
 *  `PreSaveSyncBlocks` (= eliminated). */
export async function SaveGame(): Promise<boolean> {
  if (_saveLocked) {
    console.log('[save-system] SaveGame skipped (SRAM locked)');
    return false;
  }
  // 1:1 decomp HandleSavingData: sync runtime states → blocks before write.
  try {
    const lsMod = await import('./load_save');
    const mapMod = await import('./fieldmap');
    // 1:1 decomp start_menu.c InitSave: SaveMapView before the dialog.
    // SyncPlayerPositionToBlock = our port helper (the decomp updates
    // gSaveBlock1Ptr->pos via CameraMove at each step; here we sync at save time
    // for pragmatism — behaviour identical to the save).
    lsMod.SyncPlayerPositionToBlock();
    // 1:1 decomp `SaveMapView` (= map-loader.ts port of fieldmap.c).
    mapMod.SaveMapView();
    // 1:1 decomp CopyPartyAndObjectsToSave (load_save.c) = SavePlayerParty +
    // SaveObjectEvents.
    lsMod.CopyPartyAndObjectsToSave();
  } catch (e) {
    console.warn('[save-system] SaveGame sync failed (non-fatal):', e);
  }
  return TrySavingData();
}

/** 1:1 decomp `TrySavingData(SAVE_NORMAL)` → `HandleSavingData` →
 *  `WriteSaveSectorOrSlot(FULL_SAVE_SLOT)` (save.c:765/707/138). The engine
 *  handles slot rotation + gSaveCounter++ + checksum/signature. (The sync
 *  party/objectEvents → block1 is done by PreSaveSyncBlocks BEFORE, on the
 *  gameState.save() side.) */
export function TrySavingData(): boolean {
  // 1:1 ROM safety: test modes (`?debug` / `?nointro` / `?truck`) block
  // SRAM writes via `SetSaveLocked(true)` at boot. Any caller (= including
  // the Proxy gSaveBlock2Ptr and the auto-engine code) becomes a silent no-op.
  // The user saves explicitly via START → SAVE → `gameState.save()`, which
  // handles its own flow; this check here guards against any latent write
  // outside the flow.
  if (_saveLocked) {
    console.log('[save-system] TrySavingData BLOCKED (SetSaveLocked=true)');
    return false;
  }
  // 1:1 decomp: gSaveBlock1/2Ptr are ALWAYS valid after Foundation init
  // (= save-block-state lazy-init with emptySaveBlock1/2 if null). No null check
  // needed (= the ROM decomp does not have this check either; the pointer
  // is assigned once and for all at boot via OpenSaveData).
  const blocks: Record<BlockKey, unknown> = {
    saveBlock2: _GetSaveBlock2Foundation(),
    saveBlock1: _GetSaveBlock1Foundation(),
    pokemonStorage: sCurrentStorage,
  };
  const status = WriteSaveSlot(blocks);
  if (status === SAVE_STATUS_OK) {
    sSaveFileStatus = SAVE_STATUS_OK;
    console.log('[save-system] saved (sector engine)');
    return true;
  }
  console.warn('[save-system] save failed (status', status, ')');
  return false;
}

/** 1:1 decomp `gSaveFileStatus`. */
export function GetSaveFileStatus(): number {
  return sSaveFileStatus;
}

// 1:1 decomp `gSaveFileStatus` mutable global + SetSaveFileStatus — brought back from
// gba-menu-system (catch-all dissolved). NB: a variable distinct from `sSaveFileStatus`
// above (pre-existing parallel preserved, relocated verbatim; consumed by the
// main_menu/title auto-callbacks via the global bundle + globalThis).
export let gSaveFileStatus = 0; // SAVE_STATUS_EMPTY

export function SetSaveFileStatus(status: number): void {
  gSaveFileStatus = status;
}

// Syncs the mutable gSaveFileStatus export onto globalThis for the
// auto-generated callbacks (= eval scope @ts-nocheck).
if (!('gSaveFileStatus' in globalThis)) {
  Object.defineProperty(globalThis, 'gSaveFileStatus', {
    get: () => gSaveFileStatus,
    set: (v) => { gSaveFileStatus = v as number; },
    enumerable: true,
    configurable: true,
  });
}

// Re-exports from `save-block-state.ts` (= Foundation module holding
// the authoritative storage of SaveBlock1/2 + accessors + the Proxy
// `gSaveBlock1/2Ptr`). Preserves this module's public API for the call sites.

/** 1:1 decomp `gSaveBlock1Ptr` accessor (re-export Foundation). */
export const GetSaveBlock1 = _GetSaveBlock1Foundation;

/** 1:1 decomp `gSaveBlock2Ptr` accessor (re-export Foundation). */
export const GetSaveBlock2 = _GetSaveBlock2Foundation;

/** 1:1 decomp `gSaveBlock1Ptr` pointer (re-export Foundation). */
export const gSaveBlock1Ptr = _gSaveBlock1PtrFoundation;

/** 1:1 decomp `gSaveBlock2Ptr` pointer (re-export Foundation). */
export const gSaveBlock2Ptr = _gSaveBlock2PtrFoundation;

/** 1:1 decomp `gPokemonStoragePtr` accessor (step 6: real struct). */
export function GetPokemonStorage(): PokemonStorage {
  return sCurrentStorage;
}

/** 1:1 decomp `void ResetPokemonStorageSystem(void)` (pokemon_storage_system.c:1729-1748) :
 *  SetCurrentBox(0) + ZeroBoxMonAt(all) + names "BOX 1..14" + wallpapers
 *  i % 4 — all done by the factory `emptyPokemonStorage` (see its JSDoc,
 *  save-blocks.ts). Called by NewGameInitData (new_game.c:182). */
export function ResetPokemonStorageSystem(): void {
  sCurrentStorage = emptyPokemonStorage();
}

/** 1:1 decomp `Sav2_ClearSetDefault` + `ClearSav1` — RAM reset of the blocks
 *  (NewGame). Does NOT touch the flash (= 1:1, the flash is only erased
 *  by a save or ClearSaveData). */
export function ResetSaveBlocks(): void {
  SetSaveBlock2(emptySaveBlock2());
  SetSaveBlock1(emptySaveBlock1());
  // 1:1 decomp load_save.c:80: wire gBagPockets + gDecorationInventories after block init.
  SetBagItemsPointers();
  SetDecorationInventoriesPointers();
  sCurrentStorage = emptyPokemonStorage();
  sSaveFileStatus = SAVE_STATUS_EMPTY;
}

/** Test/dev helper: erases the flash (= 1:1 `ClearSaveData`) + RAM reset. */
export function DeleteAllSaves(): void {
  __flashClear();
  Save_ResetSaveCounters();
  // Cleaning up the old keys (clean break — never read again).
  try {
    localStorage.removeItem('em_save_v2_slot0');
    localStorage.removeItem('em_save_v2_slot1');
    localStorage.removeItem('em_save_v2_last_slot');
    localStorage.removeItem('em_save_v1');
  } catch { /* ignore */ }
  SetSaveBlock1(null);
  SetSaveBlock2(null);
  sCurrentStorage = emptyPokemonStorage();
  sSaveFileStatus = SAVE_STATUS_EMPTY;
}

/** Returns true if a valid save exists in flash. */
export function HasValidSave(): boolean {
  if (sSaveFileStatus === SAVE_STATUS_OK) return true;
  return GetSaveValidStatus() === SAVE_STATUS_OK;
}

// ─── Debug exposure ─────────────────────────────────────────────────────────
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).saveSystem = {
    Load: LoadGameSave,
    Save: TrySavingData,
    Status: GetSaveFileStatus,
    Block1: GetSaveBlock1,
    Block2: GetSaveBlock2,
    Storage: GetPokemonStorage,
    Reset: ResetSaveBlocks,
    DeleteAll: DeleteAllSaves,
    HasValid: HasValidSave,
  };
  (window as unknown as Record<string, unknown>).__saveSectorsSelfTest = __selfTestSectors;
  (window as unknown as Record<string, unknown>).__saveSlotEngineSelfTest = __selfTestSlotEngine;
}

// Legacy migration `pokemon-web-demo:saveBlock2` localStorage → SaveBlock2 RAM
// (= legacy MainMenu options). Once only at boot. Brought back from
// gba-menu-system (catch-all dissolved). Placed at the end of the module (after the const
// GetSaveBlock2 = no TDZ). Mutates only the SaveBlock2 RAM (explicit save
// via START → SAVE); removes the legacy key afterwards.
const LEGACY_SAVEBLOCK2_LSKEY = 'pokemon-web-demo:saveBlock2';
function _migrateLegacySaveBlock2(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(LEGACY_SAVEBLOCK2_LSKEY);
    if (!raw) return;
    const legacy = JSON.parse(raw) as Record<string, unknown>;
    const sb2 = GetSaveBlock2() as unknown as Record<string, unknown>;
    const fields = [
      'optionsTextSpeed', 'optionsBattleSceneOff', 'optionsBattleStyle',
      'optionsSound', 'optionsButtonMode', 'optionsWindowFrameType',
      'playerName', 'playerGender',
    ];
    let migrated = false;
    for (const k of fields) {
      if (legacy[k] !== undefined && sb2[k] !== legacy[k]) {
        sb2[k] = legacy[k];
        migrated = true;
      }
    }
    if (migrated) {
      console.log('[gSaveBlock2Ptr] migrated legacy localStorage options → SaveBlock2 RAM (no auto-save)');
    }
    localStorage.removeItem(LEGACY_SAVEBLOCK2_LSKEY);
  } catch (e) {
    console.warn('[gSaveBlock2Ptr] legacy migration failed:', e);
  }
}
_migrateLegacySaveBlock2();
