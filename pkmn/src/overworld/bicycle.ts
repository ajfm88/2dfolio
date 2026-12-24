/** The Bicycle's share of wWalkBikeSurfState (engine/items/item_effects.asm). */
export type WalkBikeSurfState = 0 | 1 | 2;

export type BicycleUse = 'not-time' | 'get-on' | 'get-off' | 'not-allowed';

const BIKE_RIDING_TILESETS = new Set(['OVERWORLD', 'FOREST', 'UNDERGROUND', 'SHIP_PORT', 'CAVERN']);
const NO_BIKE_MUSIC_MAPS = new Set([
  'Route23', 'VictoryRoad1F', 'VictoryRoad2F', 'VictoryRoad3F', 'IndigoPlateau',
]);

let walkBikeSurfState: WalkBikeSurfState = 0;

export function getWalkBikeSurfState(): WalkBikeSurfState { return walkBikeSurfState; }
export function isBikeRiding(): boolean { return walkBikeSurfState === 1; }
export function setWalkBikeSurfState(state: WalkBikeSurfState): void { walkBikeSurfState = state; }

/** IsBikeRidingAllowed; the two map exceptions are not extracted yet. */
export function isBikeRidingAllowed(mapName: string, tileset: string): boolean {
  return mapName === 'Route23' || mapName === 'IndigoPlateau' || BIKE_RIDING_TILESETS.has(tileset);
}

/** CheckForNoBikingMusicMap. */
export function isNoBikingMusicMap(mapName: string): boolean {
  return NO_BIKE_MUSIC_MAPS.has(mapName);
}

/** LoadPlayerSpriteGraphics silently clears biking on any other map tileset. */
export function dismountBikeOnMap(mapName: string, tileset: string): boolean {
  if (!isBikeRiding() || isBikeRidingAllowed(mapName, tileset)) return false;
  setWalkBikeSurfState(0);
  return true;
}

/** ItemUseBicycle's branch order. Surf state 2 is outside this checkpoint. */
export function bicycleUseOutcome(input: {
  state: WalkBikeSurfState | 2;
  inBattle: boolean;
  mapName: string;
  tileset: string;
}): BicycleUse {
  if (input.inBattle || input.state === 2) return 'not-time';
  if (input.state === 1) return 'get-off';
  return isBikeRidingAllowed(input.mapName, input.tileset) ? 'get-on' : 'not-allowed';
}
