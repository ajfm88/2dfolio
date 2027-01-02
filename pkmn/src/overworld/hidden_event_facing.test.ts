// V5c checkpoint-06 (note 93 §26): CheckForHiddenEvent matches coordinates only. A hidden event's `facing` is
// its routine's own test; a routine that returns early ends the interaction (no bookshelf, sign or sprite).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { Player } from './player';
import { GameMap } from './map';
import { Npc } from './npc';
import { isPassPressed } from '../input';
import type { Direction, MapData } from '../core';

vi.mock('../input', () => ({ isHeld: vi.fn(() => false), isPressed: () => false,
  isPassPressed: vi.fn(() => false), syncJoypadRead: vi.fn(), readJoypad: vi.fn() }));
vi.mock('../audio', () => ({ playSFX: vi.fn(), isSfxPlaying: () => false, isSoundFinished: () => true }));
vi.mock('../debug', () => ({ isNoClip: () => false, isNoEncounters: () => false }));
vi.mock('../renderer', () => ({ fillRect: vi.fn(), drawTile: vi.fn(), drawSprite: vi.fn(), getActivePalette: () => 'PALLET',
  loadFont: async () => ({ width: 128 }), loadTileset: async () => ({ width: 128 }), loadTilesetTransparent: async () => ({ width: 128 }),
  getLoadedRawImageData: () => ({ width: 128, height: 128, data: new Uint8ClampedArray(128 * 128 * 4).fill(255) }),
  setAnimatedTilePixels: vi.fn(),
  obpMapping: (reg: number) => [0, 1, 2, 3].map(c => (reg >> (2 * c)) & 3), loadSprite: async () => ({ height: 96 }),
  loadSpriteMapped: async () => ({ width: 8, height: 16 }) }));

const DATA = resolve(__dirname, '../../data');
const REFS = resolve(__dirname, '../../../refs/pokeyellow');
const mapJson = (name: string): MapData => JSON.parse(readFileSync(resolve(DATA, `maps/${name}.json`), 'utf8')) as MapData;
const MAPS = readdirSync(resolve(DATA, 'maps')).map(file => file.replace('.json', ''));

async function scene(name: string): Promise<{ gameMap: GameMap; player: Player }> {
  const gameMap = new GameMap();
  await gameMap.load(name);
  return { gameMap, player: new Player() };
}
/** Stand on a step, face a direction and press A. The step must be one the player can stand on. */
function press(s: { gameMap: GameMap; player: Player }, x: number, y: number, facing: Direction, npcs: Npc[] = []) {
  expect(s.gameMap.isWalkable(x * 2, y * 2), `(${x},${y}) is walkable`).toBe(true);
  s.player.setTilePosition(x * 2, y * 2);
  s.player.direction = facing;
  return s.player.checkInteraction(s.gameMap, npcs);
}

/** Face an event from a side no map lets the player stand on: only the step in front is forced. */
function pressFacing(s: { gameMap: GameMap; player: Player }, eventX: number, eventY: number, facing: Direction, npcs: Npc[] = []) {
  s.player.direction = facing;
  const spy = vi.spyOn(s.player, 'getFacingTile').mockReturnValue({ tx: eventX * 2, ty: eventY * 2 });
  try { return s.player.checkInteraction(s.gameMap, npcs); } finally { spy.mockRestore(); }
}

beforeEach(() => { vi.mocked(isPassPressed).mockImplementation(key => key === 'a'); });

// ── the data against pret ───────────────────────────────────────────────────

