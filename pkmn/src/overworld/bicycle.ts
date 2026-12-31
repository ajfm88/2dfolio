import { setMapScript } from '../events';

/** The Bicycle's share of wWalkBikeSurfState (engine/items/item_effects.asm). */
export type WalkBikeSurfState = 0 | 1 | 2;

export type BicycleUse = 'not-time' | 'get-on' | 'get-off' | 'not-allowed';

export type ForcedBikeOrSurfMode = 'bike' | 'surf';
export interface ForcedBikeOrSurfMap {
  mapName: string;
  x: number;
  y: number;
  mode: ForcedBikeOrSurfMode;
}

/** data/maps/force_bike_surf.asm, in its source order (map id, x, y). */
export const FORCED_BIKE_OR_SURF_MAPS: readonly ForcedBikeOrSurfMap[] = [
  { mapName: 'Route16', x: 17, y: 10, mode: 'bike' },
  { mapName: 'Route16', x: 17, y: 11, mode: 'bike' },
  { mapName: 'Route18', x: 33, y: 8, mode: 'bike' },
  { mapName: 'Route18', x: 33, y: 9, mode: 'bike' },
  { mapName: 'SeafoamIslandsB3F', x: 18, y: 7, mode: 'surf' },
  { mapName: 'SeafoamIslandsB3F', x: 19, y: 7, mode: 'surf' },
  { mapName: 'SeafoamIslandsB4F', x: 4, y: 14, mode: 'surf' },
  { mapName: 'SeafoamIslandsB4F', x: 5, y: 14, mode: 'surf' },
];

const BIKE_RIDING_TILESETS = new Set(['OVERWORLD', 'FOREST', 'UNDERGROUND', 'SHIP_PORT', 'CAVERN']);
const NO_BIKE_MUSIC_MAPS = new Set([
  'Route23', 'VictoryRoad1F', 'VictoryRoad2F', 'VictoryRoad3F', 'IndigoPlateau',
]);

let walkBikeSurfState: WalkBikeSurfState = 0;
let alwaysOnBike = false;
let forcedWarp = false;

export function getWalkBikeSurfState(): WalkBikeSurfState { return walkBikeSurfState; }
export function isBikeRiding(): boolean { return walkBikeSurfState === 1; }
export function isBikeOrSurfing(): boolean { return walkBikeSurfState !== 0; }
export function setWalkBikeSurfState(state: WalkBikeSurfState): void { walkBikeSurfState = state; }
/** BIT_ALWAYS_ON_BIKE (bit 5 of wStatusFlags6); independent of whether the bike is currently drawn. */
export function isAlwaysOnBike(): boolean { return alwaysOnBike; }
export function setAlwaysOnBike(value: boolean): void { alwaysOnBike = value; }
export function clearAlwaysOnBike(): void { alwaysOnBike = false; }
/** BIT_FORCED_WARP (wStatusFlags7): set by B3F's currents, cleared by B4F's script 0. Not saved (notes/414 §19.4). */
export function isForcedWarp(): boolean { return forcedWarp; }
export function setForcedWarp(value: boolean): void { forcedWarp = value; }
export function clearForcedWarp(): void { forcedWarp = false; }

/** The Seafoam scripts' MOVE_OBJECT number (SeafoamIslandsB3F.asm and B4F.asm: script 2). */
const SEAFOAM_MOVE_OBJECT = 2;

/** CheckForceBikeOrSurf. An already-set bit suppresses every row, including the surf rows. */
export function checkForceBikeOrSurf(mapName: string, x: number, y: number): ForcedBikeOrSurfMode | null {
  if (alwaysOnBike) return null;
  const row = FORCED_BIKE_OR_SURF_MAPS.find(candidate =>
    candidate.mapName === mapName && candidate.x === x && candidate.y === y);
  if (!row) return null;
  // Both writes come before the branch (player_state.asm:50-66): B3F's script to 2 on every row, Cycling Road's four
  // included; B4F's to 2 on every row that is not on B3F.
  setMapScript('SeafoamIslandsB3F', SEAFOAM_MOVE_OBJECT);
  if (mapName !== 'SeafoamIslandsB3F') setMapScript('SeafoamIslandsB4F', SEAFOAM_MOVE_OBJECT);
  if (row.mode === 'bike') alwaysOnBike = true;
  setWalkBikeSurfState(row.mode === 'bike' ? 1 : 2);
  return row.mode;
}

/** DoBikeSpeedup reads hJoyHeld, so any held UP/LEFT/RIGHT suppresses the second advance. */
export function bikeSpeedupAllowed(mapName: string, held: number): boolean {
  // PAD_UP | PAD_LEFT | PAD_RIGHT from constants/hardware.inc.
  const noSpeedup = 0x40 | 0x20 | 0x10;
  return mapName !== 'Route17' || (held & noSpeedup) === 0;
}

/** IsBikeRidingAllowed; the two map exceptions are not extracted yet. */
export function isBikeRidingAllowed(mapName: string, tileset: string): boolean {
  return mapName === 'Route23' || mapName === 'IndigoPlateau' || BIKE_RIDING_TILESETS.has(tileset);
}

/** CheckForNoBikingMusicMap. */
export function isNoBikingMusicMap(mapName: string): boolean {
  return NO_BIKE_MUSIC_MAPS.has(mapName);
}

/** LoadPlayerSpriteGraphics silently clears biking on any other map tileset. */
export function dismountBikeOnMap(mapName: string, tileset: string, hasTileAnimation: boolean): boolean {
  if (walkBikeSurfState === 2) {
    if (!hasTileAnimation) {
      setWalkBikeSurfState(0);
      return true;
    }
  }
  if (!isBikeRiding() || isBikeRidingAllowed(mapName, tileset)) return false;
  setWalkBikeSurfState(0);
  return true;
}

/** ItemUseBicycle's branch order. Surf state 2 always refuses Bicycle USE. */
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
