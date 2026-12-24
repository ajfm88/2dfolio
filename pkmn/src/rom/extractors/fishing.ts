// Field rod tables from data/wild/{good_rod,super_rod}.asm.
import type { BinaryReader } from '../binary_reader';
import { GOOD_ROD_MONS, SUPER_ROD_FISHING_SLOTS } from '../rom_offsets';

export interface FishingEncounter {
  level: number;
  pokemon: string;
}

export interface SuperRodMapSlots {
  mapId: number;
  mapName: string;
  slots: FishingEncounter[];
}

export interface FishingData {
  goodRod: FishingEncounter[];
  superRod: SuperRodMapSlots[];
}

// These names are the port's map names. Keep mapId even for a map that has not
// been extracted yet; the rod table is cartridge-wide, not tied to map exports.
const SUPER_ROD_MAP_NAMES: Readonly<Record<number, string>> = {
  0x00: 'PalletTown', 0x01: 'ViridianCity', 0x03: 'CeruleanCity', 0x05: 'VermilionCity',
  0x06: 'CeladonCity', 0x07: 'FuchsiaCity', 0x08: 'CinnabarIsland',
  0x0f: 'Route4', 0x11: 'Route6', 0x15: 'Route10', 0x16: 'Route11',
  0x17: 'Route12', 0x18: 'Route13', 0x1c: 'Route17', 0x1d: 'Route18',
  0x1e: 'Route19', 0x1f: 'Route20', 0x20: 'Route21', 0x21: 'Route22',
  0x22: 'Route23', 0x23: 'Route24', 0x24: 'Route25', 0x5e: 'VermilionDock',
  0xd9: 'SafariZoneEast', 0xda: 'SafariZoneNorth', 0xdb: 'SafariZoneWest',
  0xdc: 'SafariZoneCenter', 0xa1: 'SeafoamIslandsB3F', 0xa2: 'SeafoamIslandsB4F',
  0xe4: 'CeruleanCave1F', 0xe3: 'CeruleanCaveB1F',
};

function pokemonName(names: Readonly<Record<number, string>>, id: number, context: string): string {
  const name = names[id];
  if (!name) throw new Error(`${context}: unknown internal species ${id}`);
  return name;
}

/** Read the two fixed level/species pairs in GoodRodMons (engine/items/item_effects.asm:2059). */
export function extractGoodRodMons(rom: BinaryReader, names: Readonly<Record<number, string>>): FishingEncounter[] {
  return Array.from({ length: 2 }, (_, index) => {
    const at = GOOD_ROD_MONS + index * 2;
    return { level: rom.readByte(at), pokemon: pokemonName(names, rom.readByte(at + 1), `GoodRodMons row ${index}`) };
  });
}

/** Read all rows through the $ff terminator, retaining map IDs outside today's map set. */
export function extractSuperRodFishingSlots(
  rom: BinaryReader,
  names: Readonly<Record<number, string>>,
): SuperRodMapSlots[] {
  const rows: SuperRodMapSlots[] = [];
  let at = SUPER_ROD_FISHING_SLOTS;
  for (let row = 0; row < 256; row++) {
    const mapId = rom.readByte(at++);
    if (mapId === 0xff) return rows;
    const mapName = SUPER_ROD_MAP_NAMES[mapId];
    if (!mapName) throw new Error(`SuperRodFishingSlots row ${row}: unknown map ID $${mapId.toString(16)}`);
    const slots = Array.from({ length: 4 }, (_, slot) => {
      const species = rom.readByte(at++);
      const level = rom.readByte(at++);
      return { level, pokemon: pokemonName(names, species, `SuperRodFishingSlots ${mapName} slot ${slot}`) };
    });
    rows.push({ mapId, mapName, slots });
  }
  throw new Error('SuperRodFishingSlots: missing $ff terminator');
}

export function extractFishingData(rom: BinaryReader, names: Readonly<Record<number, string>>): FishingData {
  return {
    goodRod: extractGoodRodMons(rom, names),
    superRod: extractSuperRodFishingSlots(rom, names),
  };
}