/** The routines on today's maps that test the player's facing themselves, and what they require. */
const FACING_ROUTINES: Record<string, Direction> = {
  OpenPokemonCenterPC: 'up', GymStatues: 'up', DisplayOakLabEmailText: 'up', PrintBenchGuyText: 'left', BillsHousePC: 'up',
  // H2 checkpoint-03a: the Mansion's five switches, one routine per floor (scripts/PokemonMansion*.asm:48, 44, 76, 46).
  Mansion1Script_Switches: 'up', Mansion2Script_Switches: 'up', Mansion3Script_Switches: 'up', Mansion4Script_Switches: 'up',
  // H2 checkpoint-04: the quiz machines (engine/events/hidden_events/cinnabar_gym_quiz.asm).
  PrintCinnabarQuiz: 'up',
  PrintIndigoPlateauHQText: 'up',
};
const MAP_CONSTANTS: Record<string, string> = {
  REDS_HOUSE_2F: 'RedsHouse2F', BLUES_HOUSE: 'BluesHouse', OAKS_LAB: 'OaksLab', VIRIDIAN_CITY: 'ViridianCity',
  VIRIDIAN_POKECENTER: 'ViridianPokecenter', VIRIDIAN_SCHOOL_HOUSE: 'ViridianSchoolHouse', VIRIDIAN_FOREST: 'ViridianForest',
  MUSEUM_1F: 'Museum1F', PEWTER_GYM: 'PewterGym', CERULEAN_GYM: 'CeruleanGym', PEWTER_POKECENTER: 'PewterPokecenter',
  ROUTE_4: 'Route4', ROUTE_25: 'Route25', BILLS_HOUSE: 'BillsHouse', MT_MOON_POKECENTER: 'MtMoonPokecenter',
  ROUTE_23: 'Route23', INDIGO_PLATEAU: 'IndigoPlateau', INDIGO_PLATEAU_LOBBY: 'IndigoPlateauLobby',
  // I1 checkpoint-04a: 2F's two hidden items (hidden_events.asm:256-259); 1F and 3F have none.
  VICTORY_ROAD_2F: 'VictoryRoad2F',
  // C1 checkpoint-02: the tunnel's two hidden items (hidden_events.asm:188-191), in pret's order.
  UNDERGROUND_PATH_NORTH_SOUTH: 'UndergroundPathNorthSouth',
  CERULEAN_CITY: 'CeruleanCity', CERULEAN_POKECENTER: 'CeruleanPokecenter',
  MT_MOON_B2F: 'MtMoonB2F',
  BIKE_SHOP: 'BikeShop',
  // C1 checkpoint-03: Vermilion City's hidden MAX_ETHER and the Pokecenter's two hidden events (hidden_events.asm).
  VERMILION_CITY: 'VermilionCity', VERMILION_POKECENTER: 'VermilionPokecenter', VERMILION_GYM: 'VermilionGym',
  CELADON_GYM: 'CeladonGym',
  FUCHSIA_GYM: 'FuchsiaGym',
  // C2 checkpoint-01: both hidden Kitchen trash cans and the Great Ball event (also indexed by hidden_item_coords.asm).
  SS_ANNE_KITCHEN: 'SSAnneKitchen',
  // C2 checkpoint-02: the lower-cabin Hyper Potion uses HiddenItems, which has no facing check.
  SS_ANNE_B1F_ROOMS: 'SSAnneB1FRooms',
  // C1 checkpoint-05: the two wall-picture popups (hidden_events.asm).
  POKEMON_FAN_CLUB: 'PokemonFanClub',
  // H1 checkpoint-02a: the Seafoam floors' three hidden items (hidden_events.asm:156-166); 1F and B1F have none.
  SEAFOAM_ISLANDS_B2F: 'SeafoamIslandsB2F', SEAFOAM_ISLANDS_B3F: 'SeafoamIslandsB3F', SEAFOAM_ISLANDS_B4F: 'SeafoamIslandsB4F',
  // G1 checkpoint-02a: the hidden ELIXER on Silph Co 5F.
  SILPH_CO_5F: 'SilphCo5F',
  SILPH_CO_9F: 'SilphCo9F',
  SILPH_CO_11F: 'SilphCo11F',
  // D1 checkpoint-01: the Center bench and PC (hidden_events.asm:215-217).
  ROCK_TUNNEL_POKECENTER: 'RockTunnelPokecenter',
  ROUTE_9: 'Route9',
  ROUTE_10: 'Route10',
  // E1 checkpoint-03: Route 12's hidden Hyper Potion at (2,63).
  ROUTE_12: 'Route12',
  // F1 checkpoint-04a: Route 17's five hidden items from hidden_item_coords.asm.
  ROUTE_17: 'Route17',
  // F1 checkpoint-03: Fuchsia Pokecenter PC and left-facing bench (hidden_events.asm:532-535).
  FUCHSIA_POKECENTER: 'FuchsiaPokecenter',
  // H2 checkpoint-01: Cinnabar Pokecenter bench and PC.
  CINNABAR_POKECENTER: 'CinnabarPokecenter',
  // H2 checkpoint-02: the Lab Fossil Room's two Pokecenter PCs.
  CINNABAR_LAB_FOSSIL_ROOM: 'CinnabarLabFossilRoom',
  // G1 checkpoint-01: Saffron Pokecenter bench and PC (hidden_events.asm:317-320).
  SAFFRON_POKECENTER: 'SaffronPokecenter',
  // D2 checkpoint-01: Lavender's Center bench/PC and Mr. Fuji's three magazine shelves.
  LAVENDER_POKECENTER: 'LavenderPokecenter',
  MR_FUJIS_HOUSE: 'MrFujisHouse',
  // D2 checkpoint-04: the hidden Elixer on 5F (hidden_events.asm:406-407).
  POKEMON_TOWER_5F: 'PokemonTower5F',
  // H2 checkpoint-03a: the four Mansion floors (their hidden events are the switches and three hidden items).
  POKEMON_MANSION_1F: 'PokemonMansion1F', POKEMON_MANSION_2F: 'PokemonMansion2F', POKEMON_MANSION_3F: 'PokemonMansion3F',
  POKEMON_MANSION_B1F: 'PokemonMansionB1F',
  // D3 checkpoint-01: Route 7–8 tunnel hidden items (hidden_events.asm:193-195).
  UNDERGROUND_PATH_WEST_EAST: 'UndergroundPathWestEast',
  // D3 checkpoint-02: City PP Up and Center/Hotel bench and PC interactions.
  CELADON_CITY: 'CeladonCity', CELADON_POKECENTER: 'CeladonPokecenter', CELADON_HOTEL: 'CeladonHotel',
  // D4 checkpoint-01: Game Corner slots followed by its hidden-coin spots.
  GAME_CORNER: 'GameCorner',
  // D4 checkpoint-05: the hidden Nugget on B3F.
  ROCKET_HIDEOUT_B3F: 'RocketHideoutB3F',
  // D4 checkpoint-06a: the hidden Super Potion on B4F.
  ROCKET_HIDEOUT_B4F: 'RocketHideoutB4F',
  // F2 checkpoint-01: the inaccessible hidden Nugget remains at its ROM coordinate outside the Gate map.
  SAFARI_ZONE_GATE: 'SafariZoneGate',
  COPYCATS_HOUSE_2F: 'CopycatsHouse2F', FIGHTING_DOJO: 'FightingDojo', SAFFRON_GYM: 'SaffronGym',
  // H2 checkpoint-04: the Gym's statue and six quiz machines.
  CINNABAR_GYM: 'CinnabarGym',
  VIRIDIAN_GYM: 'ViridianGym',
};
function pretEvents(): Record<string, { x: number; y: number; routine: string }[]> {
  const out: Record<string, { x: number; y: number; routine: string }[]> = {};
  let current: string | undefined;
  for (const line of readFileSync(resolve(REFS, 'data/events/hidden_events.asm'), 'utf8').split(/\r?\n/)) {
    const head = /^\thidden_events_for (\w+)/.exec(line);
    if (head) { current = head[1]; out[current] = []; continue; }
    const row = /^\thidden_(?:event|text_predef)\s+(\d+),\s+(\d+),\s+(\w+),/.exec(line);
    if (row && current) out[current].push({ x: Number(row[1]), y: Number(row[2]), routine: row[3] });
  }
  return out;
}
/** A routine's body: from its label to the next top-level label. */
function routineBody(routine: string): string {
  const dir = resolve(REFS, 'engine/events/hidden_events');
  const sources = [...readdirSync(dir).map(file => resolve(dir, file)), resolve(REFS, 'engine/events/hidden_items.asm'),
    resolve(REFS, 'engine/slots/game_corner_slots.asm'),
    // H2 checkpoint-03a: the Mansion switch routines are in their floors' script files.
    ...readdirSync(resolve(REFS, 'scripts')).filter(file => file.startsWith('PokemonMansion')).map(file => resolve(REFS, 'scripts', file))];
  for (const file of sources) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    const start = lines.findIndex(line => new RegExp(`^${routine}::?$`).test(line));
    if (start < 0) continue;
    const rest = lines.slice(start + 1);
    const end = rest.findIndex(line => /^\w+::?$/.test(line));
    return rest.slice(0, end < 0 ? undefined : end).join('\n');
  }
  throw new Error(`routine ${routine} not found`);
}

