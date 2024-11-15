// ─────────────────────────────────────────────────────────────────────────────
// "Event encounters" devtool tools (NOT 1:1, isolated harness).
//
// Does NOT touch the 1:1 file `src/wild_encounter.ts`: these helpers live here, in
// the harness/devtools layer, and only call the game's functions + set
// vars/positions. Two tools:
//
//   1) Altering Cave — event cave: its encounter table is chosen by
//         VAR_ALTERING_CAVE_WILD_SET (0..8; 1:1 GetCurrentMapWildMonHeaderId). TP + table switch.
//   2) Feebas — exclusive to 6 water tiles of Route 119 which CHANGE with the
//         Dewford trend (`dewfordTrends[0].rand`). We recompute these 6 tiles (same seed + same
//         numbering as CheckFeebas / GetFeebasFishingSpotId), then TP the player onto a neighbouring
//         tile, facing the spot → all that's left is to fish (noclip = can stand on water).
//
// The small decomp Feebas constants are replicated locally (mirror of wild_encounter.c,
// with line numbers) — it's isolated harness code, like the rest of the devtools.
// ─────────────────────────────────────────────────────────────────────────────

import { ISO_RANDOMIZE2 } from '../../include/random';
import { MAP_OFFSET, MapGridGetMetatileBehaviorAt } from '../../src/fieldmap';
import { MetatileBehavior_IsSurfableAndNotWaterfall } from '../../src/metatile_behavior';
import { VarGet, VarSet } from '../../src/engine/script/script-vars';
import { PlayerFaceDirection, DIR_NORTH, DIR_SOUTH, DIR_EAST, DIR_WEST } from '../../src/field_player_avatar';

// ─── Live globals access (devtools pattern) ────────────────────────────────────
type GProbe = {
  gMapHeader?: { id?: string; mapLayout?: { width?: number; height?: number } };
  gSaveBlock1Ptr?: { dewfordTrends?: Array<{ rand?: number }>; pos?: { x: number; y: number } };
  __devGotoMap?: (mapId: string, x: number, y: number) => void;
};
function gp(): GProbe { return globalThis as unknown as GProbe; }

