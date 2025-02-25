/**
 * Official English names of the Pokémon Emerald areas.
 * Source: the decomp's `src/data/region_map/region_map_sections.json`,
 * extracted by `scripts/extract-map-names.mjs` → `public/decomp/em/map-names.json`
 * (213 areas).
 *
 * `loadMapNames(table)` must be called at the boot of a scene that consumes
 * these names (typically OverworldScene.afterMapLoad). Otherwise falls back to
 * the minimal backup table FALLBACK below.
 */

let runtimeTable: Record<string, string> | null = null;

/** Minimal fallback if the JSON has not been loaded. To be avoided — load the JSON. */
const FALLBACK: Record<string, string> = {
  MAPSEC_LITTLEROOT_TOWN: 'LITTLEROOT TOWN',
  MAPSEC_OLDALE_TOWN: 'OLDALE TOWN',
};

export function loadMapNames(table: Record<string, string>): void {
  runtimeTable = table;
}

export function getMapDisplayName(mapsecId: string | undefined): string {
  if (!mapsecId) return '???';
  return runtimeTable?.[mapsecId]
      ?? FALLBACK[mapsecId]
      ?? mapsecId.replace(/^MAPSEC_/, '');
}