describe('hidden-event data', () => {
  const pret = pretEvents();

  it("every ROM hidden event on today's maps is in the data at pret's coordinates, in pret's order", () => {
    for (const map of MAPS) {
      const constant = Object.keys(MAP_CONSTANTS).find(key => MAP_CONSTANTS[key] === map);
      const rows = mapJson(map).hiddenEvents ?? [];
      const ours = rows.map(e => `${e.x},${e.y}`);
      if (map === 'RedsHouse1F') continue; // the TV: a bg_event the port keeps as two hidden-event rows (below)
      if (map === 'CeladonMansion2F' || map === 'CeladonMansionRoofHouse') continue; // bg_events from objects/*.asm, not hidden_events.asm.
      if (map === 'RocketHideoutB1F') {
        expect(ours).toEqual(['21,15']); // hidden PP UP at data/events/hidden_events.asm's row.
        continue;
      }
      if (map === 'RocketHideoutB4F') {
        expect(ours).toEqual(['25,1']); // hidden Super Potion at data/events/hidden_events.asm's row.
        continue;
      }
      if (map === 'Route11') {
        expect(ours).toEqual(['48,5']); // the Escape Rope is indexed by data/events/hidden_item_coords.asm.
        continue;
      }
      if (map === 'Route13') {
        expect(ours).toEqual(['1,14', '16,13']); // both hidden items are indexed by data/events/hidden_item_coords.asm.
        continue;
      }
      if (map === 'Route15Gate2F') {
        expect(ours).toEqual(['1,2']); // Route15GateLeftBinoculars in data/events/hidden_events.asm.
        continue;
      }
      if (map === 'SafariZoneWest') {
        expect(ours).toEqual(['6,5']); // Hidden REVIVE from data/events/hidden_events.asm:140-142.
        continue;
      }
      expect([map, ours]).toEqual([map, constant ? pret[constant].map(e => `${e.x},${e.y}`) : []]);
    }
    expect(Object.keys(MAP_CONSTANTS).every(constant => constant in pret)).toBe(true);
    expect('REDS_HOUSE_1F' in pret).toBe(false);
  });

  it('Celadon Mansion background events follow their object tables', () => {
    expect(mapJson('CeladonMansion2F').hiddenEvents).toEqual([
      { x: 0, y: 5, scriptId: 'POKECENTER_PC', facing: 'up' },
    ]);
    expect(mapJson('CeladonMansionRoofHouse').hiddenEvents).toEqual([
      { x: 3, y: 0, scriptId: 'CELADON_MANSION_BLACKBOARD' },
      { x: 4, y: 0, scriptId: 'CELADON_MANSION_BLACKBOARD' },
      { x: 3, y: 4, scriptId: 'CELADON_MANSION_NOTEBOOK' },
    ]);
  });

  it('`facing` is present exactly where the routine tests the facing, with the facing it requires', () => {
    const seen = new Set<string>();
    for (const [constant, map] of Object.entries(MAP_CONSTANTS)) {
      const ours = mapJson(map).hiddenEvents ?? [];
      pret[constant].forEach((event, i) => {
        seen.add(event.routine);
        expect([map, event.routine, ours[i].facing]).toEqual([map, event.routine, FACING_ROUTINES[event.routine]]);
      });
    }
    // and the table is the ASM's: a routine reads the facing byte if and only if it is listed
    for (const routine of seen) {
      expect([routine, /wSpritePlayerStateData1FacingDirection/.test(routineBody(routine))])
        .toEqual([routine, routine in FACING_ROUTINES]);
    }
    expect([...seen].filter(routine => routine in FACING_ROUTINES).sort()).toEqual(Object.keys(FACING_ROUTINES).sort());
    for (const routine of ['OpenPokemonCenterPC', 'GymStatues', 'DisplayOakLabEmailText']) {
      expect(routineBody(routine)).toMatch(/cp SPRITE_FACING_UP\n\tret nz/);
    }
    // PrintBenchGuyText compares with its table's byte: SPRITE_FACING_LEFT on every row
    const bench = readFileSync(resolve(REFS, 'data/events/bench_guys.asm'), 'utf8').split(/\r?\n/).filter(line => /^\tbench_guy_text /.test(line));
    expect(bench.length).toBeGreaterThan(0);
    expect(bench.every(line => /,\s+SPRITE_FACING_LEFT,/.test(line))).toBe(true);
  });

  it("Red's house TV keeps two rows without a facing: RedsHouse1FTVText reads the facing itself", () => {
    expect((mapJson('RedsHouse1F').hiddenEvents ?? []).map(e => [e.x, e.y, e.facing])).toEqual([[3, 1, undefined], [3, 1, undefined]]);
  });
});