/** Waits for a predicate to be true (rAF poll), bounded by timeout. Resolves true/false. */
function waitFor(pred: () => boolean, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = (): void => {
      let ok = false;
      try { ok = pred(); } catch { ok = false; }
      if (ok) { resolve(true); return; }
      if (performance.now() - start > timeoutMs) { resolve(false); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// ══════════════════════════════════════════════════════════════════════════════
//  Altering Cave
// ══════════════════════════════════════════════════════════════════════════════

export const ALTERING_CAVE_MAP = 'MAP_ALTERING_CAVE';
const VAR_ALTERING_CAVE_WILD_SET = 'VAR_ALTERING_CAVE_WILD_SET';
const NUM_ALTERING_CAVE_TABLES = 9;  // include/constants/wild_encounter.h:9

/** Main species of each table (loaded from wild-encounters.json → alteringCave). */
let _alteringSpecies: string[] = [];

/** Loads (once) the species of the 9 tables from the data JSON (zero hardcode). */
export async function loadAlteringCaveSpecies(): Promise<string[]> {
  if (_alteringSpecies.length) return _alteringSpecies;
  try {
    const res = await fetch('/decomp/em/wild-encounters.json');
    const data = await res.json() as { alteringCave?: Array<{ land?: { mons?: Array<{ species?: string }> } }> };
    _alteringSpecies = (data.alteringCave ?? []).map(
      (t) => (t.land?.mons?.[0]?.species ?? '?').replace('SPECIES_', ''),
    );
  } catch { _alteringSpecies = []; }
  return _alteringSpecies;
}

export function tpToAlteringCave(): void {
  gp().__devGotoMap?.(ALTERING_CAVE_MAP, 5, 5);
}

export function getAlteringCaveTable(): number {
  return VarGet(VAR_ALTERING_CAVE_WILD_SET) | 0;
}

export function setAlteringCaveTable(n: number): number {
  const id = ((n % NUM_ALTERING_CAVE_TABLES) + NUM_ALTERING_CAVE_TABLES) % NUM_ALTERING_CAVE_TABLES;
  VarSet(VAR_ALTERING_CAVE_WILD_SET, id);
  return id;
}

/** Advances one table (loop 0→8→0). Returns the new active table. */
export function cycleAlteringCaveTable(): number {
  return setAlteringCaveTable(getAlteringCaveTable() + 1);
}

/** Short label of the table (number + species), for the button. */
export function alteringCaveLabel(table: number): string {
  const sp = _alteringSpecies[table];
  return sp ? `${table}: ${sp}` : `table ${table}`;
}

// ══════════════════════════════════════════════════════════════════════════════
//  Feebas — Route 119
// ══════════════════════════════════════════════════════════════════════════════

const ROUTE119_MAP = 'MAP_ROUTE119';
// Replicated decomp constants (mirror of src/wild_encounter.c — isolated harness).
const NUM_FEEBAS_SPOTS = 6;                                                          // c:29
const NUM_FISHING_SPOTS_1 = 131, NUM_FISHING_SPOTS_2 = 167, NUM_FISHING_SPOTS_3 = 149; // c:33-35
const NUM_FISHING_SPOTS = NUM_FISHING_SPOTS_1 + NUM_FISHING_SPOTS_2 + NUM_FISHING_SPOTS_3; // c:36 (447)
/** {yMin, yMax, numSpotsInPreviousSections} × 3 sections (wild_encounter.c:69). */
const sRoute119WaterTileData: readonly number[] = [
  0, 45, 0,
  46, 91, NUM_FISHING_SPOTS_1,
  92, 139, NUM_FISHING_SPOTS_1 + NUM_FISHING_SPOTS_2,
];

let _feebasRng = 0;
function feebasSeed(seed: number): void { _feebasRng = seed >>> 0; }
function feebasRandom(): number {
  _feebasRng = ISO_RANDOMIZE2(_feebasRng) >>> 0;
  return (_feebasRng >>> 16) & 0xFFFF;
}

/** The 6 Feebas spotIds — same Dewford seed + same quirk (skip 1-3) as CheckFeebas. */
function computeFeebasSpotIds(): number[] {
  feebasSeed(gp().gSaveBlock1Ptr?.dewfordTrends?.[0]?.rand ?? 0);
  const spots: number[] = new Array(NUM_FEEBAS_SPOTS);
  for (let i = 0; i !== NUM_FEEBAS_SPOTS;) {
    spots[i] = feebasRandom() % NUM_FISHING_SPOTS;
    if (spots[i] === 0) spots[i] = NUM_FISHING_SPOTS;
    if (spots[i] < 1 || spots[i] >= 4) i++;
  }
  return spots;
}

/** The tiles (logical x,y) that ARE Feebas spots — numbering identical to
 *   GetFeebasFishingSpotId (surfable-non-waterfall tiles, per section, left→right/top→bottom). */
export function findFeebasTiles(): Array<{ x: number; y: number; spotId: number }> {
  const wanted = new Set(computeFeebasSpotIds());
  const width = gp().gMapHeader?.mapLayout?.width ?? 0;
  const out: Array<{ x: number; y: number; spotId: number }> = [];
  for (let section = 0; section < 3; section++) {
    const yMin = sRoute119WaterTileData[section * 3 + 0];
    const yMax = sRoute119WaterTileData[section * 3 + 1];
    let spotId = sRoute119WaterTileData[section * 3 + 2];
    for (let y = yMin; y <= yMax; y++) {
      for (let x = 0; x < width; x++) {
        if (MetatileBehavior_IsSurfableAndNotWaterfall(MapGridGetMetatileBehaviorAt(x + MAP_OFFSET, y + MAP_OFFSET))) {
          spotId++;
          if (wanted.has(spotId)) out.push({ x, y, spotId });
        }
      }
    }
  }
  return out;
}

/** True if the Route 119 grid is loaded (at least one surfable tile in section 0). */
function gridHasWater(): boolean {
  const width = gp().gMapHeader?.mapLayout?.width ?? 0;
  if (!width) return false;
  for (let y = 0; y <= 45; y++)
    for (let x = 0; x < width; x++)
      if (MetatileBehavior_IsSurfableAndNotWaterfall(MapGridGetMetatileBehaviorAt(x + MAP_OFFSET, y + MAP_OFFSET)))
        return true;
  return false;
}

/** A neighbouring tile (in-bounds) of a spot + the direction to FACE the spot. */
function neighborFacing(wx: number, wy: number): { x: number; y: number; dir: number; dirName: string } | null {
  const width = gp().gMapHeader?.mapLayout?.width ?? 0;
  const height = gp().gMapHeader?.mapLayout?.height ?? 0;
  const cands = [
    { x: wx, y: wy + 1, dir: DIR_NORTH, dirName: 'North' },  // south of the spot → faces North
    { x: wx, y: wy - 1, dir: DIR_SOUTH, dirName: 'South' },
    { x: wx + 1, y: wy, dir: DIR_WEST, dirName: 'West' },
    { x: wx - 1, y: wy, dir: DIR_EAST, dirName: 'East' },
  ];
  for (const c of cands) {
    if (c.x >= 0 && c.x < width && c.y >= 0 && c.y < height) return c;
  }
  return null;
}

/** TPs the player onto a tile next to a random Feebas spot, facing the spot.
 *   (The player can stand on water via noclip.) Returns a report. */
export async function tpToRandomFeebasTile(): Promise<{ ok: boolean; msg: string }> {
  const goto = gp().__devGotoMap;
  if (!goto) return { ok: false, msg: '__devGotoMap unavailable (overworld not booted?)' };

  // 1) Be on Route 119 (the grid must be loaded to scan the water tiles).
  if (gp().gMapHeader?.id !== ROUTE119_MAP) {
    goto(ROUTE119_MAP, 20, 60);
    const loaded = await waitFor(() => gp().gMapHeader?.id === ROUTE119_MAP && gridHasWater(), 5000);
    if (!loaded) return { ok: false, msg: 'Route 119 not loaded in time — click again.' };
  }

  // 2) Compute the spots + pick an in-bounds neighbour.
  const tiles = findFeebasTiles();
  if (!tiles.length) return { ok: false, msg: 'No Feebas spot computed (grid not ready?) — click again.' };
  // random order (varies by index, no Math.random required): rotation from a Dewford offset.
  const offset = (gp().gSaveBlock1Ptr?.dewfordTrends?.[0]?.rand ?? 0) % tiles.length;
  for (let k = 0; k < tiles.length; k++) {
    const w = tiles[(k + offset) % tiles.length];
    const stand = neighborFacing(w.x, w.y);
    if (!stand) continue;
    goto(ROUTE119_MAP, stand.x, stand.y);
    const arrived = await waitFor(
      () => gp().gSaveBlock1Ptr?.pos?.x === stand.x && gp().gSaveBlock1Ptr?.pos?.y === stand.y, 3000);
    // Turn toward the spot (best effort even if the arrival was not detected in time).
    try { PlayerFaceDirection(stand.dir); } catch { /* noop */ }
    return {
      ok: true,
      msg: `Feebas spot (${w.x},${w.y}) — placed at (${stand.x},${stand.y}) facing ${stand.dirName}`
        + `${arrived ? '' : ' (arrival not confirmed)'}. Fish (rod)! [${tiles.length} spots today]`,
    };
  }
  return { ok: false, msg: `Spots found (${tiles.length}) but no in-bounds neighbour — try again.` };
}
