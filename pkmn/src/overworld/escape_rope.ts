// ItemUseEscapeRope and EscapeRopeTilesets (pret engine/items/item_effects.asm).
import { setNoBattles } from './no_battles';
import { resetSafariForFieldWarp } from '../story/safari_zone';

const ALLOWED_TILESETS = new Set(['FOREST', 'CEMETERY', 'CAVERN', 'FACILITY', 'INTERIOR']);
const EXCLUDED_MAPS = new Set(['AgathasRoom', 'BillsHouse', 'PokemonFanClub']);

/** Successful Dig and Teleport clear BIT_NO_BATTLES (start_sub_menus.asm:254). */
export function fieldWarpMoveUse(): void {
  setNoBattles(false);
}

/** ItemUseEscapeRope handles both the Escape Rope and DIG, and owns the Safari reset. */
export function escapeRopeItemUse(): void {
  fieldWarpMoveUse();
  resetSafariForFieldWarp();
}

export interface EscapeRopeLocation { mapName: string; tileset: string; inBattle?: boolean }

/** CheckIfInOutsideMap (home/overworld.asm:686-692): OVERWORLD or PLATEAU. */
export function isOutsideMap(tileset: string): boolean {
  return tileset === 'OVERWORLD' || tileset === 'PLATEAU';
}

export function canUseEscapeRope(location: EscapeRopeLocation): boolean {
  return !location.inBattle && !EXCLUDED_MAPS.has(location.mapName) && ALLOWED_TILESETS.has(location.tileset);
}

/** FlyWarpData selects by map, regardless of the saved door index. */
export function escapeRopeDestination(
  last: { destMap: string; destWarpId: number },
): { destMap: string; stepPos: { x: number; y: number } } | null {
  const rows: Record<string, { x: number; y: number }> = {
    PalletTown: { x: 5, y: 6 }, ViridianCity: { x: 23, y: 26 }, PewterCity: { x: 13, y: 26 },
    Route4: { x: 11, y: 6 }, Route10: { x: 11, y: 20 }, CeruleanCity: { x: 19, y: 18 },
    VermilionCity: { x: 11, y: 4 },
    CeladonCity: { x: 41, y: 10 },
    LavenderTown: { x: 3, y: 6 },
    FuchsiaCity: { x: 19, y: 28 },
  };
  const stepPos = rows[last.destMap];
  return stepPos ? { destMap: last.destMap, stepPos } : null;
}
