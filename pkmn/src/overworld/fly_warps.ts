/** FlyWarpDataPtr and FlyWarpData (data/maps/special_warps.asm:64-94). */
export const FLY_WARP_SQUARES = [
  { mapName: 'PalletTown', x: 5, y: 6 },
  { mapName: 'ViridianCity', x: 23, y: 26 },
  { mapName: 'PewterCity', x: 13, y: 26 },
  { mapName: 'CeruleanCity', x: 19, y: 18 },
  { mapName: 'LavenderTown', x: 3, y: 6 },
  { mapName: 'VermilionCity', x: 11, y: 4 },
  { mapName: 'CeladonCity', x: 41, y: 10 },
  { mapName: 'FuchsiaCity', x: 19, y: 28 },
  { mapName: 'CinnabarIsland', x: 11, y: 12 },
  { mapName: 'IndigoPlateau', x: 9, y: 6 },
  { mapName: 'SaffronCity', x: 9, y: 30 },
  { mapName: 'Route4', x: 11, y: 6 },
  { mapName: 'Route10', x: 11, y: 20 },
] as const;

export function flyWarpSquare(mapName: string): { x: number; y: number } | null {
  const row = FLY_WARP_SQUARES.find(entry => entry.mapName === mapName);
  return row ? { x: row.x, y: row.y } : null;
}
