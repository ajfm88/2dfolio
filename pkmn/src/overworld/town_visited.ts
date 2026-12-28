/** MarkTownVisitedAndLoadToggleableObjects (engine/overworld/toggleable_objects.asm:1-9). */
export const TOWN_MAPS = [
  { mapName: 'PalletTown', label: 'PALLET TOWN' },
  { mapName: 'ViridianCity', label: 'VIRIDIAN CITY' },
  { mapName: 'PewterCity', label: 'PEWTER CITY' },
  { mapName: 'CeruleanCity', label: 'CERULEAN CITY' },
  { mapName: 'LavenderTown', label: 'LAVENDER TOWN' },
  { mapName: 'VermilionCity', label: 'VERMILION CITY' },
  { mapName: 'CeladonCity', label: 'CELADON CITY' },
  { mapName: 'FuchsiaCity', label: 'FUCHSIA CITY' },
  { mapName: 'CinnabarIsland', label: 'CINNABAR ISLAND' },
  { mapName: 'IndigoPlateau', label: 'INDIGO PLATEAU' },
  { mapName: 'SaffronCity', label: 'SAFFRON CITY' },
] as const;

export interface TownMapEntry { name: string }
export interface LegacyTownVisitEvidence {
  mapName: string;
  warpOriginMapName?: string | null;
  defeatedTrainers: readonly string[];
  lastBlackoutMapName?: string | null;
  eventFlags: readonly string[];
  statusFlags1: number;
  hiddenItemMaps?: readonly string[];
  itemBallMaps?: readonly string[];
}

let visited = 0;

export function markTownVisited(mapName: string): void {
  const index = TOWN_MAPS.findIndex(town => town.mapName === mapName);
  if (index >= 0) visited |= 1 << index;
}

export function getTownVisitedFlags(): number { return visited & 0x7ff; }
export function restoreTownVisitedFlags(value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > 0x7ff) throw new Error('saved town-visited flags');
  visited = value;
}
export function clearTownVisitedFlags(): void { visited = 0; }
export function hasTownBeenVisited(index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < TOWN_MAPS.length && (visited & (1 << index)) !== 0;
}

export function townIndexForMapLabel(label: string): number | null {
  const ownTown = TOWN_MAPS.findIndex(town => town.label === label);
  if (ownTown >= 0) return ownTown;
  if (label === 'S.S.ANNE') return 5;
  if (label === 'POKéMON TOWER') return 4;
  if (label === 'ROCKET HQ') return 6;
  if (label === 'SAFARI ZONE') return 7;
  return null;
}

const EVENT_PROOFS: ReadonlyArray<readonly string[]> = [
  [],
  ['GOT_OAKS_PARCEL', 'INITIAL_CATCH_TRAINING', 'COMPLETED_CATCH_TRAINING', 'GOT_TM42'],
  ['BEAT_BROCK', 'GOT_TM34', 'BOUGHT_MUSEUM_TICKET', 'GOT_OLD_AMBER'],
  ['BEAT_CERULEAN_RIVAL', 'BEAT_CERULEAN_ROCKET_THIEF', 'BEAT_MISTY', 'GOT_TM11', 'GOT_BICYCLE', 'GOT_BULBASAUR_IN_CERULEAN'],
  ['BEAT_POKEMON_TOWER_RIVAL', 'BEAT_GHOST_MAROWAK', 'RESCUED_MR_FUJI', 'EVENT_GOT_POKE_FLUTE'],
  ['GOT_BIKE_VOUCHER', 'PIKACHU_FAN_BOAST', 'SEEL_FAN_BOAST', 'GOT_HM01', 'SS_ANNE_LEFT', 'BEAT_LT_SURGE', 'GOT_TM24', 'GOT_SQUIRTLE_FROM_OFFICER_JENNY'],
  ['BEAT_ERIKA', 'GOT_TM21', 'GOT_TM41', 'GOT_TM13', 'GOT_TM18', 'GOT_TM48', 'GOT_TM49', 'GOT_COIN_CASE', 'GOT_10_COINS', 'GOT_20_COINS', 'GOT_20_COINS_2', 'EVENT_FOUND_ROCKET_HIDEOUT', 'EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI'],
  ['BEAT_KOGA', 'GOT_TM06', 'GOT_HM03', 'GOT_HM04', 'GAVE_GOLD_TEETH', 'EVENT_IN_SAFARI_ZONE'],
];

/** DECISIONS #220: infer only visits proved by the save itself; a present field bypasses this function. */
export function migrateTownVisitedFlags(
  evidence: LegacyTownVisitEvidence,
  townMapEntries: Readonly<Record<string, TownMapEntry>>,
): number {
  const indexForMap = (mapName: string | null | undefined): number | null => {
    if (!mapName) return null;
    const label = townMapEntries[mapName]?.name;
    return label ? townIndexForMapLabel(label) : null;
  };
  const bits = new Set<number>();
  const add = (index: number | null): void => { if (index !== null) bits.add(index); };

  if (evidence.mapName !== 'RedsHouse1F' && evidence.mapName !== 'RedsHouse2F') add(indexForMap(evidence.mapName));
  add(indexForMap(evidence.warpOriginMapName));
  for (const trainer of evidence.defeatedTrainers) {
    const split = trainer.lastIndexOf(':');
    if (split > 0) add(indexForMap(trainer.slice(0, split)));
  }
  const blackoutIndex = indexForMap(evidence.lastBlackoutMapName);
  if (blackoutIndex !== 0) add(blackoutIndex); // Pallet Town is the initialized blackout default.

  const eventFlags = new Set(evidence.eventFlags);
  for (let town = 1; town <= 7; town++) {
    if (EVENT_PROOFS[town].some(flag => eventFlags.has(flag))) bits.add(town);
  }
  if ((evidence.statusFlags1 & (1 << 3)) !== 0) bits.add(5); // BIT_GOT_OLD_ROD
  if ((evidence.statusFlags1 & (1 << 4)) !== 0) bits.add(7); // BIT_GOT_GOOD_ROD

  for (const mapName of [...(evidence.hiddenItemMaps ?? []), ...(evidence.itemBallMaps ?? [])])
    add(indexForMap(mapName));
  if (evidence.eventFlags.some(flag => flag.startsWith('HIDDEN_COINS_'))) bits.add(6);

  if (eventFlags.has('OAK_APPEARED_IN_PALLET') || (evidence.mapName !== 'RedsHouse1F' && evidence.mapName !== 'RedsHouse2F')
    || [...bits].some(index => index !== 0)) bits.add(0);
  return [...bits].reduce((mask, index) => mask | (1 << index), 0);
}
