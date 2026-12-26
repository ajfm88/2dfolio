// V5g3 checkpoint-01 (note 106): PlayMapChangeSound picks the door sound from the tile under the player.
import { describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
vi.mock('../renderer', async original => ({ ...await original<typeof import('../renderer')>(),
  getActivePalette: () => 'PALLET', loadTileset: async () => ({ width: 128 }), loadTilesetTransparent: async () => ({ width: 128 }),
  getRawImageData: async () => ({ width: 128, height: 128, data: new Uint8ClampedArray(128 * 128 * 4).fill(255) }),
  getLoadedRawImageData: () => ({ width: 128, height: 128, data: new Uint8ClampedArray(128 * 128 * 4).fill(255) }),
  setAnimatedTilePixels: vi.fn(),
  loadSpriteMapped: async () => ({ width: 8, height: 16 }) }));
import { GameMap } from './map';
import { mapChangeSound } from './map_change_sound';

describe('PlayMapChangeSound (home/overworld.asm:665–683)', () => {
  it('only tile $0B is a door, and never in FACILITY or CEMETERY', () => {
    expect(mapChangeSound('OVERWORLD', 0x0b)).toBe('go_inside');
    expect(mapChangeSound('HOUSE', 0x0b)).toBe('go_inside'); // the tileset is not checked otherwise
    for (const tile of [0x0a, 0x0c, 0x1b, 0x2c, 0x00]) expect(mapChangeSound('OVERWORLD', tile)).toBe('go_outside');
    expect(mapChangeSound('FACILITY', 0x0b)).toBe('go_outside');
    expect(mapChangeSound('CEMETERY', 0x0b)).toBe('go_outside');
  });

  it('every committed warp: doors play GO_INSIDE; stairs, gates, ladders and the rest play GO_OUTSIDE', async () => {
    const dir = resolve(__dirname, '../../data/maps');
    const names = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5))
      .filter(name => Array.isArray((JSON.parse(readFileSync(resolve(dir, `${name}.json`), 'utf8')) as { warps?: unknown }).warps));
    const sounds = new Map<string, string>();
    for (const name of names) {
      const map = new GameMap(); await map.load(name);
      map.mapData!.warps.forEach((warp, index) => {
        sounds.set(`${name}:${index}`, mapChangeSound(map.mapData!.tileset, map.getTileAt(2 * warp.x, 2 * warp.y)));
      });
    }
    // D1 checkpoint-02 adds 18 warps (Lavender Town and both Rock Tunnel floors): 250 + 18 = 268.
    // D2 checkpoint-01 adds the five buildings' two return mats each: 268 + 10 = 278. The existing five Lavender Town doors stay tile-$0B.
    // D2 checkpoint-02 adds three 1F warps and two 2F warps; CEMETERY uses GO_OUTSIDE for all five.
    // D2 checkpoint-03 adds two warps each on 3F and 4F; all four source-CEMETERY warps use GO_OUTSIDE.
    // C1 checkpoint-01 adds 12 warps (Route 5, its gate, the Underground Path): 134 + 12 = 146; Route 5's three tile-$0B warps add 3 doors.
    // C1 checkpoint-02 adds 13 warps (Route 6 has 4, its gate 4, the Underground Path 3, the tunnel 2): 146 + 13 = 159.
    // C1 checkpoint-03 adds 13 warps; checkpoint-04 adds six house warps; checkpoint-05 adds two Fan Club exits; C2 checkpoint-01 adds 14 ship warps: 180 + 14 = 194.
    // C2 checkpoint-02 adds 22 cabin/B1F warps: 194 + 22 = 216; checkpoint-03 adds 25 upper-deck warps (216 → 241); checkpoint-04 adds the Captain's return warp. C3 checkpoint-04 adds the Gym's two exits (242 → 244). D3 checkpoint-01 adds 26 warps across seven maps (291 → 317); checkpoint-02 adds 30 across Celadon City, its four buildings and Route16 (317 → 347).
    // D3 checkpoint-03 adds 18 Mansion warps; checkpoint-04 adds 19 across six Dept Store maps.
    // D3 checkpoint-06 adds CeladonGym's two exit warps; D4 checkpoint-01 adds GameCorner's three warps;
    // D4 checkpoint-02 adds the Prize Room's two warps; checkpoint-04 adds B1F's five; checkpoint-05 adds seven B2F/B3F warps;
    // checkpoint-06a adds three B4F and two elevator warps; D5 checkpoint-02 adds 7F's reciprocal stair.
    // E1 checkpoint-02 adds nine 1F gate warps and the 2F stair; checkpoint-03 adds four Route 12 warps,
    // five 1F gate warps and the 2F stair; checkpoint-04 adds the house's two return doors (421 + 12).
    expect(sounds.size).toBe(501); // F2 checkpoint-01 adds 4 Gate and 9 Center warps (488 -> 501); F1 checkpoint-05 adds FuchsiaGym's two outside exit warps.
    // C1 checkpoint-02: Route 6's (10,7) gate door and (17,13) Underground Path entrance are tile $0B (doors); the rest are not.
    // C1 checkpoint-03: Vermilion City's seven $0B doors (the Pokecenter, the Mart and five unextracted buildings) are GO_INSIDE;
    // its two dock warps ($3C) and the Pokecenter and Mart exits ($0C) are not: 33 + 7 = 40. D3 checkpoint-02 adds 11 Celadon City doors.
    expect([...sounds.values()].filter(sound => sound === 'go_inside')).toHaveLength(70); // Fuchsia contributes eight $0B door tiles; Route 11's gate entries are outside mats.
    for (const key of ['Route11:0', 'Route11:1', 'Route11:2', 'Route11:3', 'Route11:4',
      'Route11Gate1F:0', 'Route11Gate1F:1', 'Route11Gate1F:2', 'Route11Gate1F:3', 'Route11Gate1F:4', 'Route11Gate2F:0'])
      expect(sounds.get(key), key).toBe('go_outside');
    expect(['Route12:0', 'Route12:1', 'Route12:2', 'Route12:3'].map(key => sounds.get(key)))
      .toEqual(['go_outside', 'go_outside', 'go_inside', 'go_inside']);
    expect(['Route12SuperRodHouse:0', 'Route12SuperRodHouse:1'].map(key => sounds.get(key)))
      .toEqual(['go_outside', 'go_outside']);
    expect(sounds.get('LavenderTown:1')).toBe('go_outside'); // The Tower approach is not tile $0B.
    for (const key of ['PokemonTower1F:0', 'PokemonTower1F:1', 'PokemonTower1F:2', 'PokemonTower2F:0', 'PokemonTower2F:1',
      'PokemonTower3F:0', 'PokemonTower3F:1', 'PokemonTower4F:0', 'PokemonTower4F:1',
      'PokemonTower5F:0', 'PokemonTower5F:1', 'PokemonTower6F:0', 'PokemonTower6F:1'])
      expect(sounds.get(key), key).toBe('go_outside');
    expect([sounds.get('Route10:0'), sounds.get('Route10:1'), sounds.get('Route10:2'), sounds.get('Route10:3')])
      .toEqual(['go_inside', 'go_outside', 'go_outside', 'go_inside']);
    expect([sounds.get('RockTunnelPokecenter:0'), sounds.get('RockTunnelPokecenter:1')]).toEqual(['go_outside', 'go_outside']);
    for (const key of ['Route6:2', 'Route6:3']) expect(sounds.get(key), key).toBe('go_inside');
    for (const key of ['Route6:0', 'Route6:1', 'Route6Gate:0', 'Route6Gate:1', 'Route6Gate:2', 'Route6Gate:3',
      'UndergroundPathRoute6:0', 'UndergroundPathRoute6:1', 'UndergroundPathRoute6:2', 'UndergroundPathNorthSouth:0',
      'UndergroundPathNorthSouth:1'])
      expect(sounds.get(key), key).toBe('go_outside');
    expect(sounds.get('Route25:0')).toBe('go_inside');
    expect([sounds.get('BillsHouse:0'), sounds.get('BillsHouse:1')]).toEqual(['go_outside', 'go_outside']);
    expect(sounds.get('Route4:0')).toBe('go_inside');
    expect(sounds.get('Route4:1')).toBe('go_outside');
    expect(sounds.get('Route4:2')).toBe('go_outside');
    expect([sounds.get('VermilionGym:0'), sounds.get('VermilionGym:1')]).toEqual(['go_outside', 'go_outside']);
    expect([sounds.get('FuchsiaGym:0'), sounds.get('FuchsiaGym:1')]).toEqual(['go_outside', 'go_outside']);
    // C1 checkpoint-01: a door is a warp on tile $0B. Route 5's warps 2-4 are on it (the gate's south entrance, the Underground
    // Path and the daycare); warps 0 and 1 are on the gate's north entrance (tile $23), and the gates and Underground Path are not doors.
    for (const key of ['Route5:2', 'Route5:3', 'Route5:4']) expect(sounds.get(key), key).toBe('go_inside');
    for (const key of ['Route5:0', 'Route5:1', 'Route5Gate:0', 'Route5Gate:1', 'Route5Gate:2', 'Route5Gate:3',
      'UndergroundPathRoute5:0', 'UndergroundPathRoute5:1', 'UndergroundPathRoute5:2'])
      expect(sounds.get(key), key).toBe('go_outside');
    for (const [name, count] of [['MtMoon1F', 5], ['MtMoonB1F', 8], ['MtMoonB2F', 4]] as const)
      for (let i = 0; i < count; i++) expect(sounds.get(`${name}:${i}`)).toBe('go_outside');
    for (const key of ['PalletTown:0', 'PalletTown:1', 'ViridianCity:0', 'PewterCity:0'])
      expect(sounds.get(key), key).toBe('go_inside');
    // The 18 warps the destination-name guess played as GO_INSIDE (discovery/door-sound-probe.txt).
    for (const key of ['RedsHouse1F:2', 'RedsHouse2F:0', 'Museum1F:4', 'Museum2F:0', 'Route2:0', 'Route2:1', 'Route2:3',
      'Route2:6', 'ViridianForest:0', 'ViridianForest:1', 'ViridianForest:2', 'ViridianForest:3', 'ViridianForest:4',
      'ViridianForest:5', 'DiglettsCave:0', 'DiglettsCave:1', 'DiglettsCaveRoute2:2', 'DiglettsCaveRoute11:2'])
      expect(sounds.get(key), key).toBe('go_outside');
  });
});