// ── the lookup and the routines ─────────────────────────────────────────────

describe('CheckForHiddenEvent', () => {
  it('takes the first row when hidden events share a step', async () => {
    const s = await scene('RedsHouse1F');
    const rows = s.gameMap.mapData!.hiddenEvents!;
    expect(rows.map(e => [e.x, e.y])).toEqual([[3, 1], [3, 1]]);
    expect(s.gameMap.getHiddenEventAt(3, 1)).toBe(rows[0]);
  });

  it("Red's PC answers any facing: OpenRedsPC has no facing test (only the step below can be stood on)", async () => {
    const s = await scene('RedsHouse2F');
    expect(press(s, 0, 2, 'up')).toEqual({ scriptId: 'RED_PC' });
    for (const facing of ['down', 'left', 'right'] as const) expect(pressFacing(s, 0, 1, facing)).toEqual({ scriptId: 'RED_PC' });
  });

  it("Blue's House: a bookcase reads from the side too", async () => {
    const s = await scene('BluesHouse');
    expect(press(s, 1, 2, 'up')).toEqual({ program: 'BookcaseText', preDialogue: true });
    expect(press(s, 2, 1, 'left')).toEqual({ program: 'BookcaseText', preDialogue: true });
    expect(press(s, 6, 1, 'right')).toEqual({ program: 'BookcaseText', preDialogue: true });
  });

  it("Oak's e-mail from the side: the routine returns, and nothing else answers, not even a sprite on that step", async () => {
    const s = await scene('OaksLab');
    const onDesk = new Npc({ id: 'witness', sprite: 'girl', x: 1, y: 1, movement: 'stay', dialogue: 'hello' });
    expect(press(s, 1, 2, 'up', [onDesk])).toEqual({ program: 'OakLabEmailText', preDialogue: true });
    for (const facing of ['down', 'left', 'right'] as const) expect(pressFacing(s, 1, 1, facing, [onDesk])).toBeNull();
    // the same sprite answers where no hidden event is in front
    onDesk.x = 3 * 16; onDesk.y = 2 * 16;
    expect(press(s, 3, 3, 'up', [onDesk])).toMatchObject({ npc: onDesk });
  });

  it('the Pokécenter PC and the Gym statues answer facing up only, and a wrong facing ends the interaction', async () => {
    const center = await scene('ViridianPokecenter');
    expect(press(center, 13, 4, 'up')).toEqual({ scriptId: 'POKECENTER_PC' });
    expect(press(center, 12, 3, 'right')).toBeNull();
    for (const facing of ['down', 'left'] as const) expect(pressFacing(center, 13, 3, facing)).toBeNull();
    const gym = await scene('PewterGym');
    expect(press(gym, 3, 11, 'up')).toEqual({ scriptId: 'PEWTER_GYM_STATUES' });
    expect(press(gym, 4, 10, 'left')).toBeNull();
    expect(press(gym, 2, 10, 'right')).toBeNull();
    const celadon = await scene('CeladonGym');
    expect(press(celadon, 3, 16, 'up')).toEqual({ scriptId: 'CELADON_GYM_STATUES' });
    expect(pressFacing(celadon, 3, 15, 'left')).toBeNull();
    const fuchsia = await scene('FuchsiaGym');
    expect(press(fuchsia, 3, 16, 'up')).toEqual({ scriptId: 'FUCHSIA_GYM_STATUES' });
    expect(press(fuchsia, 6, 16, 'up')).toEqual({ scriptId: 'FUCHSIA_GYM_STATUES' });
    expect(pressFacing(fuchsia, 3, 15, 'right')).toBeNull();
    const saffron = await scene('SaffronGym');
    expect(press(saffron, 9, 16, 'up')).toEqual({ scriptId: 'SAFFRON_GYM_STATUES' });
    expect(press(saffron, 8, 15, 'right')).toBeNull();
  });

  it.each(['ViridianPokecenter', 'PewterPokecenter'])('%s: the bench guy answers from the right; no other side can be stood on', async map => {
    const s = await scene(map);
    expect(press(s, 1, 4, 'left')).toMatchObject({ program: `${map === 'ViridianPokecenter' ? 'ViridianCity' : 'PewterCity'}PokecenterBenchGuyText` });
    // PrintBenchGuyText's wrong-facing loop is the cartridge's bug (it loops without `inc hl`); it is not ported.
    // This fails if a map ever lets the player face the bench guy from above or below.
    expect([s.gameMap.isWalkable(0, 3 * 2), s.gameMap.isWalkable(0, 5 * 2)]).toEqual([false, false]);
  });

  it("Red's house TV is found from every side", async () => {
    const s = await scene('RedsHouse1F');
    expect(press(s, 3, 2, 'up')).toEqual({ scriptId: 'REDSHOUSE1F_TV' });
    expect(press(s, 4, 1, 'left')).toEqual({ scriptId: 'REDSHOUSE1F_TV' });
    expect(press(s, 2, 1, 'right')).toEqual({ scriptId: 'REDSHOUSE1F_TV' });
    expect(pressFacing(s, 3, 1, 'down')).toEqual({ scriptId: 'REDSHOUSE1F_TV' });
  });
});
