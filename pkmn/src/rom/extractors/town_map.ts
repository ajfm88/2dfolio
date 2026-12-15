import { BinaryReader } from '../binary_reader';
import {
  FIRST_INDOOR_MAP_CP,
  TOWN_MAP_EXTERNAL_ENTRIES,
  TOWN_MAP_INTERNAL_ENTRIES,
  TOWN_MAP_NAMES_BANK,
  TOWN_MAP_ORDER,
  TOWN_MAP_ORDER_END,
} from '../rom_offsets';
import { decodeText } from './text';
import { townMapTilemap } from '../town_map_data';

export interface TownMapLocation {
  x: number;
  y: number;
  name: string;
}

export interface TownMapFile {
  tilemap: number[];
  width: number;
  height: number;
  entries: Record<string, TownMapLocation>;
  order: TownMapLocation[];
}

function decodeLocation(rom: BinaryReader, packedXY: number, namePointer: number): TownMapLocation {
  if (namePointer < 0x4000 || namePointer >= 0x8000)
    throw new Error(`town map name pointer $${namePointer.toString(16)} is outside ROM bank $1c`);
  return {
    x: packedXY & 0x0f,
    y: packedXY >> 4,
    name: decodeText(rom, rom.resolvePointer(TOWN_MAP_NAMES_BANK, namePointer)),
  };
}

/** LoadTownMapEntry uses an external row per outside map and the first internal group limit greater than the map ID. */
function readTownMapEntry(rom: BinaryReader, mapId: number, firstIndoorMap: number): TownMapLocation {
  if (mapId < firstIndoorMap) {
    const row = TOWN_MAP_EXTERNAL_ENTRIES + mapId * 3;
    return decodeLocation(rom, rom.readByte(row), rom.readWord(row + 1));
  }

  for (let row = TOWN_MAP_INTERNAL_ENTRIES; ; row += 4) {
    const groupEnd = rom.readByte(row);
    if (groupEnd === 0xff) break;
    if (mapId < groupEnd) return decodeLocation(rom, rom.readByte(row + 1), rom.readWord(row + 2));
  }
  throw new Error(`town map has no LoadTownMapEntry group for map $${mapId.toString(16)}`);
}

/** Extract the Town Map's cartridge location and browsing tables for all supplied maps. */
export function extractTownMap(rom: BinaryReader, mapsByName: Record<string, number>): TownMapFile {
  if (rom.readByte(FIRST_INDOOR_MAP_CP) !== 0xfe)
    throw new Error('FIRST_INDOOR_MAP comparison is not the expected cp instruction');
  const firstIndoorMap = rom.readByte(FIRST_INDOOR_MAP_CP + 1);
  const entries: Record<string, TownMapLocation> = {};
  for (const [name, mapId] of Object.entries(mapsByName)) entries[name] = readTownMapEntry(rom, mapId, firstIndoorMap);

  const orderLength = TOWN_MAP_ORDER_END - TOWN_MAP_ORDER;
  if (orderLength !== 47) throw new Error(`TownMapOrder has ${orderLength} rows; expected 47`);
  const order = Array.from({ length: orderLength }, (_, index) =>
    readTownMapEntry(rom, rom.readByte(TOWN_MAP_ORDER + index), firstIndoorMap));

  return {
    tilemap: [...townMapTilemap.tilemap],
    width: townMapTilemap.width,
    height: townMapTilemap.height,
    entries,
    order,
  };
}
