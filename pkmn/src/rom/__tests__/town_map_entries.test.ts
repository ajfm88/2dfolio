import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import {
  FIRST_INDOOR_MAP_CP,
  TOWN_MAP_EXTERNAL_ENTRIES,
  TOWN_MAP_INTERNAL_ENTRIES,
  TOWN_MAP_NAMES_BANK,
  TOWN_MAP_ORDER,
  TOWN_MAP_ORDER_END,
} from '../rom_offsets';
import { EXTRACTABLE_MAPS } from '../extractors/maps';
import { WILD_MAP_NAMES } from '../extractors/wild';
import { decodeText } from '../extractors/text';
import { extractTownMap } from '../extractors/town_map';

const ROM_PATH = process.env.ROM_PATH;
const describeRom = describe.skipIf(!ROM_PATH);

describeRom('Town Map table extraction from the owned cartridge', () => {
  const romBytes = ROM_PATH ? readFileSync(ROM_PATH) : new Uint8Array();
  const rom = new BinaryReader(new Uint8Array(romBytes).buffer);
  const candidates = {
    ...EXTRACTABLE_MAPS,
    ...Object.fromEntries(Object.entries(WILD_MAP_NAMES).map(([id, name]) => [name, Number(id)])),
  };
  const committed = JSON.parse(readFileSync('static/town_map.json', 'utf8')) as ReturnType<typeof extractTownMap>;

  function reference(mapId: number) {
    const firstIndoorMap = rom.readByte(FIRST_INDOOR_MAP_CP + 1);
    const read = (xyOffset: number, namePointerOffset: number) => {
      const packedXY = rom.readByte(xyOffset);
      const pointer = rom.readWord(namePointerOffset);
      return {
        x: packedXY & 0x0f,
        y: packedXY >> 4,
        name: decodeText(rom, rom.resolvePointer(TOWN_MAP_NAMES_BANK, pointer)),
      };
    };
    if (mapId < firstIndoorMap) return read(TOWN_MAP_EXTERNAL_ENTRIES + mapId * 3,
      TOWN_MAP_EXTERNAL_ENTRIES + mapId * 3 + 1);
    for (let row = TOWN_MAP_INTERNAL_ENTRIES; row < rom.length; row += 4) {
      const endGroup = rom.readByte(row);
      if (endGroup === 0xff) break;
      if (mapId < endGroup) return read(row + 1, row + 2);
    }
    throw new Error(`no LoadTownMapEntry group for map $${mapId.toString(16)}`);
  }

  it('matches every extracted or wild map location, and all 47 order rows, to direct ROM table reads', () => {
    expect(Object.keys(committed.entries).sort()).toEqual(Object.keys(candidates).sort());
    for (const [name, mapId] of Object.entries(candidates)) {
      expect(committed.entries[name], name).toEqual(reference(mapId));
    }
    const orderIds = Array.from({ length: TOWN_MAP_ORDER_END - TOWN_MAP_ORDER }, (_, index) =>
      rom.readByte(TOWN_MAP_ORDER + index));
    expect(orderIds).toHaveLength(47);
    expect(committed.order).toEqual(orderIds.map(reference));
    expect(extractTownMap(rom, candidates)).toEqual(committed);
  });

  it('pins outside, grouped indoor, boundary, and special location rows', () => {
    expect(committed.entries.Route2).toEqual({ x: 2, y: 6, name: 'ROUTE 2' });
    expect(committed.entries.PewterCity).toEqual({ x: 2, y: 3, name: 'PEWTER CITY' });
    expect(committed.entries.Museum1F).toEqual(committed.entries.PewterCity);
    expect(committed.entries.MtMoonPokecenter).toEqual({ x: 5, y: 2, name: 'ROUTE 4' });
    expect(committed.entries.SSAnne1F).toEqual({ x: 9, y: 10, name: 'S.S.ANNE' });
    expect(committed.entries.RockTunnelB1F).toEqual({ x: 14, y: 3, name: 'ROCK TUNNEL' });
    // $53 equals the ROCK_TUNNEL end group: LoadTownMapEntry's strict < selects Power Plant.
    expect(committed.entries.PowerPlant).toEqual({ x: 15, y: 4, name: 'POWER PLANT' });
  });
});
