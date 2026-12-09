// ItemUseEscapeRope and EscapeRopeTilesets (pret engine/items/item_effects.asm).
import { setNoBattles } from './no_battles';

const ALLOWED_TILESETS = new Set(['FOREST', 'CEMETERY', 'CAVERN', 'FACILITY', 'INTERIOR']);
const EXCLUDED_MAPS = new Set(['AgathasRoom', 'BillsHouse', 'PokemonFanClub']);

/**
 * ItemUseEscapeRope's flag writes on a successful use (item_effects.asm:1651–1655), beside main.ts's Pikachu hide:
 * BIT_NO_BATTLES is reset. The warp bits are the warp's own state and live with the warp.
 */
export function escapeRopeItemUse(): void {
  setNoBattles(false);
}

export interface EscapeRopeLocation { mapName: string; tileset: string; inBattle?: boolean }

export function canUseEscapeRope(location: EscapeRopeLocation): boolean {
  return !location.inBattle && !EXCLUDED_MAPS.has(location.mapName) && ALLOWED_TILESETS.has(location.tileset);
}

/** FlyWarpData selects by map, regardless of the saved door index. */
export function escapeRopeDestination(
  last: { destMap: string; destWarpId: number },
): { destMap: string; stepPos: { x: number; y: number } } | null {
  const rows: Record<string, { x: number; y: number }> = {
    PalletTown: { x: 5, y: 6 }, ViridianCity: { x: 23, y: 26 }, PewterCity: { x: 13, y: 26 },
    Route4: { x: 11, y: 6 }, CeruleanCity: { x: 19, y: 18 },
    VermilionCity: { x: 11, y: 4 },
  };
  const stepPos = rows[last.destMap];
  return stepPos ? { destMap: last.destMap, stepPos } : null;
}
