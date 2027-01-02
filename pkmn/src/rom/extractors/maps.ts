// Extract map data from ROM → same format as data/maps/*.json
// Reads structural data (header, blocks, connections, warps, NPC positions) from ROM binary.
// Text content is read from ROM via TextPointers table → text_far pointer chain.
// Per-map metadata provides NPC ids and structural overrides, but NO copyrighted text.

import { BinaryReader } from '../binary_reader';
import { MAP_HEADER_PTRS, MAP_HEADER_BANKS, MAP_TEXT_PTRS, PICK_UP_ITEM_TEXT_ADDR, symToOffset } from '../rom_offsets';
import { decodeMapText } from './text';
import { TEXT_POINTER_TABLES, TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

// ── Constants ───────────────────────────────────────────────────

/** Map constant ID → PascalCase name (extracted maps and named warp references). */
const MAP_ID_TO_NAME: Record<number, string> = {
  0x00: 'PalletTown',
  0x01: 'ViridianCity',
  0x02: 'PewterCity',
  0x03: 'CeruleanCity',
  0x04: 'LavenderTown',
  0x05: 'VermilionCity',
  // D3 checkpoint-02: Celadon and its in-scope buildings, plus the scenery strip.
  0x06: 'CeladonCity',
  // H2 checkpoint-01: Cinnabar Island and its two buildings.
  0x08: 'CinnabarIsland',
  // I1 checkpoint-03: Indigo Plateau outdoors.
  0x09: 'IndigoPlateau',
  // I2 checkpoint-01: the League lobby and first three rooms.
  0xAE: 'IndigoPlateauLobby',
  // I1 checkpoint-04a: Victory Road's three floors (scripts/VictoryRoad1F.asm, 2F.asm, 3F.asm).
  0x6C: 'VictoryRoad1F',
  0xC2: 'VictoryRoad2F',
  0xC6: 'VictoryRoad3F',
  0xF5: 'LoreleisRoom',
  0xF6: 'BrunosRoom',
  // I2 checkpoint-02: Lance's room and the Champion's room, between Bruno's and Agatha's in the name table.
  0x71: 'LancesRoom',
  0x78: 'ChampionsRoom',
  0xF7: 'AgathasRoom',
  // H2 checkpoint-02: the Lab and its three rooms.
  0xA7: 'CinnabarLab',
  0xA8: 'CinnabarLabTradeRoom',
  0xA9: 'CinnabarLabMetronomeRoom',
  0xAA: 'CinnabarLabFossilRoom',
  // H2 checkpoint-03a: Pokémon Mansion's four floors (constants/map_constants.asm).
  0xA5: 'PokemonMansion1F',
  0xD6: 'PokemonMansion2F',
  0xD7: 'PokemonMansion3F',
  0xD8: 'PokemonMansionB1F',
  // H2 checkpoint-04: Blaine's Gym.
  0xA6: 'CinnabarGym',
  // Keep $87 absent: CeladonCity's original UnknownMap_135 doorway is resolved at runtime.
  0xC7: 'RocketHideoutB1F',
  0xC8: 'RocketHideoutB2F',
  0xC9: 'RocketHideoutB3F',
  0xCA: 'RocketHideoutB4F',
  0xCB: 'RocketHideoutElevator',
  0xD9: 'SafariZoneEast',
  0xDA: 'SafariZoneNorth',
  0xDB: 'SafariZoneWest',
  0xDC: 'SafariZoneCenter',
  0xDD: 'SafariZoneCenterRestHouse',
  0xDE: 'SafariZoneSecretHouse',
  0xDF: 'SafariZoneWestRestHouse',
  0xE0: 'SafariZoneEastRestHouse',
  0xE1: 'SafariZoneNorthRestHouse',
  // D3 checkpoint-06: Erika's Gym.
  0x86: 'CeladonGym',
  // D3 checkpoint-03: the five Celadon Mansion floors.
  0x80: 'CeladonMansion1F',
  0x81: 'CeladonMansion2F',
  0x82: 'CeladonMansion3F',
  0x83: 'CeladonMansionRoof',
  0x84: 'CeladonMansionRoofHouse',
  // D3 checkpoint-04: the five Dept Store floors and roof.
  0x7A: 'CeladonMart1F',
  0x7B: 'CeladonMart2F',
  0x7C: 'CeladonMart3F',
  0x7D: 'CeladonMart4F',
  0x7E: 'CeladonMartRoof',
  // D3 checkpoint-05: the elevator's panel and runtime return mat.
  0x7F: 'CeladonMartElevator',
  0x88: 'CeladonMart5F',
  0x1B: 'Route16',
  0x1C: 'Route17',
  // H1 checkpoint-01: Routes 19–20 and the Summer Beach House.
  0x1E: 'Route19',
  0x1F: 'Route20',
  // F1 checkpoint-04b: Cycling Road's east end and its two gate floors.
  0x1D: 'Route18',
  0xBE: 'Route18Gate1F',
  0xBF: 'Route18Gate2F',
  // F1 checkpoint-02 (scripts/Route13.asm through Route15Gate2F.asm).
  0x18: 'Route13',
  0x19: 'Route14',
  0x1A: 'Route15',
  0xB8: 'Route15Gate1F',
  0xB9: 'Route15Gate2F',
  // F1 checkpoint-03 (Fuchsia City and the five buildings in scope).
  0x07: 'FuchsiaCity',
  // G1 checkpoint-01 (Saffron City and its four ordinary buildings).
  0x0A: 'SaffronCity',
  // G2 checkpoint-01 (Copycat's House and the Fighting Dojo).
  0xAF: 'CopycatsHouse1F',
  0xB0: 'CopycatsHouse2F',
  0xB1: 'FightingDojo',
  0xB2: 'SaffronGym',
  // G1 checkpoint-02a (Silph Co 1F–5F).
  0xB5: 'SilphCo1F',
  0xCF: 'SilphCo2F',
  0xD0: 'SilphCo3F',
  0xD1: 'SilphCo4F',
  0xD2: 'SilphCo5F',
  // G1 checkpoint-03 (Silph Co 6F–10F and the elevator).
  0xD3: 'SilphCo6F',
  0xD4: 'SilphCo7F',
  0xD5: 'SilphCo8F',
  0xE9: 'SilphCo9F',
  0xEA: 'SilphCo10F',
  // G1 checkpoint-04: Silph Co 11F.
  0xEB: 'SilphCo11F',
  0xEC: 'SilphCoElevator',
  0xB3: 'SaffronPidgeyHouse',
  0xB4: 'SaffronMart',
  0xB6: 'SaffronPokecenter',
  0xB7: 'MrPsychicsHouse',
  // F1 checkpoint-05: Koga's Gym.
  0x9D: 'FuchsiaGym',
  0x98: 'FuchsiaMart',
  0x99: 'FuchsiaBillsGrandpasHouse',
  0x9A: 'FuchsiaPokecenter',
  0x9B: 'WardensHouse',
  // F2 checkpoint-01 opens the Safari entrance and its first area.
  0x9C: 'SafariZoneGate',
  0x9E: 'FuchsiaMeetingRoom',
  0xA4: 'FuchsiaGoodRodHouse',
  // H2 checkpoint-01: the island's Pokecenter and Mart; its Lab and Gym remain unresolved.
  0xAB: 'CinnabarPokecenter',
  0xAC: 'CinnabarMart',
  // F1 checkpoint-01 (scripts/Route11.asm and Route11Gate{1,2}F.asm).
  0x16: 'Route11',
  0x54: 'Route11Gate1F',
  0x56: 'Route11Gate2F',
  0x17: 'Route12',
  0x85: 'CeladonPokecenter',
  0x8A: 'CeladonDiner',
  0x8B: 'CeladonChiefHouse',
  0x8C: 'CeladonHotel',
  0x5E: 'VermilionDock',
  0x5F: 'SSAnne1F',
  0x60: 'SSAnne2F',
  0x61: 'SSAnne3F',
  0x62: 'SSAnneB1F',
  0x63: 'SSAnneBow',
  0x64: 'SSAnneKitchen',
  0x65: 'SSAnneCaptainsRoom',
  0x66: 'SSAnne1FRooms',
  0x67: 'SSAnne2FRooms',
  0x68: 'SSAnneB1FRooms',
  0x8E: 'PokemonTower1F',
  0x8F: 'PokemonTower2F',
  0x90: 'PokemonTower3F',
  0x91: 'PokemonTower4F',
  0x92: 'PokemonTower5F',
  0x93: 'PokemonTower6F',
  0x94: 'PokemonTower7F',
  0x0C: 'Route1',
  0x0E: 'Route3',
  0x0F: 'Route4',
  0x14: 'Route9',
  0x15: 'Route10',
  0x3B: 'MtMoon1F',
  0x3C: 'MtMoonB1F',
  0x3D: 'MtMoonB2F',
  0x21: 'Route22',
  0x22: 'Route23',    // Referenced by Route22 connection
  0x23: 'Route24',
  0x24: 'Route25',
  0x25: 'RedsHouse1F',
  0x26: 'RedsHouse2F',
  0x27: 'BluesHouse',
  0x28: 'OaksLab',
  0x29: 'ViridianPokecenter',
  0x2A: 'ViridianMart',
  0x2B: 'ViridianSchoolHouse',
  0x2C: 'ViridianNicknameHouse',
  0x2D: 'ViridianGym',      // Referenced by ViridianCity warp
  0xC1: 'Route22Gate',      // Referenced by Route22 warp
  // V1 — Route 2 + Viridian Forest
  0x0D: 'Route2',
  0x2E: 'DiglettsCaveRoute2',
  0x2F: 'ViridianForestNorthGate',
  0x30: 'Route2TradeHouse',
  0x31: 'Route2Gate',
  0x32: 'ViridianForestSouthGate',
  0x33: 'ViridianForest',
  0xC5: 'DiglettsCave',
  0x55: 'DiglettsCaveRoute11',
  0xE8: 'RockTunnelB1F',
  // H1 checkpoint-02a: the five Seafoam Islands floors (constants/map_constants.asm).
  0xC0: 'SeafoamIslands1F',
  0x9F: 'SeafoamIslandsB1F',
  0xA0: 'SeafoamIslandsB2F',
  0xA1: 'SeafoamIslandsB3F',
  0xA2: 'SeafoamIslandsB4F',
  // V2 Pewter; V3 Museum + Gym; B1 Route 4 and its Pokécenter.
  0x34: 'Museum1F',
  0x35: 'Museum2F',
  0x36: 'PewterGym',
  0x41: 'CeruleanGym',
  0x37: 'PewterNidoranHouse',
  0x38: 'PewterMart',
  0x39: 'PewterSpeechHouse',
  0x3A: 'PewterPokecenter',
  0x44: 'MtMoonPokecenter',
  0x51: 'RockTunnelPokecenter',
  0x52: 'RockTunnel1F',
  0x40: 'CeruleanPokecenter',
  0x43: 'CeruleanMart',
  0x3E: 'CeruleanTrashedHouse',
  0x3F: 'CeruleanMelaniesHouse',
  0x42: 'BikeShop',
  0x58: 'BillsHouse',
  0x59: 'VermilionPokecenter',
  0x5A: 'PokemonFanClub',
  0x5B: 'VermilionMart',
  0x5C: 'VermilionGym',
  // C1 checkpoint-04: the three small Vermilion houses (constants/map_constants.asm).
  0x5D: 'VermilionPidgeyHouse',
  0xA3: 'VermilionOldRodHouse',
  0xC4: 'VermilionTradeHouse',
  0xE6: 'CeruleanBadgeHouse',
  0xF8: 'SummerBeachHouse',
  // D2 checkpoint-01: Lavender's Pokecenter, houses and Mart. Pokemon Tower ($8E) remains unnamed until CP2.
  0x8D: 'LavenderPokecenter',
  0x95: 'MrFujisHouse',
  0x96: 'LavenderMart',
  0x97: 'LavenderCuboneHouse',
  0xE5: 'NameRatersHouse',
  // C1 checkpoint-01: Route 5, the Saffron guard's gate and the Underground Path entrance (constants/map_constants.asm)
  0x48: 'Daycare',
  0x10: 'Route5',
  0x46: 'Route5Gate',
  0x47: 'UndergroundPathRoute5',
  // C1 checkpoint-02: Route 6, its gate, the Route 6 Underground Path entrance and the tunnel between them
  0x11: 'Route6',
  0x49: 'Route6Gate',
  0x4A: 'UndergroundPathRoute6',
  0x77: 'UndergroundPathNorthSouth',
  // D3 checkpoint-01: Routes 7–8, their gates and the west–east Underground Path.
  0x12: 'Route7',
  0x13: 'Route8',
  0x4C: 'Route7Gate',
  0x4D: 'UndergroundPathRoute7',
  0x4F: 'Route8Gate',
  0x50: 'UndergroundPathRoute8',
  0x79: 'UndergroundPathWestEast',
  // E1 checkpoint-02 (scripts/Route16Gate1F.asm and Route16Gate2F.asm).
  0xBA: 'Route16Gate1F',
  0xBB: 'Route16Gate2F',
  0xBC: 'Route16FlyHouse',
  // E1 checkpoint-03 (scripts/Route12.asm and Route12Gate{1,2}F.asm).
  0x57: 'Route12Gate1F',
  0xC3: 'Route12Gate2F',
  // E1 checkpoint-04 (scripts/Route12SuperRodHouse.asm).
  0xBD: 'Route12SuperRodHouse',
  // Additional maps referenced by connections but not extracted
  0x20: 'Route21',
};

/** Tileset byte ID → JSON tileset name string */
const TILESET_NAMES: Record<number, string> = {
  0: 'OVERWORLD',
  1: 'REDS_HOUSE_1',
  2: 'MART',
  3: 'FOREST',
  4: 'REDS_HOUSE_2',
  5: 'DOJO',
  6: 'POKECENTER',
  7: 'GYM',
  8: 'HOUSE',
  9: 'FOREST_GATE',
  10: 'MUSEUM',
  11: 'UNDERGROUND',
  12: 'GATE',
  13: 'SHIP',
  14: 'SHIP_PORT',
  15: 'CEMETERY',
  16: 'INTERIOR',
  17: 'CAVERN',
  18: 'LOBBY',
  19: 'MANSION',
  20: 'LAB',
  21: 'CLUB',
  22: 'FACILITY',
  23: 'PLATEAU',
  24: 'BEACH_HOUSE',
};

/** Sprite byte ID → JSON sprite name string. Canonical engine asset names. */
export const SPRITE_NAMES: Record<number, string> = {
  0x01: 'red',
  0x02: 'blue',
  0x03: 'prof',
  0x04: 'youngster',
  0x05: 'monster',
  0x06: 'cooltrainer_f',
  0x07: 'cooltrainer_m',
  0x08: 'little_girl',
  0x09: 'bird',
  0x0A: 'middle_aged_man',
  0x0B: 'gambler',
  0x0C: 'super_nerd',
  0x0D: 'girl',
  0x0E: 'hiker',
  0x0F: 'beauty',
  0x10: 'gentleman',
  0x11: 'daisy',
  0x12: 'biker',
  0x13: 'sailor',
  0x14: 'cook',
  0x15: 'bike_shop_clerk',
  0x16: 'mr_fuji',
  0x17: 'giovanni',
  0x18: 'rocket',
  0x19: 'channeler',
  0x1A: 'waiter',
  0x1B: 'silph_worker_f',
  0x1C: 'middle_aged_woman',
  0x1D: 'brunette_girl',
  0x1E: 'lance',
  0x20: 'scientist',
  0x21: 'rocker',
  0x22: 'swimmer',
  0x23: 'safari_zone_worker',
  0x24: 'gym_guide',
  0x25: 'gramps',
  0x26: 'clerk',
  0x27: 'fishing_guru',
  0x28: 'granny',
  0x29: 'nurse',
  0x2A: 'link_receptionist',
  0x2B: 'silph_president',
  0x2C: 'silph_worker_m',
  0x2D: 'warden',
  0x2E: 'captain',
  0x2F: 'fisher',
  0x30: 'koga',
  0x31: 'guard',
  0x33: 'mom',
  0x34: 'balding_guy',
  0x35: 'little_boy',
  0x37: 'gameboy_kid',
  0x38: 'fairy',
  0x39: 'agatha',
  0x3A: 'bruno',
  0x3B: 'lorelei',
  0x3C: 'seel',
  0x3D: 'pikachu',
  0x3E: 'officer_jenny',
  0x3F: 'sandshrew',
  0x40: 'oddish',
  0x41: 'bulbasaur',
  0x42: 'jigglypuff',
  0x43: 'clefairy',
  0x44: 'chansey',
  0x45: 'jessie',
  0x46: 'james',
  0x47: 'poke_ball',
  0x48: 'fossil',
  0x49: 'boulder',
  0x4A: 'paper',
  0x4B: 'pokedex',
  0x4C: 'clipboard',
  0x4D: 'snorlax',
  0x4F: 'old_amber', // SPRITE_OLD_AMBER (Museum 1F, V3)
  0x52: 'gambler_asleep',
};

/** Connection direction bit masks (in order: NORTH, SOUTH, WEST, EAST) */
const CONNECTION_BITS = [
  { bit: 8, direction: 'north' },
  { bit: 4, direction: 'south' },
  { bit: 2, direction: 'west' },
  { bit: 1, direction: 'east' },
] as const;

/** Connection data size in bytes per direction */
const CONNECTION_SIZE = 11;

// ── ROM Text Reading ─────────────────────────────────────────

/** TX_FAR opcode — text_far handler stores a 3-byte far pointer after this byte */
const TX_FAR = 0x17;

/**
 * Read text for a given text ID from a map's TextPointers table.
 * Follows: TextPointers[textId] → handler offset → text_far 3-byte pointer → actual text.
 * Returns the decoded text string, or '' if the handler isn't a simple text_far.
 */
function readMapText(rom: BinaryReader, mapName: string, textId: number): string {
  const textPtrs = MAP_TEXT_PTRS[mapName];
  if (!textPtrs || textId < 1 || textId > textPtrs.count) return '';

  // Read the 2-byte pointer for this text ID (1-based: first entry = textId 1)
  const ptrOffset = textPtrs.offset + (textId - 1) * 2;
  const handlerAddr = rom.readWord(ptrOffset);
  const handlerOffset = rom.resolvePointer(textPtrs.bank, handlerAddr);

  // Check if handler starts with TX_FAR (0x17)
  const firstByte = rom.readByte(handlerOffset);
  if (firstByte === TX_FAR) {
    // Read 3-byte far pointer: addr_lo, addr_hi, bank
    const farAddrLo = rom.readByte(handlerOffset + 1);
    const farAddrHi = rom.readByte(handlerOffset + 2);
    const farBank = rom.readByte(handlerOffset + 3);
    const farAddr = (farAddrHi << 8) | farAddrLo;
    const textOffset = rom.resolvePointer(farBank, farAddr);
    return decodeMapText(rom, textOffset);
  }

  // For text_asm (0x08) handlers, scan for the FIRST text_far within ~80 bytes.
  // This handles common patterns: event flag checks, jr/jp branches, then text_far.
  // Heuristic: the first TX_FAR found with valid-looking text is the default dialogue.
  if (firstByte === 0x08) {
    for (let i = 1; i < 80; i++) {
      if (rom.readByte(handlerOffset + i) === TX_FAR) {
        const farAddrLo = rom.readByte(handlerOffset + i + 1);
        const farAddrHi = rom.readByte(handlerOffset + i + 2);
        const farBank = rom.readByte(handlerOffset + i + 3);
        // Sanity: bank should be in valid range (0x00-0x3F for 1MB ROM)
        if (farBank > 0x3F) continue;
        const farAddr = (farAddrHi << 8) | farAddrLo;
        // Sanity: address should be in banked range (0x4000-0x7FFF)
        if (farAddr < 0x4000 || farAddr > 0x7FFF) continue;
        const textOffset = rom.resolvePointer(farBank, farAddr);
        const text = decodeMapText(rom, textOffset);
        if (text.length > 3) return text;
      }
    }
  }

  return '';  // couldn't extract text
}

// ── JSON output types ──────────────────────────────────────────

export interface MapConnection {
  direction: string;
  mapName: string;
  offset: number;
}

export interface MapWarp {
  x: number;
  y: number;
  destMap: string;
  destWarpId: number;
}

export interface MapSign {
  textId?: number;
  x: number;
  y: number;
  text: string;
}

export interface MapHiddenEvent {
  x: number;
  y: number;
  text?: string;
  textOffset?: number;  // ROM offset for text reading (numbers, not copyrightable)
  /** The routine's predef text program (text_programs.json); A5b7g2 runs it instead of `text`. */
  program?: string;
  facing?: string;
  argument?: number;
  scriptId?: string;
  item?: string;
  flag?: string;
}

export interface MapNpc {
  textId?: number;
  /** The object's 1-based place in the map's object_event list: its sprite slot and the toggle table's object id
   *  (data/maps/toggleable_objects.asm). V5c checkpoint-02. */
  objectId: number;
  id: string;
  sprite: string;
  x: number;
  y: number;
  movement: string;
  /** Nonstandard object-event byte 2 values are retained for live movement routines (e.g. boulders). */
  movementByte2?: number;
  direction?: string;
  walkDir?: string;
  object?: boolean;
  dialogue: string;
  shopItems?: string[];
  /** Item balls: the item they hold (A1 makes them collectible). */
  item?: string;
  /** Standard map trainers (see readTrainerHeader). `dialogue` is the before-battle text. */
  trainerClass?: string;      // trainers.json key, e.g. "BUG_CATCHER"
  trainerParty?: number;      // 0-based index into that class's parties
  sightRange?: number;        // header byte 1 >> 4: steps TrainerEngage sees (0 = talk only)
  endBattleText?: string;     // in battle after "PLAYER defeated CLASS!", shown as "CLASS: " + text
  endBattleTextLabels?: { win: string; lose: string };
  afterBattleText?: string;   // talking to the trainer once beaten
}

export interface MapData {
  name: string;
  width: number;
  height: number;
  tileset: string;
  connections: MapConnection[];
  blocks: number[];
  borderBlock: number;
  warps: MapWarp[];
  signs: MapSign[];
  hiddenEvents?: MapHiddenEvent[];
  npcs: MapNpc[];
}

// ── Per-map metadata (data not extractable from ROM binary) ────

/** Curated NPC metadata per map: identifiers, in the map's object_event order.
 *  Facing and the walk range come from the movement bytes (objectFacing), not from here.
 *  Dialogue text is read from ROM via TextPointers, NOT hardcoded here.
 *  Optional dialogue override is only for demo-only custom text (not from ROM). */
interface NpcMeta {
  id: string;
  dialogue?: string;  // only used for demo-custom text NOT from ROM
  textOffset?: number;  // ROM offset fallback for complex text_asm handlers
  object?: boolean;
  /** Text comes from engine code (e.g. OaksAideScript, an in-game trade), so emit no
   *  dialogue: the TextPointers fallback would pick up the wrong text. */
  scripted?: boolean;
}

/** Per-map metadata: structural overrides and text offsets.
 *  All text is read from ROM at runtime — no copyrighted strings in code. */
interface MapMeta {
  connectionFilter?: string[];
  connectionOrder?: string[];
  signTextOffsets: number[];  // ROM offsets for each sign's text (from sym file)
  /** Text IDs whose bg events call an engine text script rather than printing a ROM string. */
  scriptSignTextIds?: number[];
  npcs: NpcMeta[];
  hiddenEvents?: MapHiddenEvent[];
}

const MAP_METADATA: Record<string, MapMeta> = {
  PalletTown: {
    signTextOffsets: [
      symToOffset(0x2d, 0x4420), // OAK POKEMON RESEARCH LAB
      symToOffset(0x2d, 0x4437), // PALLET TOWN sign
      symToOffset(0x2d, 0x4462), // PLAYER's house
      symToOffset(0x2d, 0x446d), // RIVAL's house
    ],
    npcs: [
      { id: 'prof' },
      { id: 'girl' },
      { id: 'fisher' },
    ] },
  Route1: {
    signTextOffsets: [symToOffset(0x28, 0x6d32)],
    npcs: [
      { id: 'youngster1', textOffset: symToOffset(0x28, 0x6bd1) },
      { id: 'youngster2', textOffset: symToOffset(0x28, 0x6cb1) },
    ] },
  Route22: {
    connectionOrder: ['east', 'north'],
    signTextOffsets: [symToOffset(0x29, 0x6c41)],
    // RIVAL1 / RIVAL2 stay toggle-hidden until the Route 22 rival battles (I1).
    // Upstream's invented "end of the demo" Blue was removed in V1e.
    npcs: [
      { id: 'rival1' },
      { id: 'rival2' },
    ],
  },
  // I1 checkpoint-03 (scripts/Route22Gate.asm; scripts/Route23.asm; scripts/IndigoPlateau.asm).
  Route22Gate: {
    signTextOffsets: [],
    npcs: [{ id: 'guard', scripted: true }],
  },
  Route23: {
    connectionOrder: ['north', 'south'],
    signTextOffsets: [symToOffset(0x29, 0x6d3b)],
    hiddenEvents: [
      { x: 9, y: 44, item: 'FULL_RESTORE', flag: 'HIDDEN_ITEM_ROUTE_23_FULL_RESTORE' },
      { x: 19, y: 70, item: 'ULTRA_BALL', flag: 'HIDDEN_ITEM_ROUTE_23_ULTRA_BALL' },
      { x: 8, y: 90, item: 'MAX_ETHER', flag: 'HIDDEN_ITEM_ROUTE_23_MAX_ETHER' },
    ],
    npcs: [
      { id: 'guard1', scripted: true }, { id: 'guard2', scripted: true },
      { id: 'swimmer1', scripted: true }, { id: 'swimmer2', scripted: true },
      { id: 'guard3', scripted: true }, { id: 'guard4', scripted: true }, { id: 'guard5', scripted: true },
    ],
  },
  IndigoPlateau: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 8, y: 13, program: 'IndigoPlateauHQText', textOffset: symToOffset(0x27, 0x6db9), facing: 'up' },
      { x: 11, y: 13, program: 'IndigoPlateauHQText', textOffset: symToOffset(0x27, 0x6db9), facing: 'up' },
    ],
    npcs: [],
  },
  // I2 checkpoint-01 (scripts/IndigoPlateauLobby.asm; data/maps/objects/IndigoPlateauLobby.asm).
  IndigoPlateauLobby: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 15, y: 7, scriptId: 'POKECENTER_PC', facing: 'up' }],
    npcs: [
      { id: 'nurse', scripted: true }, { id: 'gym_guide' }, { id: 'cooltrainer_f' }, { id: 'clerk' },
      { id: 'link_receptionist', scripted: true }, { id: 'chansey', scripted: true },
    ],
  },
  LoreleisRoom: { signTextOffsets: [], npcs: [{ id: 'lorelei' }] },
  BrunosRoom: { signTextOffsets: [], npcs: [{ id: 'bruno' }] },
  AgathasRoom: { signTextOffsets: [], npcs: [{ id: 'agatha' }] },
  // I2 checkpoint-02 (scripts/LancesRoom.asm, ChampionsRoom.asm; data/maps/objects/LancesRoom.asm, ChampionsRoom.asm).
  LancesRoom: { signTextOffsets: [], npcs: [{ id: 'lance' }] },
  ChampionsRoom: { signTextOffsets: [], npcs: [{ id: 'rival' }, { id: 'oak' }] },
  // I1 checkpoint-04a (scripts/VictoryRoad1F.asm, 2F.asm, 3F.asm; data/maps/objects/VictoryRoad*.asm). MOLTRES is 04b's.
  VictoryRoad1F: {
    signTextOffsets: [],
    npcs: [
      { id: 'cooltrainer_f' }, { id: 'cooltrainer_m' },
      { id: 'tm_sky_attack', scripted: true }, { id: 'rare_candy', scripted: true },
      { id: 'boulder1', object: true }, { id: 'boulder2', object: true }, { id: 'boulder3', object: true },
    ],
  },
  VictoryRoad2F: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 5, y: 2, item: 'ULTRA_BALL', flag: 'HIDDEN_ITEM_VICTORY_ROAD_2F_ULTRA_BALL' },
      { x: 26, y: 7, item: 'FULL_RESTORE', flag: 'HIDDEN_ITEM_VICTORY_ROAD_2F_FULL_RESTORE' },
    ],
    npcs: [
      { id: 'hiker' }, { id: 'super_nerd1' }, { id: 'cooltrainer_m' }, { id: 'super_nerd2' }, { id: 'super_nerd3' },
      { id: 'moltres', scripted: true },
      { id: 'tm_submission', scripted: true }, { id: 'full_heal', scripted: true },
      { id: 'tm_mega_kick', scripted: true }, { id: 'guard_spec', scripted: true },
      { id: 'boulder1', object: true }, { id: 'boulder2', object: true }, { id: 'boulder3', object: true },
    ],
  },
  VictoryRoad3F: {
    signTextOffsets: [],
    npcs: [
      { id: 'cooltrainer_m1' }, { id: 'cooltrainer_f1' }, { id: 'cooltrainer_m2' }, { id: 'cooltrainer_f2' },
      { id: 'max_revive', scripted: true }, { id: 'tm_explosion', scripted: true },
      { id: 'boulder1', object: true }, { id: 'boulder2', object: true },
      { id: 'boulder3', object: true }, { id: 'boulder4', object: true },
    ],
  },
  ViridianCity: {
    signTextOffsets: [
      symToOffset(0x2d, 0x496a), // VIRIDIAN CITY sign
      symToOffset(0x2d, 0x4997), // TRAINER TIPS 1
      symToOffset(0x2d, 0x49fa), // TRAINER TIPS 2
      symToOffset(0x26, 0x40d2), // POKEMON MART sign
      symToOffset(0x26, 0x40fc), // POKEMON CENTER sign
      symToOffset(0x2d, 0x4a80), // VIRIDIAN CITY GYM sign
    ],
    hiddenEvents: [
      { x: 14, y: 4, item: 'POTION', flag: 'HIDDEN_ITEM_VIRIDIAN_CITY_POTION' },
    ],
    npcs: [
      { id: 'youngster1', textOffset: symToOffset(0x2d, 0x45bd) },
      { id: 'gambler1', textOffset: symToOffset(0x2d, 0x4629) },
      { id: 'youngster2', textOffset: symToOffset(0x2d, 0x4686) },
      { id: 'girl1', textOffset: symToOffset(0x2d, 0x4717) },
      { id: 'oldman_blocking', textOffset: symToOffset(0x2d, 0x47a7) },
      { id: 'fisher1', textOffset: symToOffset(0x2d, 0x47dc) },
      // OLD_MAN: WALK, LEFT_RIGHT (objects/ViridianCity.asm); shown by ViridianMartScript2
      { id: 'oldman1', textOffset: symToOffset(0x2d, 0x48eb) },
      // OLD_MAN2: stands where the sleeper lay once the Pokédex is given. His text is
      // ViridianCityOldMan2Text (text_asm), run by story/viridian_city.ts
      { id: 'oldman2', scripted: true },
    ],
  },
  RedsHouse1F: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 3, y: 1, textOffset: symToOffset(0x2a, 0x450a) },  // TV movie text; RedsHouse1FTVText reads the facing itself
      { x: 3, y: 1, textOffset: symToOffset(0x2a, 0x455c) },  // wrong side text
    ],
    npcs: [
      { id: 'mom', textOffset: symToOffset(0x2a, 0x440c) },
    ] },
  RedsHouse2F: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 1, scriptId: 'RED_PC' },  // OpenRedsPC: no facing test
      { x: 3, y: 5, program: 'RedBedroomSNESText', textOffset: symToOffset(0x27, 0x6dd8) },  // PrintRedSNESText
    ],
    npcs: [] },
  BluesHouse: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 1, program: 'BookcaseText', textOffset: symToOffset(0x27, 0x7499) },  // PrintBookcaseText
      { x: 1, y: 1, program: 'BookcaseText', textOffset: symToOffset(0x27, 0x7499) },  // PrintBookcaseText
      { x: 7, y: 1, program: 'BookcaseText', textOffset: symToOffset(0x27, 0x7499) },  // PrintBookcaseText
    ],
    npcs: [
      { id: 'daisy' },
      { id: 'daisy_walking' },
      { id: 'town_map', object: true },
    ],
  },
  OaksLab: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 4, y: 0, program: 'PushStartText', textOffset: symToOffset(0x27, 0x64c5) },  // DisplayOakLabLeftPoster
      { x: 5, y: 0, scriptId: 'OAKS_LAB_RIGHT_POSTER', textOffset: symToOffset(0x27, 0x64e3) },  // DisplayOakLabRightPoster
      { x: 0, y: 1, facing: 'up', program: 'OakLabEmailText', textOffset: symToOffset(0x27, 0x6911) },  // DisplayOakLabEmailText
      { x: 1, y: 1, facing: 'up', program: 'OakLabEmailText', textOffset: symToOffset(0x27, 0x6911) },  // DisplayOakLabEmailText
    ],
    npcs: [
      { id: 'rival', textOffset: symToOffset(0x2a, 0x468f) },
      { id: 'item_ball', object: true },
      { id: 'prof', textOffset: symToOffset(0x2a, 0x476f) },
      { id: 'pokedex1', object: true },
      { id: 'pokedex2', object: true },
      { id: 'prof2' },
      { id: 'girl' },
      { id: 'scientist1' },
      { id: 'scientist2' },
    ],
  },
  ViridianPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, facing: 'left', program: 'ViridianCityPokecenterBenchGuyText', textOffset: symToOffset(0x27, 0x60a0) },  // PrintBenchGuyText
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ],
    npcs: [
      { id: 'nurse', textOffset: symToOffset(0x2c, 0x7772) },
      { id: 'gentleman1', textOffset: symToOffset(0x2a, 0x56a9) },
      { id: 'cooltrainer1', textOffset: symToOffset(0x2a, 0x56f0) },
      { id: 'receptionist1', textOffset: symToOffset(0x2c, 0x788d) },
      { id: 'chansey1', textOffset: symToOffset(0x26, 0x431d) },
    ] },
  ViridianMart: {
    signTextOffsets: [],
    npcs: [
      { id: 'clerk', textOffset: symToOffset(0x2c, 0x74a1) },
      { id: 'youngster1', textOffset: symToOffset(0x2a, 0x57dd) },
      { id: 'cooltrainer_m', textOffset: symToOffset(0x2a, 0x5805) },
    ] },
  ViridianSchoolHouse: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 3, y: 4, scriptId: 'VIRIDIAN_SCHOOL_NOTEBOOK' },
      { x: 3, y: 0, scriptId: 'VIRIDIAN_SCHOOL_BLACKBOARD' },  // PrintBlackboardLinkCableText: no facing test
    ],
    npcs: [
      { id: 'brunette_girl', textOffset: symToOffset(0x2a, 0x5832) },
      { id: 'cooltrainer_f', textOffset: symToOffset(0x2a, 0x5897) },
      { id: 'little_girl', textOffset: symToOffset(0x2a, 0x585d) },
    ] },
  ViridianNicknameHouse: {
    signTextOffsets: [],
    npcs: [
      { id: 'balding_guy' },
      { id: 'little_girl' },
      { id: 'spearow' },
      { id: 'speary_sign' },
    ] },
  // I1 checkpoint-01 (scripts/ViridianGym.asm, data/maps/objects/ViridianGym.asm).
  ViridianGym: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 15, y: 15, scriptId: 'VIRIDIAN_GYM_STATUES', facing: 'up' },
      { x: 18, y: 15, scriptId: 'VIRIDIAN_GYM_STATUES', facing: 'up' },
    ],
    npcs: [
      { id: 'giovanni', scripted: true },
      { id: 'cooltrainer_m1' }, { id: 'hiker1' }, { id: 'rocker1' }, { id: 'hiker2' },
      { id: 'cooltrainer_m2' }, { id: 'hiker3' }, { id: 'rocker2' }, { id: 'cooltrainer_m3' },
      { id: 'gym_guide', scripted: true }, { id: 'revive', scripted: true },
    ],
  },

  // V2a — object_const order and directions, data/maps/objects/Pewter*.asm; note 60 §13.
  Route3: {
    signTextOffsets: [symToOffset(0x28, 0x711a)],
    npcs: [
      { id: 'super_nerd' },
      { id: 'youngster1' },
      { id: 'youngster2' },
      { id: 'cooltrainer_f1' },
      { id: 'youngster3' },
      { id: 'cooltrainer_f2' },
      { id: 'youngster4' },
      { id: 'youngster5' },
      { id: 'cooltrainer_f3' },
    ] },
  Route4: {
    signTextOffsets: [symToOffset(0x26, 0x40fc), symToOffset(0x28, 0x71e0), symToOffset(0x28, 0x71f9)],
    hiddenEvents: [{ x: 40, y: 3, item: 'GREAT_BALL', flag: 'HIDDEN_ITEM_ROUTE_4_GREAT_BALL' }],
    npcs: [
      { id: 'cooltrainer_f1' },
      { id: 'cooltrainer_f2' },
      { id: 'tm_whirlwind', object: true },
    ],
  },
  // D1 checkpoint-01: Route 9, Route 10 and the Center. Checkpoint-02 adds the town and both tunnel floors.
  Route9: {
    signTextOffsets: [symToOffset(0x29, 0x404c)],
    hiddenEvents: [{ x: 14, y: 7, item: 'ETHER', flag: 'HIDDEN_ITEM_ROUTE_9_ETHER' }],
    npcs: [
      { id: 'cooltrainer_f1' }, { id: 'youngster' }, { id: 'cooltrainer_m1' }, { id: 'cooltrainer_f2' },
      { id: 'hiker1' }, { id: 'hiker2' }, { id: 'youngster1' }, { id: 'hiker3' }, { id: 'youngster2' },
      { id: 'tm_teleport', object: true },
    ],
  },
  Route10: {
    signTextOffsets: [symToOffset(0x29, 0x4303), symToOffset(0x26, 0x40fc), symToOffset(0x29, 0x4303), symToOffset(0x29, 0x4310)],
    hiddenEvents: [
      { x: 9, y: 17, item: 'SUPER_POTION', flag: 'HIDDEN_ITEM_ROUTE_10_SUPER_POTION' },
      { x: 16, y: 53, item: 'MAX_ETHER', flag: 'HIDDEN_ITEM_ROUTE_10_MAX_ETHER' },
    ],
    npcs: [
      { id: 'super_nerd1' }, { id: 'hiker1' }, { id: 'super_nerd2' },
      { id: 'cooltrainer_f1' }, { id: 'hiker2' }, { id: 'cooltrainer_f2' },
    ],
  },
  LavenderTown: {
    signTextOffsets: [
      symToOffset(0x2d, 0x5703), // LavenderTownSignText
      symToOffset(0x2d, 0x5728), // LavenderTownSilphScopeSignText
      symToOffset(0x26, 0x40d2), // _MartSignText
      symToOffset(0x26, 0x40fc), // _PokeCenterSignText
      symToOffset(0x2d, 0x5765), // LavenderTownPokemonHouseSignText
      symToOffset(0x2d, 0x5784), // LavenderTownPokemonTowerSignText
    ],
    npcs: [
      { id: 'little_girl', scripted: true },
      { id: 'cooltrainer_m' },
      { id: 'super_nerd' },
    ],
  },
  // D2 checkpoint-01: the town buildings share Lavender's wLastMap palette and LAST_MAP return.
  LavenderPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, facing: 'left', program: 'LavenderCityPokecenterBenchGuyText',
        textOffset: symToOffset(0x27, 0x614f) },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ],
    npcs: [
      { id: 'nurse', scripted: true }, { id: 'gentleman' }, { id: 'little_girl' },
      { id: 'link_receptionist', scripted: true }, { id: 'chansey', scripted: true },
    ],
  },
  LavenderMart: {
    signTextOffsets: [],
    npcs: [{ id: 'clerk', scripted: true }, { id: 'balding_guy' }, { id: 'cooltrainer_m', scripted: true }],
  },
  MrFujisHouse: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 1, program: 'MagazinesText' },
      { x: 1, y: 1, program: 'MagazinesText' },
      { x: 7, y: 1, program: 'MagazinesText' },
    ],
    npcs: [
      { id: 'super_nerd', scripted: true }, { id: 'little_girl', scripted: true },
      { id: 'psyduck', scripted: true }, { id: 'nidorino', scripted: true },
      { id: 'mr_fuji', scripted: true }, { id: 'pokedex' },
    ],
  },
  LavenderCuboneHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'cubone', scripted: true }, { id: 'brunette_girl', scripted: true }],
  },
  NameRatersHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'name_rater', scripted: true }],
  },
  RockTunnel1F: {
    signTextOffsets: [symToOffset(0x28, 0x58bc)],
    npcs: [
      { id: 'hiker1' }, { id: 'hiker2' }, { id: 'hiker3' }, { id: 'super_nerd' },
      { id: 'cooltrainer_f1' }, { id: 'cooltrainer_f2' }, { id: 'cooltrainer_f3' },
    ],
  },
  RockTunnelB1F: {
    signTextOffsets: [],
    npcs: [
      { id: 'cooltrainer_f1' }, { id: 'hiker1' }, { id: 'super_nerd1' }, { id: 'super_nerd2' },
      { id: 'hiker2' }, { id: 'cooltrainer_f2' }, { id: 'hiker3' }, { id: 'super_nerd3' },
    ],
  },
  // C1 checkpoint-01: Route 5 and its two indoor maps. The guard (text_asm, the drink) and the little girl (the RICKY
  // trade) print from engine code, so their dialogue is empty.
  Route5: {
    signTextOffsets: [symToOffset(0x28, 0x721a)], // _Route5UndergroundPathSignText (text/Route5.asm)
    npcs: [],
  },
  Daycare: {
    signTextOffsets: [],
    npcs: [{ id: 'gentleman', scripted: true }],
  },
  Route5Gate: {
    signTextOffsets: [],
    npcs: [{ id: 'guard', scripted: true }],
  },
  UndergroundPathRoute5: {
    signTextOffsets: [],
    npcs: [{ id: 'little_girl', scripted: true }],
  },
  // C1 checkpoint-02: Route 6 (six trainers: TRAINER_MAPS), its gate's guard (text_asm, the drink) and the Underground
  // Path entrance's girl (a plain text_far). The tunnel has no objects; its two hidden items are the only events.
  Route6: {
    signTextOffsets: [symToOffset(0x28, 0x74a7)], // _Route6UndergroundPathSignText (text/Route6.asm)
    npcs: [
      { id: 'cooltrainer_m1' },
      { id: 'cooltrainer_f1' },
      { id: 'youngster1' },
      { id: 'cooltrainer_m2' },
      { id: 'cooltrainer_f2' },
      { id: 'youngster2' },
    ],
  },
  Route6Gate: {
    signTextOffsets: [],
    npcs: [{ id: 'guard', scripted: true }],
  },
  UndergroundPathRoute6: {
    signTextOffsets: [],
    npcs: [{ id: 'girl' }],
  },
  UndergroundPathNorthSouth: {
    signTextOffsets: [],
    npcs: [],
    hiddenEvents: [
      { x: 3, y: 4, item: 'FULL_RESTORE', flag: 'HIDDEN_ITEM_UNDERGROUND_PATH_NORTH_SOUTH_FULL_RESTORE' },
      { x: 4, y: 34, item: 'X_SPECIAL', flag: 'HIDDEN_ITEM_UNDERGROUND_PATH_NORTH_SOUTH_X_SPECIAL' },
    ],
  },
  // D3 checkpoint-01: Route 8's nine trainer headers, both Saffron gate guards and the two path entrances.
  Route7: {
    signTextOffsets: [symToOffset(0x28, 0x74d8)], // _Route7UndergroundPathSignText (text/Route7.asm)
    npcs: [],
  },
  // D3 checkpoint-02: all in-scope texts, sprite ids and hidden interactions are indexed in ROM order.
  CeladonCity: {
    signTextOffsets: [
      symToOffset(0x2d, 0x60b5), // farcalled Trainer Tips 1
      symToOffset(0x2d, 0x5f32), symToOffset(0x26, 0x40fc), symToOffset(0x2d, 0x5f5b),
      symToOffset(0x2d, 0x5f9c), symToOffset(0x2d, 0x5fad), symToOffset(0x2d, 0x5fd9),
      symToOffset(0x2d, 0x6058), symToOffset(0x2d, 0x6084),
    ],
    hiddenEvents: [{ x: 48, y: 15, item: 'PP_UP', flag: 'HIDDEN_ITEM_CELADON_CITY_PP_UP' }],
    npcs: [
      { id: 'little_girl', textOffset: symToOffset(0x2d, 0x5ca8) },
      { id: 'gramps1', textOffset: symToOffset(0x2d, 0x5cfb) },
      { id: 'girl', textOffset: symToOffset(0x2d, 0x5d29) },
      { id: 'gramps2', textOffset: symToOffset(0x2d, 0x5d56) },
      { id: 'gramps3', scripted: true },
      { id: 'fisher', textOffset: symToOffset(0x2d, 0x5e89) },
      { id: 'poliwrath', scripted: true },
      { id: 'rocket1', textOffset: symToOffset(0x2d, 0x5ef9) },
      { id: 'rocket2', textOffset: symToOffset(0x2d, 0x5f13) },
    ],
  },
  // D4 checkpoint-01: data/events/hidden_events.asm, in its original 36-machine then 12-coin order.
  // COIN is $3b, so the arguments are COIN + 10/20/40/100. HiddenCoins contains the $40 typo.
  GameCorner: {
    // The poster's text_asm is out of scope here; do not decode its switch text as a plain sign.
    signTextOffsets: [],
    scriptSignTextIds: [12],
    hiddenEvents: [
      { x: 18, y: 15, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 18, y: 14, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 18, y: 13, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 18, y: 12, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 18, y: 11, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 18, y: 10, scriptId: 'START_SLOT_MACHINE', argument: 0xff },
      { x: 13, y: 10, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 13, y: 11, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 13, y: 12, scriptId: 'START_SLOT_MACHINE', argument: 0xfe },
      { x: 13, y: 13, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 13, y: 14, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 13, y: 15, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 12, y: 15, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 12, y: 14, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 12, y: 13, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 12, y: 12, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 12, y: 11, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 12, y: 10, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 7, y: 10, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 7, y: 11, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 7, y: 12, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 7, y: 13, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 7, y: 14, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 7, y: 15, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 6, y: 15, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 6, y: 14, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 6, y: 13, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 6, y: 12, scriptId: 'START_SLOT_MACHINE', argument: 0xfd },
      { x: 6, y: 11, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 6, y: 10, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 1, y: 10, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 1, y: 11, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 1, y: 12, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 1, y: 13, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 1, y: 14, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 1, y: 15, scriptId: 'START_SLOT_MACHINE', argument: 0xd0 },
      { x: 0, y: 8, scriptId: 'HIDDEN_COINS', argument: 0x45 },
      { x: 1, y: 16, scriptId: 'HIDDEN_COINS', argument: 0x45 },
      { x: 3, y: 11, scriptId: 'HIDDEN_COINS', argument: 0x4f },
      { x: 3, y: 14, scriptId: 'HIDDEN_COINS', argument: 0x45 },
      { x: 4, y: 12, scriptId: 'HIDDEN_COINS', argument: 0x45 },
      { x: 9, y: 12, scriptId: 'HIDDEN_COINS', argument: 0x4f },
      { x: 9, y: 15, scriptId: 'HIDDEN_COINS', argument: 0x45 },
      { x: 16, y: 14, scriptId: 'HIDDEN_COINS', argument: 0x45 },
      { x: 10, y: 16, scriptId: 'HIDDEN_COINS', argument: 0x45 },
      { x: 11, y: 7, scriptId: 'HIDDEN_COINS', argument: 0x63 },
      { x: 15, y: 8, scriptId: 'HIDDEN_COINS', argument: 0x9f },
      { x: 12, y: 15, scriptId: 'HIDDEN_COINS', argument: 0x45 },
    ],
    npcs: [
      { id: 'beauty1' }, { id: 'clerk', scripted: true }, { id: 'middle_aged_man1' },
      { id: 'beauty2' }, { id: 'fishing_guru1', scripted: true }, { id: 'middle_aged_woman' },
      { id: 'gym_guide', scripted: true }, { id: 'gambler' }, { id: 'middle_aged_man2', scripted: true },
      { id: 'fishing_guru2', scripted: true }, { id: 'rocket', scripted: true },
    ],
  },
  // D4 checkpoint-04 (data/maps/objects/RocketHideoutB1F.asm).
  RocketHideoutB1F: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 21, y: 15, item: 'PP_UP', flag: 'HIDDEN_ITEM_ROCKET_HIDEOUT_B1F_PP_UP' }],
    npcs: [
      { id: 'rocket1' }, { id: 'rocket2' }, { id: 'rocket3' }, { id: 'rocket4' }, { id: 'rocket5' },
      { id: 'escape_rope', scripted: true }, { id: 'hyper_potion', scripted: true },
    ],
  },
  // D4 checkpoint-05 (data/maps/objects/RocketHideoutB{2,3}F.asm).
  RocketHideoutB2F: {
    signTextOffsets: [],
    npcs: [
      { id: 'rocket' },
      { id: 'moon_stone', scripted: true }, { id: 'nugget', scripted: true },
      { id: 'tm_horn_drill', scripted: true }, { id: 'super_potion', scripted: true },
    ],
  },
  RocketHideoutB3F: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 27, y: 17, item: 'NUGGET', flag: 'HIDDEN_ITEM_ROCKET_HIDEOUT_B3F_NUGGET' }],
    npcs: [
      { id: 'rocket1' }, { id: 'rocket2' },
      { id: 'tm_double_edge', scripted: true }, { id: 'rare_candy', scripted: true },
    ],
  },
  // D4 checkpoint-06a (data/maps/objects/RocketHideoutB4F.asm).
  RocketHideoutB4F: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 25, y: 1, item: 'SUPER_POTION', flag: 'HIDDEN_ITEM_ROCKET_HIDEOUT_B4F_SUPER_POTION' }],
    npcs: [
      { id: 'giovanni', scripted: true }, { id: 'james', scripted: true }, { id: 'jessie', scripted: true },
      { id: 'rocket' },
      { id: 'hp_up', scripted: true }, { id: 'tm_razor_wind', scripted: true }, { id: 'iron', scripted: true },
      { id: 'silph_scope', scripted: true }, { id: 'lift_key', scripted: true },
    ],
  },
  RocketHideoutElevator: { signTextOffsets: [], scriptSignTextIds: [1], npcs: [] },
  // D4 checkpoint-02 (data/maps/objects/GameCornerPrizeRoom.asm).
  GameCornerPrizeRoom: {
    signTextOffsets: [],
    scriptSignTextIds: [3, 4, 5],
    // Both are plain text_far texts (scripts/GameCornerPrizeRoom.asm), read through the TextPointers.
    npcs: [{ id: 'balding_guy' }, { id: 'gambler' }],
  },
  CeladonPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, facing: 'left', program: 'CeladonCityPokecenterBenchGuyText', textOffset: symToOffset(0x27, 0x62fa) },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ],
    npcs: [
      { id: 'nurse', scripted: true }, { id: 'gentleman', textOffset: symToOffset(0x2b, 0x6e46) },
      { id: 'beauty', textOffset: symToOffset(0x2b, 0x6e82) }, { id: 'link_receptionist', scripted: true },
      { id: 'chansey', scripted: true },
    ],
  },
  CeladonDiner: {
    signTextOffsets: [],
    npcs: [
      { id: 'cook', textOffset: symToOffset(0x2c, 0x415d) },
      { id: 'middle_aged_woman', textOffset: symToOffset(0x2c, 0x417b) },
      { id: 'middle_aged_man', textOffset: symToOffset(0x2c, 0x41b7) },
      { id: 'fisher', textOffset: symToOffset(0x2c, 0x41e7) },
      { id: 'gym_guide', scripted: true },
    ],
  },
  CeladonChiefHouse: {
    signTextOffsets: [],
    npcs: [
      { id: 'chief', textOffset: symToOffset(0x2c, 0x42f3) },
      { id: 'rocket', textOffset: symToOffset(0x2c, 0x4328) },
      { id: 'sailor', textOffset: symToOffset(0x2c, 0x435a) },
    ],
  },
  CeladonHotel: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, facing: 'left', program: 'CeladonCityHotelText', textOffset: symToOffset(0x27, 0x646d) },
    ],
    npcs: [
      { id: 'granny', textOffset: symToOffset(0x2c, 0x43a8) },
      { id: 'beauty', textOffset: symToOffset(0x2c, 0x43dd) },
      { id: 'super_nerd', textOffset: symToOffset(0x2c, 0x442c) },
    ],
  },
  // D3 checkpoint-03: Mansion NPCs, hidden PCs, link-cable blackboard and TM notebook.
  CeladonMansion1F: {
    signTextOffsets: [symToOffset(0x2b, 0x68b2)],
    npcs: [
      { id: 'meowth' }, { id: 'granny', scripted: true },
      { id: 'clefairy' }, { id: 'nidoran_f' },
    ],
  },
  CeladonMansion2F: {
    signTextOffsets: [symToOffset(0x2b, 0x6a38)],
    hiddenEvents: [{ x: 0, y: 5, scriptId: 'POKECENTER_PC', facing: 'up' }],
    npcs: [],
  },
  CeladonMansion3F: {
    signTextOffsets: [
      symToOffset(0x2b, 0x6d0d), symToOffset(0x2b, 0x6d4c),
      symToOffset(0x2b, 0x6d79), symToOffset(0x2b, 0x6da9),
    ],
    npcs: [
      { id: 'programmer', scripted: true }, { id: 'graphic_artist', scripted: true },
      { id: 'writer', scripted: true }, { id: 'game_designer', scripted: true },
    ],
  },
  CeladonMansionRoof: {
    signTextOffsets: [symToOffset(0x2b, 0x6dc6)],
    npcs: [],
  },
  CeladonMansionRoofHouse: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 3, y: 0, scriptId: 'CELADON_MANSION_BLACKBOARD' },
      { x: 4, y: 0, scriptId: 'CELADON_MANSION_BLACKBOARD' },
      { x: 3, y: 4, scriptId: 'CELADON_MANSION_NOTEBOOK' },
    ],
    npcs: [{ id: 'hiker' }, { id: 'eevee', scripted: true }],
  },
  // D3 checkpoint-04: six LOBBY floors. Vending machines use the roof's special script call.
  // D3 checkpoint-05: sign text is WhichFloorText; the panel handler is ported in celadon_mart.ts.
  CeladonMartElevator: { signTextOffsets: [symToOffset(0x28, 0x4100)], npcs: [] },
  CeladonMart1F: {
    signTextOffsets: [symToOffset(0x2b, 0x6044), symToOffset(0x2b, 0x60c9)],
    npcs: [{ id: 'receptionist' }],
  },
  CeladonMart2F: {
    signTextOffsets: [symToOffset(0x2b, 0x6153)],
    npcs: [{ id: 'clerk1' }, { id: 'clerk2' }, { id: 'middle_aged_man' }, { id: 'girl' }],
  },
  CeladonMart3F: {
    signTextOffsets: [
      symToOffset(0x2b, 0x62d7), symToOffset(0x2b, 0x62e5), symToOffset(0x2b, 0x62d7),
      symToOffset(0x2b, 0x6307), symToOffset(0x2b, 0x62d7), symToOffset(0x2b, 0x6328),
      symToOffset(0x2b, 0x62d7), symToOffset(0x2b, 0x6349), symToOffset(0x2b, 0x6368),
      symToOffset(0x2b, 0x637a), symToOffset(0x2b, 0x637a), symToOffset(0x2b, 0x637a),
    ],
    npcs: [
      { id: 'clerk', scripted: true }, { id: 'gameboy_kid1' }, { id: 'gameboy_kid2' },
      { id: 'gameboy_kid3' }, { id: 'little_boy' },
    ],
  },
  CeladonMart4F: {
    signTextOffsets: [symToOffset(0x2b, 0x64fe)],
    npcs: [{ id: 'clerk' }, { id: 'super_nerd' }, { id: 'youngster' }],
  },
  CeladonMart5F: {
    signTextOffsets: [symToOffset(0x2c, 0x40f4)],
    npcs: [{ id: 'gentleman' }, { id: 'sailor' }, { id: 'clerk1' }, { id: 'clerk2' }],
  },
  CeladonMartRoof: {
    signTextOffsets: [
      symToOffset(0x2b, 0x67f7), symToOffset(0x2b, 0x67f7),
      symToOffset(0x2b, 0x67f7), symToOffset(0x2b, 0x67d5),
    ],
    npcs: [{ id: 'super_nerd' }, { id: 'little_girl', scripted: true }],
  },
  Route16: {
    signTextOffsets: [symToOffset(0x29, 0x5946), symToOffset(0x29, 0x5965)],
    npcs: [
      { id: 'biker1' }, { id: 'biker2' }, { id: 'biker3' }, { id: 'biker4' },
      { id: 'biker5' }, { id: 'biker6' }, { id: 'snorlax', scripted: true },
    ],
  },
  Route17: {
    // F1 checkpoint-04b opens the cartridge's south connection to Route 18.
    connectionFilter: ['north', 'south'],
    signTextOffsets: [
      symToOffset(0x29, 0x5c83), symToOffset(0x29, 0x5cb1), symToOffset(0x29, 0x5d12),
      symToOffset(0x29, 0x5d5b), symToOffset(0x29, 0x5d81), symToOffset(0x29, 0x5dbc),
    ],
    hiddenEvents: [
      { x: 15, y: 14, item: 'RARE_CANDY', flag: 'HIDDEN_ITEM_ROUTE_17_RARE_CANDY' },
      { x: 8, y: 45, item: 'FULL_RESTORE', flag: 'HIDDEN_ITEM_ROUTE_17_FULL_RESTORE' },
      { x: 17, y: 72, item: 'PP_UP', flag: 'HIDDEN_ITEM_ROUTE_17_PP_UP' },
      { x: 4, y: 91, item: 'MAX_REVIVE', flag: 'HIDDEN_ITEM_ROUTE_17_MAX_REVIVE' },
      { x: 8, y: 121, item: 'MAX_ELIXER', flag: 'HIDDEN_ITEM_ROUTE_17_MAX_ELIXER' },
    ],
    npcs: [
      { id: 'biker1' }, { id: 'biker2' }, { id: 'biker3' }, { id: 'biker4' }, { id: 'biker5' },
      { id: 'biker6' }, { id: 'biker7' }, { id: 'biker8' }, { id: 'biker9' }, { id: 'biker10' },
    ],
  },
  Route18: {
    signTextOffsets: [symToOffset(0x29, 0x5ed7), symToOffset(0x29, 0x5efd)],
    npcs: [{ id: 'cooltrainer_m1' }, { id: 'cooltrainer_m2' }, { id: 'cooltrainer_m3' }],
  },
  Route12: {
    signTextOffsets: [symToOffset(0x29, 0x49f3), symToOffset(0x29, 0x4a10)],
    hiddenEvents: [{ x: 2, y: 63, item: 'HYPER_POTION', flag: 'HIDDEN_ITEM_ROUTE_12_HYPER_POTION' }],
    npcs: [
      { id: 'snorlax', scripted: true },
      { id: 'fisher1' }, { id: 'fisher2' }, { id: 'cooltrainer_m' }, { id: 'super_nerd' },
      { id: 'fisher3' }, { id: 'fisher4' }, { id: 'fisher5' },
      { id: 'tm_pay_day', object: true }, { id: 'iron', object: true },
    ],
  },
  Route11: {
    signTextOffsets: [symToOffset(0x29, 0x46c7)], // _Route11DiglettsCaveSignText
    hiddenEvents: [{ x: 48, y: 5, item: 'ESCAPE_ROPE', flag: 'HIDDEN_ITEM_ROUTE_11_ESCAPE_ROPE' }],
    npcs: [
      { id: 'gambler1' }, { id: 'gambler2' }, { id: 'youngster1' }, { id: 'super_nerd1' },
      { id: 'youngster2' }, { id: 'gambler3' }, { id: 'gambler4' }, { id: 'youngster3' },
      { id: 'super_nerd2' }, { id: 'youngster4' },
    ],
  },
  Route13: {
    signTextOffsets: [symToOffset(0x29, 0x4db8), symToOffset(0x29, 0x4de5), symToOffset(0x29, 0x4e22)],
    hiddenEvents: [
      { x: 1, y: 14, item: 'PP_UP', flag: 'HIDDEN_ITEM_ROUTE_13_PP_UP' },
      { x: 16, y: 13, item: 'CALCIUM', flag: 'HIDDEN_ITEM_ROUTE_13_CALCIUM' },
    ],
    npcs: [
      { id: 'cooltrainer_m1' }, { id: 'cooltrainer_f1' }, { id: 'cooltrainer_f2' }, { id: 'cooltrainer_f3' },
      { id: 'cooltrainer_f4' }, { id: 'cooltrainer_m2' }, { id: 'beauty1' }, { id: 'beauty2' }, { id: 'biker' },
      { id: 'cooltrainer_m3' },
    ],
  },
  Route14: {
    signTextOffsets: [symToOffset(0x29, 0x5257)],
    npcs: [
      { id: 'cooltrainer_m1' }, { id: 'cooltrainer_m2' }, { id: 'cooltrainer_m3' }, { id: 'cooltrainer_m4' },
      { id: 'cooltrainer_m5' }, { id: 'cooltrainer_m6' }, { id: 'biker1' }, { id: 'biker2' }, { id: 'biker3' },
      { id: 'biker4' },
    ],
  },
  Route15: {
    signTextOffsets: [symToOffset(0x29, 0x569a)],
    npcs: [
      { id: 'cooltrainer_f1' }, { id: 'cooltrainer_f2' }, { id: 'cooltrainer_m1' }, { id: 'cooltrainer_m2' },
      { id: 'beauty1' }, { id: 'beauty2' }, { id: 'biker1' }, { id: 'biker2' }, { id: 'cooltrainer_f3' },
      { id: 'cooltrainer_f4' }, { id: 'tm_rage', object: true },
    ],
  },
  Route15Gate1F: { signTextOffsets: [], npcs: [{ id: 'guard' }] },
  Route15Gate2F: {
    signTextOffsets: [symToOffset(0x28, 0x5f69)],
    hiddenEvents: [{ x: 1, y: 2, facing: 'up', scriptId: 'ROUTE15_GATE_LEFT_BINOCULARS' }],
    npcs: [{ id: 'oaks_aide', scripted: true }],
  },
  FuchsiaCity: {
    signTextOffsets: [
      symToOffset(0x2d, 0x6248), symToOffset(0x2d, 0x6248), // city signs 1 and 2
      symToOffset(0x2d, 0x6270), // Safari Game
      symToOffset(0x26, 0x40d2), // Mart
      symToOffset(0x26, 0x40fc), // Pokecenter
      symToOffset(0x2d, 0x628b), // Warden's Home
      symToOffset(0x2d, 0x62a5), // Safari Zone
      symToOffset(0x2d, 0x62c0), // Gym
      symToOffset(0x2d, 0x6300), // Chansey
      symToOffset(0x2d, 0x6331), // Voltorb
      symToOffset(0x2d, 0x635c), // Kangaskhan
      symToOffset(0x2d, 0x63ad), // Slowpoke
      symToOffset(0x2d, 0x63dc), // Lapras
    ],
    scriptSignTextIds: [24], // the fossil sign selects text and Pokédex page in FuchsiaCity.asm
    npcs: [
      { id: 'youngster1' }, { id: 'gambler' }, { id: 'fisher' }, { id: 'youngster2' },
      { id: 'chansey' }, { id: 'poke_ball' }, { id: 'kangaskhan' }, { id: 'slowpoke' },
      { id: 'seel' }, { id: 'fossil' },
    ],
  },
  SaffronCity: {
    signTextOffsets: [
      symToOffset(0x2d, 0x6827), symToOffset(0x2d, 0x6856), symToOffset(0x2d, 0x6865),
      symToOffset(0x26, 0x40d2), symToOffset(0x2d, 0x68a8), symToOffset(0x2d, 0x6917),
      symToOffset(0x2d, 0x6977), symToOffset(0x26, 0x40fc), symToOffset(0x2d, 0x6992),
      symToOffset(0x2d, 0x69a5),
    ],
    npcs: [
      { id: 'rocket1' }, { id: 'rocket2' }, { id: 'rocket3' }, { id: 'rocket4' },
      { id: 'rocket5' }, { id: 'rocket6' }, { id: 'rocket7' }, { id: 'scientist' },
      { id: 'silph_worker_m' }, { id: 'silph_worker_f' }, { id: 'gentleman' }, { id: 'pidgeot' },
      { id: 'rocker' }, { id: 'rocket8' },
    ],
  },
  // G2 checkpoint-01 (scripts/CopycatsHouse1F.asm, CopycatsHouse2F.asm and FightingDojo.asm).
  CopycatsHouse1F: {
    signTextOffsets: [],
    npcs: [
      { id: 'middle_aged_woman', textOffset: symToOffset(0x2c, 0x6400) },
      { id: 'middle_aged_man', textOffset: symToOffset(0x2c, 0x643e) },
      { id: 'chansey', scripted: true },
    ],
  },
  CopycatsHouse2F: {
    signTextOffsets: [symToOffset(0x2c, 0x66c7), symToOffset(0x2c, 0x66f8)],
    hiddenEvents: [{ x: 1, y: 1, item: 'NUGGET', flag: 'HIDDEN_ITEM_COPYCATS_HOUSE_2F_NUGGET' }],
    npcs: [
      { id: 'copycat', scripted: true },
      { id: 'doduo', textOffset: symToOffset(0x2c, 0x6652) },
      { id: 'monster_doll', textOffset: symToOffset(0x2c, 0x669b) },
      { id: 'bird_doll', textOffset: symToOffset(0x2c, 0x669b) },
      { id: 'fairy_doll', textOffset: symToOffset(0x2c, 0x669b) },
    ],
  },
  FightingDojo: {
    signTextOffsets: [],
    hiddenEvents: [
      // hidden_event's final byte is a routine argument; these Print* routines ignore SPRITE_FACING_UP.
      { x: 3, y: 9, program: 'FightingDojoText' },
      { x: 6, y: 9, program: 'FightingDojoText' },
      { x: 4, y: 0, program: 'EnemiesOnEverySideText' },
      { x: 5, y: 0, program: 'WhatGoesAroundComesAroundText' },
    ],
    npcs: [
      { id: 'karate_master', scripted: true },
      { id: 'blackbelt1' }, { id: 'blackbelt2' }, { id: 'blackbelt3' }, { id: 'blackbelt4' },
      { id: 'hitmonlee_ball', scripted: true }, { id: 'hitmonchan_ball', scripted: true },
    ],
  },
  // G2 checkpoint-02 (scripts/SaffronGym.asm, data/maps/objects/SaffronGym.asm).
  SaffronGym: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 9, y: 15, scriptId: 'SAFFRON_GYM_STATUES', facing: 'up' }],
    npcs: [
      { id: 'sabrina', scripted: true },
      { id: 'channeler1' }, { id: 'youngster1' }, { id: 'channeler2' }, { id: 'youngster2' },
      { id: 'channeler3' }, { id: 'youngster3' }, { id: 'youngster4' },
      { id: 'gym_guide', scripted: true },
    ],
  },
  // G1 checkpoint-02a (data/maps/objects/SilphCo1F.asm through SilphCo5F.asm).
  SilphCo1F: { signTextOffsets: [], npcs: [{ id: 'link_receptionist' }] },
  SilphCo2F: {
    signTextOffsets: [],
    npcs: [
      { id: 'silph_worker_f', scripted: true }, { id: 'scientist1' }, { id: 'scientist2' },
      { id: 'rocket1' }, { id: 'rocket2' },
    ],
  },
  SilphCo3F: {
    signTextOffsets: [],
    npcs: [
      { id: 'silph_worker_m', scripted: true }, { id: 'rocket' }, { id: 'scientist' },
      { id: 'hyper_potion', scripted: true },
    ],
  },
  SilphCo4F: {
    signTextOffsets: [],
    npcs: [
      { id: 'silph_worker_m', scripted: true }, { id: 'rocket1' }, { id: 'scientist' }, { id: 'rocket2' },
      { id: 'full_heal', scripted: true }, { id: 'max_revive', scripted: true }, { id: 'escape_rope', scripted: true },
    ],
  },
  SilphCo5F: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 12, y: 3, item: 'ELIXER', flag: 'HIDDEN_ITEM_SILPH_CO_5F_ELIXER' }],
    npcs: [
      { id: 'silph_worker_m', scripted: true }, { id: 'rocket1' }, { id: 'scientist' }, { id: 'rocker' },
      { id: 'rocket2' }, { id: 'tm_take_down', scripted: true }, { id: 'protein', scripted: true },
      { id: 'card_key', scripted: true }, { id: 'pokemon_report1', object: true },
      { id: 'pokemon_report2', object: true }, { id: 'pokemon_report3', object: true },
    ],
  },
  SilphCo6F: {
    signTextOffsets: [],
    npcs: [
      { id: 'silph_worker_m1', scripted: true }, { id: 'silph_worker_m2', scripted: true },
      { id: 'silph_worker_f1', scripted: true }, { id: 'silph_worker_f2', scripted: true },
      { id: 'silph_worker_m3', scripted: true }, { id: 'rocket1' }, { id: 'scientist' }, { id: 'rocket2' },
      { id: 'hp_up', scripted: true }, { id: 'x_accuracy', scripted: true },
    ],
  },
  SilphCo7F: {
    signTextOffsets: [],
    npcs: [
      { id: 'silph_worker_m1', scripted: true }, { id: 'silph_worker_m2', scripted: true },
      { id: 'silph_worker_m3', scripted: true }, { id: 'silph_worker_m4', scripted: true },
      { id: 'rocket1' }, { id: 'scientist' }, { id: 'rocket2' }, { id: 'rocket3' },
      { id: 'rival', scripted: true }, { id: 'calcium', scripted: true }, { id: 'tm_swords_dance', scripted: true },
    ],
  },
  SilphCo8F: {
    signTextOffsets: [],
    npcs: [
      { id: 'silph_worker_m', scripted: true }, { id: 'rocket1' }, { id: 'scientist' }, { id: 'rocket2' },
    ],
  },
  SilphCo9F: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 2, y: 15, item: 'MAX_POTION', flag: 'HIDDEN_ITEM_SILPH_CO_9F_MAX_POTION' }],
    npcs: [{ id: 'nurse', scripted: true }, { id: 'rocket1' }, { id: 'scientist' }, { id: 'rocket2' }],
  },
  SilphCo10F: {
    signTextOffsets: [],
    npcs: [
      { id: 'rocket' }, { id: 'scientist' }, { id: 'silph_worker_f', scripted: true },
      { id: 'tm_earthquake', scripted: true }, { id: 'rare_candy', scripted: true }, { id: 'carbos', scripted: true },
    ],
  },
  SilphCo11F: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 10, y: 12, scriptId: 'POKECENTER_PC', facing: 'up' }],
    npcs: [
      { id: 'silph_president', scripted: true }, { id: 'beauty' }, { id: 'giovanni', scripted: true },
      { id: 'james', scripted: true }, { id: 'rocket' }, { id: 'jessie', scripted: true },
    ],
  },
  SilphCoElevator: { signTextOffsets: [], scriptSignTextIds: [1], npcs: [] },
  SaffronPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, facing: 'left', scriptId: 'SAFFRON_POKECENTER_BENCH_GUY' },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ],
    npcs: [
      { id: 'nurse', scripted: true }, { id: 'beauty' }, { id: 'gentleman' },
      { id: 'link_receptionist', scripted: true }, { id: 'chansey', scripted: true },
    ],
  },
  SaffronMart: {
    signTextOffsets: [],
    npcs: [{ id: 'clerk' }, { id: 'super_nerd' }, { id: 'cooltrainer_f' }],
  },
  SaffronPidgeyHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'brunette_girl' }, { id: 'pidgey' }, { id: 'youngster' }, { id: 'paper' }],
  },
  MrPsychicsHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'mr_psychic', scripted: true }],
  },
  FuchsiaMart: {
    signTextOffsets: [],
    npcs: [{ id: 'clerk' }, { id: 'middle_aged_man' }, { id: 'cooltrainer_f' }],
  },
  FuchsiaBillsGrandpasHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'middle_aged_woman' }, { id: 'bills_grandpa' }, { id: 'youngster' }],
  },
  FuchsiaPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
      { x: 0, y: 4, facing: 'left', program: 'FuchsiaCityPokecenterBenchGuyText',
        textOffset: symToOffset(0x27, 0x6328) },
    ],
    npcs: [
      { id: 'nurse', scripted: true }, { id: 'rocker' }, { id: 'cooltrainer_f' },
      { id: 'link_receptionist', scripted: true }, { id: 'chansey', scripted: true },
    ],
  },
  // H2 checkpoint-01 (scripts/CinnabarIsland.asm and the two in-scope buildings).
  CinnabarIsland: {
    signTextOffsets: [
      symToOffset(0x2d, 0x6516), symToOffset(0x26, 0x40d2), symToOffset(0x26, 0x40fc),
      symToOffset(0x2d, 0x6548), symToOffset(0x2d, 0x6552),
    ],
    npcs: [{ id: 'girl' }, { id: 'gambler' }],
  },
  CinnabarPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, facing: 'left', program: 'CinnabarIslandPokecenterBenchGuyText',
        textOffset: symToOffset(0x27, 0x6378) },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ],
    npcs: [
      { id: 'nurse', scripted: true }, { id: 'cooltrainer_f' }, { id: 'gentleman' },
      { id: 'link_receptionist', scripted: true }, { id: 'chansey', scripted: true },
    ],
  },
  CinnabarMart: {
    signTextOffsets: [],
    npcs: [{ id: 'clerk' }, { id: 'silph_worker_f' }, { id: 'scientist' }],
  },
  // H2 checkpoint-02 (scripts/CinnabarLab*.asm and their object/text files).
  CinnabarLab: {
    signTextOffsets: [
      symToOffset(0x2c, 0x5d52), symToOffset(0x2c, 0x5d79),
      symToOffset(0x2c, 0x5d90), symToOffset(0x2c, 0x5da7),
    ],
    npcs: [{ id: 'fishing_guru' }],
  },
  CinnabarLabTradeRoom: {
    signTextOffsets: [],
    npcs: [
      { id: 'super_nerd' },
      { id: 'gramps', scripted: true },
      { id: 'beauty', scripted: true },
    ],
  },
  CinnabarLabMetronomeRoom: {
    signTextOffsets: [
      symToOffset(0x2c, 0x5f19), symToOffset(0x2c, 0x5f19), symToOffset(0x2c, 0x5fe1),
    ],
    npcs: [{ id: 'scientist1', scripted: true }, { id: 'scientist2' }],
  },
  CinnabarLabFossilRoom: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, scriptId: 'POKECENTER_PC', facing: 'up' },
      { x: 2, y: 4, scriptId: 'POKECENTER_PC', facing: 'up' },
    ],
    npcs: [{ id: 'scientist1', scripted: true }, { id: 'scientist2', scripted: true }],
  },
  // H2 checkpoint-03a: Pokémon Mansion's four floors (scripts/PokemonMansion*.asm, data/events/hidden_events.asm).
  // The switches face up; the hidden items' order is the ROM's hidden_events_for order. The falls are 03b.
  PokemonMansion1F: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 8, y: 16, item: 'MOON_STONE', flag: 'HIDDEN_ITEM_POKEMON_MANSION_1F_MOON_STONE' },
      { x: 2, y: 5, scriptId: 'MANSION_1F_SWITCH', facing: 'up' },
    ],
    npcs: [{ id: 'scientist' }, { id: 'escape_rope', scripted: true }, { id: 'carbos', scripted: true }],
  },
  PokemonMansion2F: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 2, y: 11, scriptId: 'MANSION_2F_SWITCH', facing: 'up' }],
    npcs: [
      { id: 'super_nerd' }, { id: 'calcium', scripted: true },
      { id: 'diary1', object: true }, { id: 'diary2', object: true },
    ],
  },
  PokemonMansion3F: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 1, y: 9, item: 'MAX_REVIVE', flag: 'HIDDEN_ITEM_POKEMON_MANSION_3F_MAX_REVIVE' },
      { x: 10, y: 5, scriptId: 'MANSION_3F_SWITCH', facing: 'up' },
    ],
    npcs: [
      { id: 'super_nerd' }, { id: 'scientist' }, { id: 'max_potion', scripted: true },
      { id: 'iron', scripted: true }, { id: 'diary', object: true },
    ],
  },
  PokemonMansionB1F: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 1, y: 9, item: 'RARE_CANDY', flag: 'HIDDEN_ITEM_POKEMON_MANSION_B1F_RARE_CANDY' },
      { x: 20, y: 3, scriptId: 'MANSION_B1F_SWITCH', facing: 'up' },
      { x: 18, y: 25, scriptId: 'MANSION_B1F_SWITCH', facing: 'up' },
    ],
    npcs: [
      { id: 'burglar' }, { id: 'scientist' }, { id: 'rare_candy', scripted: true },
      { id: 'full_restore', scripted: true }, { id: 'tm_blizzard', scripted: true },
      { id: 'tm_solarbeam', scripted: true }, { id: 'diary', object: true },
      { id: 'secret_key', scripted: true },
    ],
  },
  // H2 checkpoint-04 (scripts/CinnabarGym.asm, data/maps/objects/CinnabarGym.asm, data/events/hidden_events.asm).
  // A machine's argument is PrintCinnabarQuiz's: ([hGymGateAnswer] << 4) | [hGymGateIndex]; answer 0 = YES is right.
  // Blaine and the seven trainers run the Gym's own script, so none has a trainer header.
  CinnabarGym: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 17, y: 13, scriptId: 'CINNABAR_GYM_STATUES', facing: 'up' },
      { x: 15, y: 7, scriptId: 'CINNABAR_QUIZ', facing: 'up', argument: 0x01 },
      { x: 10, y: 1, scriptId: 'CINNABAR_QUIZ', facing: 'up', argument: 0x12 },
      { x: 9, y: 7, scriptId: 'CINNABAR_QUIZ', facing: 'up', argument: 0x13 },
      { x: 9, y: 13, scriptId: 'CINNABAR_QUIZ', facing: 'up', argument: 0x14 },
      { x: 1, y: 13, scriptId: 'CINNABAR_QUIZ', facing: 'up', argument: 0x05 },
      { x: 1, y: 7, scriptId: 'CINNABAR_QUIZ', facing: 'up', argument: 0x16 },
    ],
    npcs: [
      { id: 'blaine', scripted: true },
      { id: 'super_nerd1', scripted: true }, { id: 'super_nerd2', scripted: true }, { id: 'super_nerd3', scripted: true },
      { id: 'super_nerd4', scripted: true }, { id: 'super_nerd5', scripted: true }, { id: 'super_nerd6', scripted: true },
      { id: 'super_nerd7', scripted: true },
      { id: 'gym_guide', scripted: true },
    ],
  },
  FuchsiaMeetingRoom: {
    signTextOffsets: [],
    npcs: [{ id: 'safari_zone_worker1' }, { id: 'safari_zone_worker2' }, { id: 'safari_zone_worker3' }],
  },
  // F2 checkpoint-01 (SafariZoneGate.asm, SafariZoneCenter.asm).
  SafariZoneGate: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 10, y: 1, item: 'NUGGET', flag: 'HIDDEN_ITEM_SAFARI_ZONE_GATE_NUGGET' }],
    npcs: [{ id: 'safari_zone_worker1' }, { id: 'safari_zone_worker2' }],
  },
  SafariZoneCenter: {
    signTextOffsets: [symToOffset(0x27, 0x48ff), symToOffset(0x27, 0x490b)],
    npcs: [{ id: 'nugget', object: true }],
  },
  SafariZoneEast: {
    signTextOffsets: [symToOffset(0x27, 0x46d8), symToOffset(0x27, 0x46e4), symToOffset(0x27, 0x4723)],
    npcs: [{ id: 'full_restore' }, { id: 'max_potion' }, { id: 'carbos' }, { id: 'tm_37' }],
  },
  SafariZoneNorth: {
    signTextOffsets: [symToOffset(0x27, 0x473e), symToOffset(0x27, 0x474a), symToOffset(0x27, 0x4779),
      symToOffset(0x27, 0x4781), symToOffset(0x27, 0x47d7)],
    npcs: [{ id: 'protein' }, { id: 'tm_40' }],
  },
  SafariZoneWest: {
    signTextOffsets: [symToOffset(0x27, 0x4811), symToOffset(0x27, 0x481d), symToOffset(0x27, 0x489b),
      symToOffset(0x27, 0x48e5)],
    hiddenEvents: [{ x: 6, y: 5, item: 'REVIVE', flag: 'HIDDEN_ITEM_SAFARI_ZONE_WEST_REVIVE' }],
    npcs: [{ id: 'max_potion' }, { id: 'tm_32' }, { id: 'max_revive' }, { id: 'gold_teeth' }],
  },
  SafariZoneCenterRestHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'girl' }, { id: 'scientist' }],
  },
  SafariZoneSecretHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'fishing_guru', scripted: true }],
  },
  SafariZoneWestRestHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'scientist' }, { id: 'cooltrainer_m' }, { id: 'silph_worker_f' }],
  },
  SafariZoneEastRestHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'scientist' }, { id: 'rocker' }, { id: 'silph_worker_m' }],
  },
  SafariZoneNorthRestHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'scientist' }, { id: 'safari_zone_worker' }, { id: 'gentleman' }],
  },
  FuchsiaGoodRodHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'fishing_guru', scripted: true }],
  },
  WardensHouse: {
    signTextOffsets: [],
    scriptSignTextIds: [4, 5],
    npcs: [
      { id: 'warden', scripted: true },
      { id: 'rare_candy', object: true },
      { id: 'boulder', object: true },
    ],
  },
  Route11Gate1F: { signTextOffsets: [], npcs: [{ id: 'guard' }] },
  Route11Gate2F: {
    signTextOffsets: [symToOffset(0x28, 0x5a20), symToOffset(0x28, 0x5a90)],
    npcs: [{ id: 'youngster', scripted: true }, { id: 'oaks_aide', scripted: true }],
  },
  Route12Gate1F: {
    signTextOffsets: [],
    npcs: [{ id: 'guard' }],
  },
  Route12Gate2F: {
    signTextOffsets: [symToOffset(0x28, 0x5c5e), symToOffset(0x28, 0x5c8a)],
    npcs: [{ id: 'brunette_girl' }],
  },
  Route12SuperRodHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'fishing_guru', scripted: true }],
  },
  Route16Gate1F: {
    signTextOffsets: [],
    npcs: [{ id: 'guard', scripted: true }, { id: 'gambler' }],
  },
  Route16Gate2F: {
    signTextOffsets: [symToOffset(0x28, 0x6094), symToOffset(0x28, 0x60ca)],
    npcs: [{ id: 'little_boy' }, { id: 'little_girl' }],
  },
  Route16FlyHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'brunette_girl', scripted: true }, { id: 'bird' }],
  },
  Route18Gate1F: { signTextOffsets: [], npcs: [{ id: 'guard', scripted: true }] },
  Route18Gate2F: {
    signTextOffsets: [symToOffset(0x28, 0x624e), symToOffset(0x28, 0x6287)],
    npcs: [{ id: 'cook', scripted: true }],
  },
  Route8: {
    signTextOffsets: [symToOffset(0x28, 0x78c1)], // _Route8UndergroundSignText (text/Route8.asm)
    npcs: [
      { id: 'super_nerd1' }, { id: 'gambler1' }, { id: 'super_nerd2' }, { id: 'cooltrainer_f1' },
      { id: 'super_nerd3' }, { id: 'cooltrainer_f2' }, { id: 'cooltrainer_f3' }, { id: 'gambler2' },
      { id: 'cooltrainer_f4' },
    ],
  },
  Route7Gate: {
    signTextOffsets: [],
    npcs: [{ id: 'guard', scripted: true }],
  },
  Route8Gate: {
    signTextOffsets: [],
    npcs: [{ id: 'guard', scripted: true }],
  },
  UndergroundPathRoute7: {
    signTextOffsets: [],
    npcs: [{ id: 'middle_aged_man' }],
  },
  UndergroundPathRoute8: {
    signTextOffsets: [],
    npcs: [{ id: 'girl' }],
  },
  UndergroundPathWestEast: {
    signTextOffsets: [],
    npcs: [],
    hiddenEvents: [
      { x: 12, y: 2, item: 'NUGGET', flag: 'HIDDEN_ITEM_UNDERGROUND_PATH_WEST_EAST_NUGGET' },
      { x: 21, y: 5, item: 'ELIXER', flag: 'HIDDEN_ITEM_UNDERGROUND_PATH_WEST_EAST_ELIXER' },
    ],
  },
  // Note 249 (Pallet's south edge): Route 21, the strip below Pallet. Its nine objects in object_event order
  // (data/maps/objects/Route21.asm): four fishers and five swimmers, the second swimmer an OPP_CUE_BALL trainer. Each
  // prints its texts from its trainer header (readTrainerHeader).
  Route21: {
    signTextOffsets: [],
    npcs: [
      { id: 'fisher1' }, { id: 'fisher2' }, { id: 'swimmer1' }, { id: 'swimmer2' }, { id: 'swimmer3' },
      { id: 'swimmer4' }, { id: 'swimmer5' }, { id: 'fisher3' }, { id: 'fisher4' },
    ] },
  // Route19 retains both its north Fuchsia connection and west Route20 seam. Route20_Script's Seafoam reset
  // belongs to checkpoint-02; this checkpoint uses only the standard trainer script and its text pointers.
  Route19: {
    signTextOffsets: [symToOffset(0x29, 0x6276)],
    npcs: [
      { id: 'cooltrainer_m1' }, { id: 'cooltrainer_m2' },
      { id: 'swimmer1' }, { id: 'swimmer2' }, { id: 'swimmer3' }, { id: 'swimmer4' },
      { id: 'swimmer5' }, { id: 'swimmer6' }, { id: 'swimmer7' }, { id: 'swimmer8' },
    ],
  },
  Route20: {
    signTextOffsets: [symToOffset(0x29, 0x65e1), symToOffset(0x29, 0x65e1)],
    npcs: [
      { id: 'swimmer1' }, { id: 'swimmer2' }, { id: 'swimmer3' }, { id: 'swimmer4' }, { id: 'swimmer5' },
      { id: 'swimmer6' }, { id: 'cooltrainer_m' }, { id: 'swimmer7' }, { id: 'swimmer8' }, { id: 'swimmer9' },
    ],
  },
  SummerBeachHouse: {
    signTextOffsets: [symToOffset(0x28, 0x63eb), symToOffset(0x28, 0x645a),
      symToOffset(0x28, 0x64b4), symToOffset(0x28, 0x64d4)],
    npcs: [{ id: 'surfin_dude', scripted: true }, { id: 'pikachu', scripted: true }],
  },
  // H1 checkpoint-02a (data/maps/objects/SeafoamIslands*.asm). Every boulder is an `object`: BOULDER_MOVEMENT_BYTE_2
  // on the pushable ones, NONE on B3F's 5 and 6 and B4F's 1 and 2 (no movementByte2, so they can't be pushed).
  // ARTICUNO (B4F object 3) is a species, not a trainer class, so it is `scripted`; checkpoint-03 builds its battle.
  SeafoamIslands1F: {
    signTextOffsets: [],
    npcs: [{ id: 'boulder1', object: true }, { id: 'boulder2', object: true }],
  },
  SeafoamIslandsB1F: {
    signTextOffsets: [],
    npcs: [{ id: 'boulder1', object: true }, { id: 'boulder2', object: true }],
  },
  SeafoamIslandsB2F: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 15, y: 15, item: 'NUGGET', flag: 'HIDDEN_ITEM_SEAFOAM_ISLANDS_B2F_NUGGET' }],
    npcs: [{ id: 'boulder1', object: true }, { id: 'boulder2', object: true }],
  },
  SeafoamIslandsB3F: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 9, y: 16, item: 'MAX_ELIXER', flag: 'HIDDEN_ITEM_SEAFOAM_ISLANDS_B3F_MAX_ELIXER' }],
    npcs: [
      { id: 'boulder1', object: true }, { id: 'boulder2', object: true }, { id: 'boulder3', object: true },
      { id: 'boulder4', object: true }, { id: 'boulder5', object: true }, { id: 'boulder6', object: true },
    ],
  },
  SeafoamIslandsB4F: {
    // The bg events in object order: (9,15) the boulders' sign, then (23,1) the danger sign.
    signTextOffsets: [symToOffset(0x27, 0x5e1b), symToOffset(0x27, 0x5e45)],
    hiddenEvents: [{ x: 25, y: 17, item: 'ULTRA_BALL', flag: 'HIDDEN_ITEM_SEAFOAM_ISLANDS_B4F_ULTRA_BALL' }],
    npcs: [{ id: 'boulder1', object: true }, { id: 'boulder2', object: true }, { id: 'articuno', scripted: true }],
  },
  // C1 checkpoint-03: Vermilion City's seven objects. The five farcall signs print the bank-3C `.text` roots, whose
  // text_far children (bank 2D) are the signs' text; the Mart and Pokecenter signs are the shared MartSignText and
  // PokeCenterSignText. The Machop's text_far is followed by its cry (a handler); the Gambler1, Sailor1 and Jenny
  // texts are text_asm handlers, so their dialogue comes from engine code.
  VermilionCity: {
    signTextOffsets: [
      symToOffset(0x2d, 0x5b88), symToOffset(0x2d, 0x5bb6),
      symToOffset(0x26, 0x40d2), symToOffset(0x26, 0x40fc),
      symToOffset(0x2d, 0x5c2d), symToOffset(0x2d, 0x5c53),
      symToOffset(0x2d, 0x5c96),
    ],
    hiddenEvents: [{ x: 14, y: 11, item: 'MAX_ETHER', flag: 'HIDDEN_ITEM_VERMILION_CITY_MAX_ETHER' }],
    npcs: [
      { id: 'beauty' },
      { id: 'gambler1', scripted: true },
      { id: 'sailor1', scripted: true },
      { id: 'gambler2' },
      { id: 'machop', scripted: true },
      { id: 'sailor2' },
      { id: 'officer_jenny', scripted: true },
    ],
  },
  // C2 checkpoint-01 (data/maps/objects/*.asm): these are the two ship maps and the dock.
  // The cook and dock handlers are supplied by the port; the rest print their ROM text.
  VermilionDock: {
    signTextOffsets: [],
    npcs: [],
  },
  SSAnne1F: {
    signTextOffsets: [],
    npcs: [{ id: 'waiter' }, { id: 'sailor' }],
  },
  SSAnne2F: {
    signTextOffsets: [],
    npcs: [{ id: 'waiter' }, { id: 'rival', scripted: true }],
  },
  // C2 checkpoint-04: the Captain-room signs' text_far bodies (Trash and Seasick Book).
  SSAnneCaptainsRoom: {
    signTextOffsets: [symToOffset(0x26, 0x557e), symToOffset(0x26, 0x559b)],
    npcs: [{ id: 'captain' }],
  },
  SSAnne2FRooms: {
    signTextOffsets: [],
    npcs: [
      { id: 'gentleman1' }, { id: 'fisher' }, { id: 'gentleman2' }, { id: 'cooltrainer_f' },
      { id: 'gentleman3', scripted: true }, { id: 'max_ether', object: true }, { id: 'gentleman4' },
      { id: 'gramps' }, { id: 'rare_candy', object: true }, { id: 'gentleman5' }, { id: 'little_boy' },
      { id: 'brunette_girl' }, { id: 'beauty' },
    ],
  },
  SSAnne3F: {
    signTextOffsets: [],
    npcs: [{ id: 'sailor' }],
  },
  SSAnneBow: {
    signTextOffsets: [],
    npcs: [
      { id: 'super_nerd' }, { id: 'sailor1' }, { id: 'cooltrainer_m' }, { id: 'sailor2' }, { id: 'sailor3' },
    ],
  },
  SSAnne1FRooms: {
    signTextOffsets: [],
    npcs: [
      { id: 'gentleman1' }, { id: 'gentleman2' }, { id: 'youngster' }, { id: 'cooltrainer_f' },
      { id: 'girl1' }, { id: 'middle_aged_man' }, { id: 'little_girl' }, { id: 'wigglytuff', scripted: true },
      { id: 'girl2' }, { id: 'tm_body_slam' }, { id: 'gentleman3' },
    ],
  },
  SSAnneB1F: {
    signTextOffsets: [],
    npcs: [],
  },
  SSAnneB1FRooms: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 3, y: 1, item: 'HYPER_POTION', flag: 'HIDDEN_ITEM_SS_ANNE_B1F_ROOMS_HYPER_POTION' }],
    npcs: [
      { id: 'sailor1' }, { id: 'sailor2' }, { id: 'sailor3' }, { id: 'sailor4' }, { id: 'sailor5' },
      { id: 'fisher' }, { id: 'super_nerd' }, { id: 'machoke', scripted: true },
      { id: 'ether' }, { id: 'tm_rest' }, { id: 'max_potion' },
    ],
  },
  SSAnneKitchen: {
    signTextOffsets: [],
    hiddenEvents: [
      // SPRITE_FACING_DOWN is only the routine's argument; PrintTrashText never reads it, so no facing gate.
      { x: 13, y: 5, scriptId: 'PRINT_TRASH_TEXT' },
      { x: 13, y: 7, scriptId: 'PRINT_TRASH_TEXT' },
      { x: 13, y: 9, item: 'GREAT_BALL', flag: 'HIDDEN_ITEM_SS_ANNE_KITCHEN_GREAT_BALL' },
    ],
    npcs: [
      { id: 'cook1' }, { id: 'cook2' }, { id: 'cook3' }, { id: 'cook4' },
      { id: 'cook5' }, { id: 'cook6' }, { id: 'cook7', scripted: true },
    ],
  },
  VermilionPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },  // pret's hidden_events_for order: the PC first
      { x: 0, y: 4, facing: 'left', program: 'VermilionCityPokecenterBenchGuyText', textOffset: symToOffset(0x27, 0x6257) },  // PrintBenchGuyText: BenchGuyTextPointers' LEFT (the row's UP is not read)
    ],
    npcs: [
      { id: 'nurse', textOffset: symToOffset(0x2c, 0x7772) },
      { id: 'fishing_guru' },
      { id: 'sailor' },
      { id: 'link_receptionist', textOffset: symToOffset(0x2c, 0x788d) },
      { id: 'chansey', textOffset: symToOffset(0x26, 0x431d) },
    ],
  },
  VermilionMart: {
    signTextOffsets: [],
    npcs: [{ id: 'clerk', textOffset: symToOffset(0x2c, 0x74a1) }, { id: 'cooltrainer_m' }, { id: 'cooltrainer_f' }],
  },
  // C1 checkpoint-04: the three small houses. The Pidgey (text_far, then PlayCry) and the guru (text_asm) are engine
  // handlers, so they emit no dialogue; the youngster, the letter and the gentleman are text_far only.
  VermilionPidgeyHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'youngster' }, { id: 'pidgey', scripted: true }, { id: 'letter' }],
  },
  VermilionOldRodHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'fishing_guru', scripted: true }],
  },
  VermilionTradeHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'gentleman' }],
  },
  PokemonFanClub: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 1, y: 0, scriptId: 'FAN_CLUB_PICTURE_1' },
      { x: 6, y: 0, scriptId: 'FAN_CLUB_PICTURE_2' },
    ],
    npcs: [
      { id: 'clefairy_fan' }, { id: 'seel_fan' }, { id: 'clefairy' },
      { id: 'seel' }, { id: 'chairman' }, { id: 'receptionist' },
    ],
  },
  // D2 checkpoint-02: both Tower floors are CEMETERY. The 2F rival's text_asm is
  // handled by the map script; do not use readMapText's simple-text fallback.
  PokemonTower1F: {
    signTextOffsets: [],
    npcs: [
      { id: 'link_receptionist' }, { id: 'middle_aged_woman' }, { id: 'balding_guy' },
      { id: 'girl' }, { id: 'channeler' },
    ],
  },
  PokemonTower2F: {
    signTextOffsets: [],
    npcs: [{ id: 'rival', scripted: true }, { id: 'channeler' }],
  },
  PokemonTower3F: {
    signTextOffsets: [],
    npcs: [
      { id: 'channeler1' }, { id: 'channeler2' }, { id: 'channeler3' }, { id: 'escape_rope', object: true },
    ],
  },
  PokemonTower4F: {
    signTextOffsets: [],
    npcs: [
      { id: 'channeler1' }, { id: 'channeler2' }, { id: 'channeler3' },
      { id: 'elixer', object: true }, { id: 'awakening', object: true }, { id: 'hp_up', object: true },
    ],
  },
  // D2 checkpoint-04: the purified zone and hidden Elixer on 5F; Marowak and two balls on 6F.
  PokemonTower5F: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 4, y: 12, item: 'ELIXER', flag: 'HIDDEN_ITEM_POKEMON_TOWER_5F_ELIXER' }],
    npcs: [
      { id: 'channeler1' }, { id: 'channeler2' }, { id: 'channeler3' }, { id: 'channeler4' },
      { id: 'channeler5' }, { id: 'nugget', object: true },
    ],
  },
  PokemonTower6F: {
    signTextOffsets: [],
    npcs: [
      { id: 'channeler1' }, { id: 'channeler2' }, { id: 'channeler3' },
      { id: 'rare_candy', object: true }, { id: 'x_accuracy', object: true },
    ],
  },
  PokemonTower7F: {
    signTextOffsets: [],
    npcs: [
      { id: 'jessie', scripted: true }, { id: 'james', scripted: true }, { id: 'mr_fuji', scripted: true },
    ],
  },
  Route24: {
    signTextOffsets: [],
    hiddenEvents: [],
    npcs: [
      { id: 'cooltrainer_m1' },
      { id: 'cooltrainer_m2' },
      { id: 'cooltrainer_m3' },
      { id: 'cooltrainer_f1' },
      { id: 'youngster1' },
      { id: 'cooltrainer_f2' },
      { id: 'youngster2' },
      { id: 'tm_thunder_wave', object: true },
      { id: 'cooltrainer_m4' },
    ],
  },
  Route25: {
    signTextOffsets: [symToOffset(0x29, 0x75f5)],
    hiddenEvents: [
      { x: 38, y: 3, item: 'ETHER', flag: 'HIDDEN_ITEM_ROUTE_25_ETHER' },
      { x: 10, y: 1, item: 'ELIXER', flag: 'HIDDEN_ITEM_ROUTE_25_ELIXER' },
    ],
    npcs: [
      { id: 'youngster1' }, { id: 'youngster2' }, { id: 'cooltrainer_m' },
      { id: 'cooltrainer_f1' }, { id: 'youngster3' }, { id: 'cooltrainer_f2' },
      { id: 'hiker1' }, { id: 'hiker2' }, { id: 'hiker3' },
      { id: 'tm_seismic_toss', object: true },
    ],
  },
  BillsHouse: {
    signTextOffsets: [],
    hiddenEvents: [{ x: 1, y: 4, scriptId: 'BILLS_HOUSE_PC', facing: 'up' }],
    npcs: [{ id: 'bill_pokemon' }, { id: 'bill1' }, { id: 'bill2' }],
  },
  MtMoon1F: {
    signTextOffsets: [symToOffset(0x26, 0x4a2a)],
    npcs: [
      { id: 'hiker' },
      { id: 'youngster1' },
      { id: 'cooltrainer_f1' },
      { id: 'super_nerd' },
      { id: 'cooltrainer_f2' },
      { id: 'youngster2' },
      { id: 'youngster3' },
      { id: 'potion1', object: true },
      { id: 'moon_stone', object: true },
      { id: 'rare_candy', object: true },
      { id: 'escape_rope', object: true },
      { id: 'potion2', object: true },
      { id: 'tm_water_gun', object: true },
    ],
  },
  MtMoonB1F: { signTextOffsets: [], npcs: [] },
  MtMoonB2F: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 18, y: 12, item: 'MOON_STONE', flag: 'HIDDEN_ITEM_MT_MOON_B2F_MOON_STONE' },
      { x: 33, y: 9, item: 'ETHER', flag: 'HIDDEN_ITEM_MT_MOON_B2F_ETHER' },
    ],
    npcs: [
      { id: 'super_nerd', scripted: true },
      { id: 'jessie', scripted: true },
      { id: 'rocket1' },
      { id: 'rocket2' },
      { id: 'rocket3' },
      { id: 'james', scripted: true },
      { id: 'dome_fossil', object: true, scripted: true },
      { id: 'helix_fossil', object: true, scripted: true },
      { id: 'hp_up', object: true },
      { id: 'tm_mega_punch', object: true },
    ],
  },
  PewterCity: {
    signTextOffsets: [
      symToOffset(0x2d, 0x4d35), symToOffset(0x2d, 0x4d81),
      symToOffset(0x26, 0x40d2), symToOffset(0x26, 0x40fc),
      symToOffset(0x2d, 0x4de8), symToOffset(0x2d, 0x4e02), symToOffset(0x2d, 0x4e43),
    ],
    npcs: [
      { id: 'cooltrainer_f' },
      { id: 'cooltrainer_m' },
      { id: 'super_nerd1', scripted: true }, // museum guide, V2b
      { id: 'super_nerd2', textOffset: symToOffset(0x2d, 0x4c4b) },
      { id: 'youngster', scripted: true }, // gym guide, V2b
    ] },
  RockTunnelPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, facing: 'left', program: 'RockTunnelPokecenterBenchGuyText', textOffset: symToOffset(0x27, 0x61c5) },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ],
    npcs: [
      { id: 'nurse', textOffset: symToOffset(0x2c, 0x7772) },
      { id: 'gentleman' },
      { id: 'fisher' },
      { id: 'link_receptionist', textOffset: symToOffset(0x2c, 0x788d) },
      { id: 'chansey', textOffset: symToOffset(0x26, 0x431d) },
    ],
  },
  PewterPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, facing: 'left', program: 'PewterCityPokecenterBenchGuyText', textOffset: symToOffset(0x27, 0x60d5) },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ],
    npcs: [
      { id: 'nurse', textOffset: symToOffset(0x2c, 0x7772) },
      { id: 'gentleman' },
      { id: 'jigglypuff', scripted: true }, // V2c
      { id: 'link_receptionist', textOffset: symToOffset(0x2c, 0x788d) },
      { id: 'cooltrainer_f', textOffset: symToOffset(0x2a, 0x6e34) },
      { id: 'chansey', textOffset: symToOffset(0x26, 0x431d) },
    ] },
  MtMoonPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, facing: 'left', program: 'MtMoonPokecenterBenchGuyText', textOffset: symToOffset(0x27, 0x618b) },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ],
    npcs: [
      { id: 'nurse', textOffset: symToOffset(0x2c, 0x7772) },
      { id: 'youngster' },
      { id: 'gentleman' },
      { id: 'magikarp_salesman', scripted: true },
      { id: 'clipboard', object: true },
      { id: 'link_receptionist', textOffset: symToOffset(0x2c, 0x788d) },
      { id: 'chansey', textOffset: symToOffset(0x26, 0x431d) },
    ],
  },
  CeruleanCity: {
    signTextOffsets: [
      symToOffset(0x2d, 0x54e2), symToOffset(0x2d, 0x5516),
      symToOffset(0x26, 0x40d2), symToOffset(0x26, 0x40fc),
      symToOffset(0x2d, 0x5562), symToOffset(0x2d, 0x558d),
    ],
    hiddenEvents: [{ x: 15, y: 8, item: 'RARE_CANDY', flag: 'HIDDEN_ITEM_CERULEAN_CITY_RARE_CANDY' }],
    npcs: [
      { id: 'rival', scripted: true },
      { id: 'rocket', scripted: true },
      { id: 'cooltrainer_m' },
      { id: 'super_nerd1' },
      { id: 'super_nerd2' },
      { id: 'guard1' },
      { id: 'cooltrainer_f1', scripted: true },
      { id: 'electrode', scripted: true },
      { id: 'cooltrainer_f2' },
      { id: 'super_nerd3' },
      { id: 'guard2' },
    ],
  },
  CeruleanPokecenter: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 0, y: 4, facing: 'left', program: 'CeruleanCityPokecenterBenchGuyText', textOffset: symToOffset(0x27, 0x611c) },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ],
    npcs: [
      { id: 'nurse', textOffset: symToOffset(0x2c, 0x7772) },
      { id: 'super_nerd' },
      { id: 'gentleman' },
      { id: 'link_receptionist', textOffset: symToOffset(0x2c, 0x788d) },
      { id: 'chansey', textOffset: symToOffset(0x26, 0x431d) },
    ],
  },
  CeruleanMart: {
    signTextOffsets: [],
    npcs: [{ id: 'clerk', textOffset: symToOffset(0x2c, 0x74a1) }, { id: 'cooltrainer_m' }, { id: 'cooltrainer_f' }],
  },
  CeruleanTrashedHouse: {
    signTextOffsets: [symToOffset(0x2a, 0x6fd6)],
    npcs: [{ id: 'fishing_guru', scripted: true }, { id: 'girl' }],
  },
  CeruleanBadgeHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'middle_aged_man', scripted: true }],
  },
  CeruleanMelaniesHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'melanie', scripted: true }, { id: 'bulbasaur' }, { id: 'oddish' }, { id: 'sandshrew' }],
  },
  BikeShop: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 1, y: 0, program: 'NewBicycleText', textOffset: symToOffset(0x27, 0x64af) },
      { x: 2, y: 1, program: 'NewBicycleText', textOffset: symToOffset(0x27, 0x64af) },
      { x: 1, y: 2, program: 'NewBicycleText', textOffset: symToOffset(0x27, 0x64af) },
      { x: 3, y: 2, program: 'NewBicycleText', textOffset: symToOffset(0x27, 0x64af) },
      { x: 0, y: 4, program: 'NewBicycleText', textOffset: symToOffset(0x27, 0x64af) },
      { x: 1, y: 5, program: 'NewBicycleText', textOffset: symToOffset(0x27, 0x64af) },
    ],
    npcs: [{ id: 'clerk', scripted: true }, { id: 'middle_aged_woman', scripted: true }, { id: 'youngster', scripted: true }],
  },
  PewterMart: {
    signTextOffsets: [],
    npcs: [
      { id: 'clerk', textOffset: symToOffset(0x2c, 0x74a1) },
      { id: 'youngster' },
      { id: 'super_nerd' },
    ] },
  PewterNidoranHouse: {
    signTextOffsets: [],
    npcs: [
      { id: 'nidoran' },
      { id: 'little_boy' },
      { id: 'middle_aged_man' },
    ] },
  PewterSpeechHouse: {
    signTextOffsets: [],
    npcs: [{ id: 'gambler' }, { id: 'youngster' }] },

  // ── V3: Pewter Gym + Museum (notes/88-v3-plan.md) ──
  // Ids: pret's const_export names minus the map prefix, lowercased, in ROM object order.
  PewterGym: {
    signTextOffsets: [],
    // V3 checkpoint-03a: engine/events/hidden_events/gym_statues.asm returns unless the player faces up.
    hiddenEvents: [
      { x: 3, y: 10, scriptId: 'PEWTER_GYM_STATUES', facing: 'up' },
      { x: 6, y: 10, scriptId: 'PEWTER_GYM_STATUES', facing: 'up' },
    ],
    npcs: [
      { id: 'brock' },          // PewterGymBrockText (story/pewter_gym.ts)
      { id: 'cooltrainer_m' }, // PewterGymTrainerHeader0
      { id: 'gym_guide' },      // PewterGymGuideText (story/pewter_gym.ts)
    ] },
  CeruleanGym: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 3, y: 11, scriptId: 'CERULEAN_GYM_STATUES', facing: 'up' },
      { x: 6, y: 11, scriptId: 'CERULEAN_GYM_STATUES', facing: 'up' },
    ],
    npcs: [
      { id: 'misty' },
      { id: 'cooltrainer_f' },
      { id: 'swimmer' },
      { id: 'gym_guide' },
    ],
  },
  VermilionGym: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 3, y: 14, scriptId: 'VERMILION_GYM_STATUES', facing: 'up' },
      { x: 6, y: 14, scriptId: 'VERMILION_GYM_STATUES', facing: 'up' },
      // PrintTrashText's facing argument is unused, so the plain can has no facing gate.
      { x: 6, y: 1, scriptId: 'PRINT_TRASH_TEXT' },
      ...[1, 3, 5, 7, 9].flatMap((x, col) => [7, 9, 11].map((y, row) => ({
        x, y, scriptId: 'VERMILION_GYM_TRASH', argument: col * 3 + row,
      }))),
    ],
    npcs: [
      { id: 'lt_surge', scripted: true },
      { id: 'gentleman' },
      { id: 'super_nerd' },
      { id: 'sailor' },
      { id: 'gym_guide', scripted: true },
    ],
  },
  // D3 checkpoint-06: Erika and the seven standard trainers. Erika's text_asm has no header;
  // def_trainers 2 makes the seven headers correspond to objects 2–8.
  CeladonGym: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 3, y: 15, scriptId: 'CELADON_GYM_STATUES', facing: 'up' },
      { x: 6, y: 15, scriptId: 'CELADON_GYM_STATUES', facing: 'up' },
    ],
    npcs: [
      { id: 'erika', scripted: true },
      // Defeated-trainer saves key by id, so each object keeps a distinct key even where
      // the visible sprite is the same. `sprite` remains the ROM-derived picture class.
      { id: 'cooltrainer_f1' }, { id: 'beauty1' }, { id: 'cooltrainer_f2' }, { id: 'beauty2' },
      { id: 'cooltrainer_f3' }, { id: 'beauty3' }, { id: 'cooltrainer_f4' },
    ],
  },
  // F1 checkpoint-05: Koga and the six standard trainer headers. The guide and Koga use text_asm handlers.
  FuchsiaGym: {
    signTextOffsets: [],
    hiddenEvents: [
      { x: 3, y: 15, scriptId: 'FUCHSIA_GYM_STATUES', facing: 'up' },
      { x: 6, y: 15, scriptId: 'FUCHSIA_GYM_STATUES', facing: 'up' },
    ],
    npcs: [
      { id: 'koga', scripted: true },
      { id: 'rocker1' }, { id: 'rocker2' }, { id: 'rocker3' },
      { id: 'rocker4' }, { id: 'rocker5' }, { id: 'rocker6' },
      { id: 'gym_guide', scripted: true },
    ],
  },
  Museum1F: {
    signTextOffsets: [],
    // data/events/hidden_events.asm. The argument SPRITE_FACING_UP isn't read: any facing finds them (V3 checkpoint-02c).
    hiddenEvents: [
      { x: 2, y: 3, scriptId: 'AERODACTYL_FOSSIL' },
      { x: 2, y: 6, scriptId: 'KABUTOPS_FOSSIL' },
    ],
    npcs: [
      // Every text farcalls a Museum1F_2.asm body — V3 checkpoint-02
      { id: 'scientist1' },
      { id: 'gambler' },
      { id: 'scientist2' },
      { id: 'scientist3' },
      { id: 'old_amber' },
    ] },
  Museum2F: {
    signTextOffsets: [
      symToOffset(0x2a, 0x650a), // _Museum2FSpaceShuttleSignText
      symToOffset(0x2a, 0x6522), // _Museum2FMoonStoneSignText
    ],
    npcs: [
      { id: 'youngster' },
      { id: 'gramps' },
      { id: 'scientist' },
      { id: 'brunette_girl' },
      { id: 'hiker' },          // Museum2FHikerText (text_asm) — V3 checkpoint-02
    ] },

  // ── V1: Route 2 + Viridian Forest (notes/02-v1-plan.md) ──
  // NPC ids are pret's const_export names minus the map prefix, lowercased
  // (data/maps/objects/<Map>.asm), in ROM object order. Facing comes from the bytes.
  Route2: {
    signTextOffsets: [
      symToOffset(0x28, 0x6d57), // _Route2SignText
      symToOffset(0x28, 0x6d7c), // _Route2DiglettsCaveSignText
    ],
    npcs: [
      { id: 'moon_stone', object: true },
      { id: 'hp_up', object: true },
    ] },
  Route2Gate: {
    signTextOffsets: [],
    npcs: [
      // Talks through OaksAideScript (engine/events/oaks_aide.asm) — V1b
      { id: 'oaks_aide', scripted: true },
      { id: 'youngster' },
    ] },
  Route2TradeHouse: {
    signTextOffsets: [],
    npcs: [
      { id: 'scientist' },
      // In-game trade TRADE_FOR_MILES (DoInGameTradeDialogue) — slice A4
      { id: 'gameboy_kid', scripted: true },
    ] },
  DiglettsCave: { signTextOffsets: [], npcs: [] },
  DiglettsCaveRoute11: { signTextOffsets: [], npcs: [{ id: 'gambler' }] },
  DiglettsCaveRoute2: {
    signTextOffsets: [],
    npcs: [
      { id: 'fishing_guru' },
    ] },
  ViridianForest: {
    signTextOffsets: [
      symToOffset(0x26, 0x45fa), // _ViridianForestTrainerTips1Text
      symToOffset(0x26, 0x4643), // _ViridianForestUseAntidoteSignText
      symToOffset(0x26, 0x4674), // _ViridianForestTrainerTips2Text
      symToOffset(0x26, 0x46b6), // _ViridianForestTrainerTips3Text
      symToOffset(0x26, 0x4703), // _ViridianForestTrainerTips4Text
      // Yellow bug, reproduced on purpose: the LEAVING VIRIDIAN FOREST sign prints
      // TRAINER TIPS 1 (scripts/ViridianForest.asm ViridianForestLeavingSignText:
      // "supposed to be ViridianForestPrintLeavingSignText")
      symToOffset(0x26, 0x45fa),
    ],
    hiddenEvents: [
      // data/events/hidden_events.asm
      { x: 1, y: 18, item: 'POTION', flag: 'HIDDEN_ITEM_VIRIDIAN_FOREST_POTION' },
      { x: 16, y: 42, item: 'ANTIDOTE', flag: 'HIDDEN_ITEM_VIRIDIAN_FOREST_ANTIDOTE' },
    ],
    npcs: [
      { id: 'youngster1' },
      { id: 'youngster2' },   // Bug Catcher
      { id: 'youngster3' },   // Bug Catcher
      { id: 'youngster4' },   // Bug Catcher
      { id: 'cooltrainer_f' },                    // Lass
      { id: 'youngster5' },  // Bug Catcher
      { id: 'potion1', object: true },
      { id: 'potion2', object: true },
      { id: 'poke_ball', object: true },
      { id: 'youngster6' },
    ] },
  ViridianForestSouthGate: {
    signTextOffsets: [],
    npcs: [
      { id: 'girl' },
      { id: 'little_girl' },
    ] },
  ViridianForestNorthGate: {
    signTextOffsets: [],
    npcs: [
      { id: 'super_nerd' },
      { id: 'gramps' },
    ] } };

// ── Map names that we extract ──────────────────────────────────

export const EXTRACTABLE_MAPS: Record<string, number> = {
  PalletTown: 0x00,
  ViridianCity: 0x01,
  Route1: 0x0C,
  Route22: 0x21,
  Route22Gate: 0xC1,
  Route23: 0x22,
  IndigoPlateau: 0x09,
  VictoryRoad1F: 0x6C,
  VictoryRoad2F: 0xC2,
  VictoryRoad3F: 0xC6,
  // I2 checkpoint-01 (scripts/IndigoPlateauLobby.asm and the Elite Four rooms).
  IndigoPlateauLobby: 0xAE,
  LoreleisRoom: 0xF5,
  BrunosRoom: 0xF6,
  // I2 checkpoint-02 (scripts/LancesRoom.asm and ChampionsRoom.asm).
  LancesRoom: 0x71,
  ChampionsRoom: 0x78,
  AgathasRoom: 0xF7,
  RedsHouse1F: 0x25,
  RedsHouse2F: 0x26,
  BluesHouse: 0x27,
  OaksLab: 0x28,
  ViridianPokecenter: 0x29,
  ViridianMart: 0x2A,
  ViridianSchoolHouse: 0x2B,
  ViridianNicknameHouse: 0x2C,
  // I1 checkpoint-01: Viridian Gym.
  ViridianGym: 0x2D,
  Route2: 0x0D,
  DiglettsCaveRoute2: 0x2E,
  ViridianForestNorthGate: 0x2F,
  Route2TradeHouse: 0x30,
  Route2Gate: 0x31,
  ViridianForestSouthGate: 0x32,
  ViridianForest: 0x33,
  PewterCity: 0x02,
  CeruleanCity: 0x03,
  CeruleanPokecenter: 0x40,
  CeruleanMart: 0x43,
  CeruleanTrashedHouse: 0x3E,
  CeruleanBadgeHouse: 0xE6,
  CeruleanMelaniesHouse: 0x3F,
  BikeShop: 0x42,
  BillsHouse: 0x58,
  PewterNidoranHouse: 0x37,
  PewterMart: 0x38,
  PewterSpeechHouse: 0x39,
  PewterPokecenter: 0x3A,
  Museum1F: 0x34,
  Museum2F: 0x35,
  PewterGym: 0x36,
  CeruleanGym: 0x41,
  Route3: 0x0E,
  Route4: 0x0F,
  Route9: 0x14,
  Route10: 0x15,
  LavenderTown: 0x04,
  RockTunnel1F: 0x52,
  RockTunnelB1F: 0xE8,
  Route21: 0x20,
  Route19: 0x1E,
  Route20: 0x1F,
  SummerBeachHouse: 0xF8,
  // H2 checkpoint-01: Cinnabar Island and its two in-scope buildings.
  CinnabarIsland: 0x08,
  CinnabarPokecenter: 0xAB,
  CinnabarMart: 0xAC,
  CinnabarLab: 0xA7,
  CinnabarLabTradeRoom: 0xA8,
  CinnabarLabMetronomeRoom: 0xA9,
  CinnabarLabFossilRoom: 0xAA,
  // H2 checkpoint-03a: Pokémon Mansion's four floors (constants/map_constants.asm).
  PokemonMansion1F: 0xA5,
  PokemonMansion2F: 0xD6,
  PokemonMansion3F: 0xD7,
  PokemonMansionB1F: 0xD8,
  // H2 checkpoint-04: Blaine's Gym.
  CinnabarGym: 0xA6,
  // H1 checkpoint-02a: the Seafoam Islands floors (constants/map_constants.asm).
  SeafoamIslands1F: 0xC0,
  SeafoamIslandsB1F: 0x9F,
  SeafoamIslandsB2F: 0xA0,
  SeafoamIslandsB3F: 0xA1,
  SeafoamIslandsB4F: 0xA2,
  Route5: 0x10,
  // E2 checkpoint-03 (scripts/Daycare.asm).
  Daycare: 0x48,
  Route5Gate: 0x46,
  UndergroundPathRoute5: 0x47,
  Route6: 0x11,
  Route6Gate: 0x49,
  UndergroundPathRoute6: 0x4A,
  UndergroundPathNorthSouth: 0x77,
  Route7: 0x12,
  Route8: 0x13,
  Route7Gate: 0x4C,
  UndergroundPathRoute7: 0x4D,
  Route8Gate: 0x4F,
  UndergroundPathRoute8: 0x50,
  UndergroundPathWestEast: 0x79,
  Route24: 0x23,
  Route25: 0x24,
  MtMoon1F: 0x3B,
  MtMoonB1F: 0x3C,
  MtMoonB2F: 0x3D,
  MtMoonPokecenter: 0x44,
  RockTunnelPokecenter: 0x51,
  DiglettsCave: 0xC5,
  DiglettsCaveRoute11: 0x55,
  VermilionCity: 0x05,
  // D3 checkpoint-02: five runtime maps plus Route 16 (extracted as scenery only).
  CeladonCity: 0x06,
  // D4 checkpoint-01.
  GameCorner: 0x87,
  // D4 checkpoint-04.
  RocketHideoutB1F: 0xC7,
  // D4 checkpoint-05.
  RocketHideoutB2F: 0xC8,
  RocketHideoutB3F: 0xC9,
  // D4 checkpoint-06a.
  RocketHideoutB4F: 0xCA,
  RocketHideoutElevator: 0xCB,
  // D4 checkpoint-02. Deliberately absent from MAP_ID_TO_NAME so CeladonCity.json keeps
  // its original UnknownMap_137 warp; GameMap resolves that front door at runtime.
  GameCornerPrizeRoom: 0x89,
  // D3 checkpoint-03: Celadon Mansion, 1F through the roof house.
  CeladonMansion1F: 0x80,
  CeladonMansion2F: 0x81,
  CeladonMansion3F: 0x82,
  CeladonMansionRoof: 0x83,
  CeladonMansionRoofHouse: 0x84,
  // D3 checkpoint-04: Celadon Dept Store, 1F through the roof.
  CeladonMart1F: 0x7A,
  CeladonMart2F: 0x7B,
  CeladonMart3F: 0x7C,
  CeladonMart4F: 0x7D,
  CeladonMartRoof: 0x7E,
  CeladonMart5F: 0x88,
  // D3 checkpoint-05: Celadon Dept Store elevator.
  CeladonMartElevator: 0x7F,
  Route16: 0x1B,
  Route17: 0x1C,
  // F1 checkpoint-04b.
  Route18: 0x1D,
  Route18Gate1F: 0xBE,
  Route18Gate2F: 0xBF,
  // F1 checkpoint-02.
  Route13: 0x18,
  Route14: 0x19,
  Route15: 0x1A,
  Route15Gate1F: 0xB8,
  Route15Gate2F: 0xB9,
  // F1 checkpoint-03.
  FuchsiaCity: 0x07,
  // G1 checkpoint-01: Saffron City and its four buildings.
  SaffronCity: 0x0A,
  // G2 checkpoint-01.
  CopycatsHouse1F: 0xAF,
  CopycatsHouse2F: 0xB0,
  FightingDojo: 0xB1,
  SaffronGym: 0xB2,
  // G1 checkpoint-02a: Silph Co 1F–5F.
  SilphCo1F: 0xB5,
  SilphCo2F: 0xCF,
  SilphCo3F: 0xD0,
  SilphCo4F: 0xD1,
  SilphCo5F: 0xD2,
  SilphCo6F: 0xD3,
  SilphCo7F: 0xD4,
  SilphCo8F: 0xD5,
  SilphCo9F: 0xE9,
  SilphCo10F: 0xEA,
  SilphCo11F: 0xEB,
  SilphCoElevator: 0xEC,
  SaffronPidgeyHouse: 0xB3,
  SaffronMart: 0xB4,
  SaffronPokecenter: 0xB6,
  MrPsychicsHouse: 0xB7,
  // F1 checkpoint-05.
  FuchsiaGym: 0x9D,
  FuchsiaMart: 0x98,
  FuchsiaBillsGrandpasHouse: 0x99,
  FuchsiaPokecenter: 0x9A,
  FuchsiaMeetingRoom: 0x9E,
  FuchsiaGoodRodHouse: 0xA4,
  WardensHouse: 0x9B,
  // F2 checkpoint-01.
  SafariZoneGate: 0x9C,
  SafariZoneEast: 0xD9,
  SafariZoneNorth: 0xDA,
  SafariZoneWest: 0xDB,
  SafariZoneCenter: 0xDC,
  SafariZoneCenterRestHouse: 0xDD,
  SafariZoneSecretHouse: 0xDE,
  SafariZoneWestRestHouse: 0xDF,
  SafariZoneEastRestHouse: 0xE0,
  SafariZoneNorthRestHouse: 0xE1,
  // F1 checkpoint-01.
  Route11: 0x16,
  Route11Gate1F: 0x54,
  Route11Gate2F: 0x56,
  Route12: 0x17,
  Route12Gate1F: 0x57,
  Route12Gate2F: 0xC3,
  Route12SuperRodHouse: 0xBD,
  Route16Gate1F: 0xBA,
  Route16Gate2F: 0xBB,
  Route16FlyHouse: 0xBC,
  CeladonPokecenter: 0x85,
  CeladonDiner: 0x8A,
  CeladonChiefHouse: 0x8B,
  CeladonHotel: 0x8C,
  VermilionGym: 0x5C,
  // D3 checkpoint-06: Erika's Gym.
  CeladonGym: 0x86,
  VermilionDock: 0x5E,
  SSAnne1F: 0x5F,
  SSAnne2F: 0x60,
  SSAnne3F: 0x61,
  SSAnneB1F: 0x62,
  SSAnneBow: 0x63,
  SSAnneKitchen: 0x64,
  SSAnneCaptainsRoom: 0x65,
  SSAnne1FRooms: 0x66,
  SSAnne2FRooms: 0x67,
  SSAnneB1FRooms: 0x68,
  VermilionPokecenter: 0x59,
  VermilionMart: 0x5B,
  VermilionPidgeyHouse: 0x5D,
  VermilionOldRodHouse: 0xA3,
  VermilionTradeHouse: 0xC4,
  PokemonFanClub: 0x5A,
  // D2 checkpoint-01.
  LavenderPokecenter: 0x8D,
  LavenderMart: 0x96,
  MrFujisHouse: 0x95,
  LavenderCuboneHouse: 0x97,
  NameRatersHouse: 0xE5,
  // D2 checkpoint-02.
  PokemonTower1F: 0x8E,
  PokemonTower2F: 0x8F,
  // D2 checkpoint-03.
  PokemonTower3F: 0x90,
  PokemonTower4F: 0x91,
  // D2 checkpoint-04.
  PokemonTower5F: 0x92,
  PokemonTower6F: 0x93,
  // D5 checkpoint-02.
  PokemonTower7F: 0x94,
};

// ── ROM parsing ────────────────────────────────────────────────

interface RomConnection {
  direction: string;
  mapId: number;
  offset: number;
}

interface RomWarp {
  y: number;
  x: number;
  destWarpId: number;
  destMapId: number;
}

interface RomSign {
  y: number;
  x: number;
  textId: number;
}

interface RomNpc {
  sprite: number;
  x: number;
  y: number;
  movement: number;
  rangeDir: number;
  textId: number;
  isTrainer: boolean;
  isItem: boolean;
  /** Trainer objects: class byte — an OPP_* value (≥ OPP_ID_OFFSET), or a species for a static Pokémon */
  trainerClassId?: number;
  /** Trainer objects: which party of the class (1-based), or the static Pokémon's level */
  trainerSet?: number;
  /** Item-flagged objects: the item byte (an item ball only if its text is PickUpItemText) */
  itemId?: number;
}

function parseMapHeader(rom: BinaryReader, mapId: number): {
  tileset: number;
  height: number;
  width: number;
  blockPtr: number;
  connectionFlags: number;
  connections: RomConnection[];
  objectPtr: number;
  bank: number;
} {
  const bank = rom.readByte(MAP_HEADER_BANKS + mapId);
  const headerAddr = rom.readWord(MAP_HEADER_PTRS + mapId * 2);
  const headerOffset = rom.resolvePointer(bank, headerAddr);

  const tileset = rom.readByte(headerOffset);
  const height = rom.readByte(headerOffset + 1);
  const width = rom.readByte(headerOffset + 2);
  const blockPtr = rom.readWord(headerOffset + 3);
  // textPtr at +5, scriptPtr at +7 (skip)
  const connectionFlags = rom.readByte(headerOffset + 9);

  let pos = headerOffset + 10;
  const connections: RomConnection[] = [];

  for (const { bit, direction } of CONNECTION_BITS) {
    if (connectionFlags & bit) {
      const mapIdConn = rom.readByte(pos);
      // bytes 1-6: block ptr, overworldmap ptr, strip length, connected width
      // bytes 7-8: y_align, x_align (signed)
      const yAlign = rom.readSignedByte(pos + 7);
      const xAlign = rom.readSignedByte(pos + 8);

      let offset: number;
      if (direction === 'north' || direction === 'south') {
        offset = Math.floor(-xAlign / 2) || 0;  // || 0 converts -0 to 0
      } else {
        offset = Math.floor(-yAlign / 2) || 0;
      }

      connections.push({ direction, mapId: mapIdConn, offset });
      pos += CONNECTION_SIZE;
    }
  }

  const objectPtr = rom.readWord(pos);

  return { tileset, height, width, blockPtr, connectionFlags, connections, objectPtr, bank };
}

function parseMapObjects(rom: BinaryReader, objectPtr: number, bank: number): {
  borderBlock: number;
  warps: RomWarp[];
  signs: RomSign[];
  npcs: RomNpc[];
} {
  const offset = rom.resolvePointer(bank, objectPtr);
  let pos = offset;

  const borderBlock = rom.readByte(pos);
  pos++;

  // Warps
  const warpCount = rom.readByte(pos);
  pos++;
  const warps: RomWarp[] = [];
  for (let i = 0; i < warpCount; i++) {
    const y = rom.readByte(pos);
    const x = rom.readByte(pos + 1);
    const destWarpId = rom.readByte(pos + 2);
    const destMapId = rom.readByte(pos + 3);
    warps.push({ y, x, destWarpId, destMapId });
    pos += 4;
  }

  // Signs (bg events)
  const signCount = rom.readByte(pos);
  pos++;
  const signs: RomSign[] = [];
  for (let i = 0; i < signCount; i++) {
    const y = rom.readByte(pos);
    const x = rom.readByte(pos + 1);
    const textId = rom.readByte(pos + 2);
    signs.push({ y, x, textId });
    pos += 3;
  }

  // NPCs (object events)
  const npcCount = rom.readByte(pos);
  pos++;
  const npcs: RomNpc[] = [];
  for (let i = 0; i < npcCount; i++) {
    const sprite = rom.readByte(pos);
    const yPlus4 = rom.readByte(pos + 1);
    const xPlus4 = rom.readByte(pos + 2);
    const movement = rom.readByte(pos + 3);
    const rangeDir = rom.readByte(pos + 4);
    const textIdByte = rom.readByte(pos + 5);

    const isTrainer = !!(textIdByte & 0x40);
    const isItem = !!(textIdByte & 0x80);
    const textId = textIdByte & 0x3F;

    let size = 6;
    if (isTrainer) size = 8;
    else if (isItem) size = 7;

    npcs.push({
      sprite,
      x: xPlus4 - 4,
      y: yPlus4 - 4,
      movement,
      rangeDir,
      textId,
      isTrainer,
      isItem,
      ...(isTrainer ? { trainerClassId: rom.readByte(pos + 6), trainerSet: rom.readByte(pos + 7) } : {}),
      ...(isItem ? { itemId: rom.readByte(pos + 6) } : {}),
    });
    pos += size;
  }

  return { borderBlock, warps, signs, npcs };
}

// ── Trainer headers ────────────────────────────────────────────

/** constants/trainer_constants.asm: object class bytes from here up are trainer
 *  classes (OPP_* = 200 + class ID); lower values are species (static Pokémon). */
const OPP_ID_OFFSET = 200;

const TX_ASM = 0x08;   // text_asm — the TextPointers handler is Z80 code
const LD_HL_NN = 0x21; // ld hl, nn

interface TrainerHeader {
  sightRange: number;       // header byte 1 = sight << 4 (TrainerEngage's distance)
  battleText: string;       // TRAINER_BEFORE_BATTLE_TEXT
  endBattleText: string;    // TRAINER_WON_BATTLE_TEXT
  endBattleTextLabels: { win: string; lose: string };
  afterBattleText: string;  // TRAINER_AFTER_BATTLE_TEXT
}

/** The raw TextPointers entry (a CPU address) for a map text ID, or null. */
function textPointerAddr(rom: BinaryReader, mapName: string, textId: number): number | null {
  const textPtrs = MAP_TEXT_PTRS[mapName];
  if (!textPtrs || textId < 1 || textId > textPtrs.count) return null;
  return rom.readWord(textPtrs.offset + (textId - 1) * 2);
}

/** script_mart: FE, count, items, FF (macros/scripts/text.asm; note 60 §13.4).
 * Inspect both tables: Viridian's clerk becomes a shop only in TextPointers2. */
function readMartItems(rom: BinaryReader, mapName: string, textId: number,
  itemNames: Record<number, string>): string[] | undefined {
  for (const [table, bank, addr, count] of TEXT_POINTER_TABLES) {
    if (table !== `${mapName}_TextPointers` && table !== `${mapName}_TextPointers2`) continue;
    if (textId < 1 || textId > count) continue;
    const pointer = rom.readWord(symToOffset(bank, addr) + (textId - 1) * 2);
    const p = pointer < 0x4000 ? pointer : symToOffset(bank, pointer);
    if (rom.readByte(p) !== 0xfe) continue;
    const length = rom.readByte(p + 1);
    const at = `${table}:${textId} script_mart`;
    if (p + 2 + length >= rom.length || rom.readByte(p + 2 + length) !== 0xff)
      throw new Error(`${at}: count does not end at the $ff terminator`);
    return Array.from(rom.readBytes(p + 2, length), id => {
      const tmNumber = id >= 0xc9 && id <= 0xfa ? id - 0xc8 : undefined;
      if (id === 0xff || id === 0 || (!itemNames[id] && tmNumber === undefined))
        throw new Error(`${at}: invalid item $${id.toString(16)}`);
      if (id === 0x0f) return 'PARALYZE_HEAL';
      if (tmNumber !== undefined) return `TM${String(tmNumber).padStart(2, '0')}`;
      return itemNames[id]!;
    });
  }
  return undefined;
}

/** Decode the text behind a `text_far` handler, or null if it isn't one. */
function readFarText(rom: BinaryReader, handlerOffset: number): string | null {
  if (rom.readByte(handlerOffset) !== TX_FAR) return null;
  const addr = rom.readWord(handlerOffset + 1);
  const bank = rom.readByte(handlerOffset + 3);
  return decodeMapText(rom, rom.resolvePointer(bank, addr));
}

/**
 * Read a standard map trainer's header: its sight range (byte 1 >> 4) and its texts.
 *
 * Standard trainers' TextPointers handlers are `text_asm; ld hl, <Map>TrainerHeaderN`
 * followed by `TalkToTrainer` (home/trainers.asm). The header — the `trainer` macro —
 * is 12 bytes: event-flag bit, view range << 4, event-flag pointer, then pointers to
 * the before-battle, after-battle, won and lost texts, each a `text_far` handler in
 * the map script's bank. (Won and lost are the same text for map trainers.)
 *
 * Returns null for anything else — rivals and gym leaders run custom scripts — so
 * a mismatch never yields a wrong text. (The generic TextPointers fallback gives
 * every Viridian Forest trainer the first trainer's line: notes/02-v1-plan.md §2.2.)
 */
function readTrainerHeader(rom: BinaryReader, mapName: string, textId: number): TrainerHeader | null {
  const textPtrs = MAP_TEXT_PTRS[mapName];
  const handlerAddr = textPointerAddr(rom, mapName, textId);
  if (!textPtrs || handlerAddr === null) return null;

  // An address in the map script's ROM bank → file offset; null for home bank / RAM
  const inBank = (addr: number): number | null =>
    addr >= 0x4000 && addr <= 0x7FFF ? rom.resolvePointer(textPtrs.bank, addr) : null;

  const handler = inBank(handlerAddr);
  if (handler === null) return null;
  if (rom.readByte(handler) !== TX_ASM || rom.readByte(handler + 1) !== LD_HL_NN) return null;
  const header = inBank(rom.readWord(handler + 2));
  if (header === null) return null;

  const text = (field: number): string | null => {
    const h = inBank(rom.readWord(header + field));
    if (h === null) return null;
    const direct = readFarText(rom, h);
    if (direct !== null) return direct;
    // RocketHideoutB4FRocketAfterBattleText is text_asm; ld hl, .Text; call PrintText;
    // jp TextScriptEnd (scripts/RocketHideoutB4F.asm). Resolve that one-level wrapper like TX_FAR.
    if (rom.readByte(h) !== TX_ASM || rom.readByte(h + 1) !== LD_HL_NN) return null;
    const child = inBank(rom.readWord(h + 2));
    return child === null ? null : readFarText(rom, child);
  };
  const label = (field: number): string => {
    const addr = rom.readWord(header + field);
    const symbol = TEXT_PROGRAM_SYMBOLS.find(([, bank, address]) => bank === textPtrs.bank && address === addr);
    if (!symbol) throw new Error(`${mapName} trainer ${textId}: unresolved end-battle text ${textPtrs.bank.toString(16)}:${addr.toString(16)} at header +${field}`);
    return symbol[0];
  };
  const endBattleTextLabels = { win: label(8), lose: label(10) };
  const battleText = text(4);
  const afterBattleText = text(6);
  const endBattleText = text(8);
  if (battleText === null || afterBattleText === null || endBattleText === null) return null;
  return { sightRange: rom.readByte(header + 1) >> 4, battleText, endBattleText, afterBattleText,
    endBattleTextLabels };
}

// ── Public API ─────────────────────────────────────────────────

/** constants/map_object_constants.asm. WALK/STAY, then a range or a facing. */
const MOVE_WALK = 0xfe;
const MOVE_STAY = 0xff;
const RANGE_ANY_DIR = 0x00;
const RANGE_UP_DOWN = 0x01;
const RANGE_LEFT_RIGHT = 0x02;
const FACE_DOWN = 0xd0;
const FACE_UP = 0xd1;
const FACE_LEFT = 0xd2;
const FACE_RIGHT = 0xd3;
const FACE_NONE = 0xff;

/** Facing and walk range from an object's movement bytes. STAY NONE and WALK ANY_DIR omit
 *  optional movementByte2; a nonstandard STAY second byte is preserved verbatim. Invalid
 *  WALK ranges and movement bytes still fail extraction instead of receiving a default. */
export function objectFacing(
  mapName: string,
  objectNumber: number,
  movement: number,
  rangeDir: number,
): { movement: 'stay' | 'walk'; direction?: string; walkDir?: string; movementByte2?: number } {
  const at = `${mapName} object ${objectNumber}`;
  if (movement === MOVE_WALK) {
    if (rangeDir === RANGE_ANY_DIR) return { movement: 'walk' };
    if (rangeDir === RANGE_UP_DOWN) return { movement: 'walk', walkDir: 'up_down' };
    if (rangeDir === RANGE_LEFT_RIGHT) return { movement: 'walk', walkDir: 'left_right' };
    throw new Error(`${at}: WALK range $${rangeDir.toString(16)} is not ANY_DIR, UP_DOWN or LEFT_RIGHT`);
  }
  if (movement === MOVE_STAY) {
    if (rangeDir === FACE_NONE) return { movement: 'stay' };
    const direction: Record<number, string> = {
      [FACE_DOWN]: 'down', [FACE_UP]: 'up', [FACE_LEFT]: 'left', [FACE_RIGHT]: 'right',
    };
    const facing = direction[rangeDir];
    if (!facing) return { movement: 'stay', movementByte2: rangeDir };
    return { movement: 'stay', direction: facing };
  }
  throw new Error(`${at}: movement $${movement.toString(16)} is not WALK or STAY`);
}

/** Every object picture in cartridge object_event order. */
export function extractMapObjectPictures(rom: BinaryReader, mapName: string): number[] {
  const mapId = EXTRACTABLE_MAPS[mapName];
  if (mapId === undefined) throw new Error(`unknown map ${mapName}`);
  const header = parseMapHeader(rom, mapId);
  return parseMapObjects(rom, header.objectPtr, header.bank).npcs.map(npc => npc.sprite);
}

/** Extract a single map by name, producing output matching data/maps/<name>.json.
 *  itemNames / trainerClassNames: from readItemNames() / readTrainerClassNames(). */
export function extractMap(
  rom: BinaryReader,
  mapName: string,
  itemNames: Record<number, string>,
  trainerClassNames: string[],
): MapData | null {
  const mapId = EXTRACTABLE_MAPS[mapName];
  if (mapId === undefined) return null;

  const meta = MAP_METADATA[mapName];
  if (!meta) return null;

  const header = parseMapHeader(rom, mapId);
  const objects = parseMapObjects(rom, header.objectPtr, header.bank);

  // Read block data
  const blockOffset = rom.resolvePointer(header.bank, header.blockPtr);
  const blockCount = header.width * header.height;
  const blocks: number[] = [];
  for (let i = 0; i < blockCount; i++) {
    blocks.push(rom.readByte(blockOffset + i));
  }

  // Build connections
  let filteredConnections = header.connections;
  if (meta.connectionFilter) {
    filteredConnections = filteredConnections.filter(c => meta.connectionFilter!.includes(c.direction));
  }

  // Build connection objects
  const connectionMap = new Map<string, MapConnection>();
  for (const conn of filteredConnections) {
    const connMapName = MAP_ID_TO_NAME[conn.mapId];
    if (!connMapName) continue;
    connectionMap.set(conn.direction, {
      direction: conn.direction,
      mapName: connMapName,
      offset: conn.offset,
    });
  }

  // Apply explicit ordering if specified, otherwise use ROM order
  const connections: MapConnection[] = [];
  if (meta.connectionOrder) {
    for (const dir of meta.connectionOrder) {
      const conn = connectionMap.get(dir);
      if (conn) connections.push(conn);
    }
  } else {
    for (const conn of filteredConnections) {
      const mapped = connectionMap.get(conn.direction);
      if (mapped) connections.push(mapped);
    }
  }

  // Build warps
  const warps: MapWarp[] = objects.warps.map(w => {
    // Map dest map ID 0xFF (LAST_MAP) to the parent outdoor map name
    let destMap: string;
    if (w.destMapId === 0xFF) {
      // Route22Gate_Script updates wLastMap on every pass: north doors are Route23, south doors Route22.
      destMap = mapName === 'Route22Gate' && w.y === 0 ? 'Route23' : resolveLastMap(mapName);
    } else {
      // B1F's return warp names map $87; preserve CeladonCity's separate $87 door as UnknownMap_135.
      destMap = mapName === 'RocketHideoutB1F' && w.destMapId === 0x87
        ? 'GameCorner' : MAP_ID_TO_NAME[w.destMapId] || `UnknownMap_${w.destMapId}`;
    }
    return {
      x: w.x,
      y: w.y,
      destMap,
      destWarpId: w.destWarpId,
    };
  });

  // Build signs from ROM coordinates + ROM text (via pre-computed sym-file offsets)
  const signs: MapSign[] = [];
  for (let i = 0; i < objects.signs.length; i++) {
    const sign = objects.signs[i]!;
    const textOffset = meta.signTextOffsets[i];
    const scripted = meta.scriptSignTextIds?.includes(sign.textId) ?? false;
    if (textOffset === undefined && !scripted) continue;
    signs.push({
      textId: sign.textId,
      x: sign.x,
      y: sign.y,
      text: textOffset === undefined ? '' : decodeMapText(rom, textOffset),
    });
  }

  // One metadata row per ROM object, in object_event order. objectId is the 1-based place.
  if (meta.npcs.length !== objects.npcs.length) {
    throw new Error(`${mapName}: metadata lists ${meta.npcs.length} objects, ROM has ${objects.npcs.length}`);
  }

  const npcs: MapNpc[] = [];
  for (let romIdx = 0; romIdx < objects.npcs.length; romIdx++) {
    const romNpc = objects.npcs[romIdx];
    const npcMeta = meta.npcs[romIdx];
    const facing = objectFacing(mapName, romIdx + 1, romNpc.movement, romNpc.rangeDir);
    const spriteName = SPRITE_NAMES[romNpc.sprite] || `sprite_${romNpc.sprite}`;

    // Standard map trainer: class and party come from the object, texts from its header
    const trainerClassId = romNpc.trainerClassId ?? 0;
    // The S.S. Anne 2F rival stores an opponent/party tuple on the object, but runs the
    // map's custom battle script rather than a generic trainer header.
    const trainer = trainerClassId >= OPP_ID_OFFSET && !npcMeta.scripted
      ? readTrainerHeader(rom, mapName, romNpc.textId)
      : null;

    // Item ball = item-flagged object whose text is PickUpItemText
    const isItemBall = romNpc.isItem &&
      textPointerAddr(rom, mapName, romNpc.textId) === PICK_UP_ITEM_TEXT_ADDR;

    // Read dialogue: metadata override (demo-custom text) > trainer header (before-battle
    // text) > textOffset (sym-file) > TextPointers (auto). Engine-driven text — scripted
    // NPCs and item balls — gets none, so the fallback can't guess.
    const engineText = npcMeta.scripted === true || isItemBall;
    let dialogue = npcMeta.dialogue || '';
    if (!dialogue && trainer) {
      dialogue = trainer.battleText;
    }
    if (!dialogue && !engineText && npcMeta.textOffset) {
      dialogue = decodeMapText(rom, npcMeta.textOffset);
    }
    if (!dialogue && !engineText) {
      dialogue = readMapText(rom, mapName, romNpc.textId) || '';
    }

    const npc: MapNpc = {
      textId: romNpc.textId,
      objectId: romIdx + 1,
      id: npcMeta.id,
      sprite: spriteName,
      x: romNpc.x,
      y: romNpc.y,
      movement: facing.movement,
      dialogue,
    };
    if (facing.movementByte2 !== undefined) npc.movementByte2 = facing.movementByte2;
    if (facing.direction) npc.direction = facing.direction;
    if (facing.walkDir) npc.walkDir = facing.walkDir;

    // Add object flag
    if (npcMeta.object) {
      npc.object = true;
    }

    const shopItems = readMartItems(rom, mapName, romNpc.textId, itemNames);
    if (shopItems) npc.shopItems = shopItems;

    // Item ball: the item it holds
    if (isItemBall && romNpc.itemId !== undefined) {
      // constants/item_constants.asm: TM01 starts at $c9, and TMs have no ItemNames rows.
      // Their field item key is GetMachineName's TM number, not the move constant.
      npc.item = romNpc.itemId >= 0xc9 && romNpc.itemId <= 0xfa
        ? `TM${String(romNpc.itemId - 0xc9 + 1).padStart(2, '0')}`
        : itemNames[romNpc.itemId] ?? `ITEM_${romNpc.itemId}`;
    }

    // Standard trainer: class, 0-based party, and the texts after the battle
    if (trainer) {
      npc.trainerClass = trainerClassNames[trainerClassId - OPP_ID_OFFSET] ?? `TRAINER_${trainerClassId}`;
      npc.trainerParty = (romNpc.trainerSet ?? 1) - 1;
      npc.sightRange = trainer.sightRange;
      npc.endBattleText = trainer.endBattleText;
      npc.endBattleTextLabels = trainer.endBattleTextLabels;
      npc.afterBattleText = trainer.afterBattleText;
    }

    npcs.push(npc);
  }

  // Build result
  const result: MapData = {
    name: mapName,
    width: header.width,
    height: header.height,
    tileset: TILESET_NAMES[header.tileset] || `TILESET_${header.tileset}`,
    connections,
    blocks,
    borderBlock: objects.borderBlock,
    warps,
    signs,
    npcs,
  };

  // Add hidden events if present
  // Hidden events read text from ROM via textOffset (pre-computed sym-file offset).
  if (meta.hiddenEvents && meta.hiddenEvents.length > 0) {
    const resolvedHiddenEvents: MapHiddenEvent[] = [];
    for (const he of meta.hiddenEvents) {
      if (he.scriptId || he.item) {
        // Script/item-based hidden event — no text to read
        const { textOffset: _unused, ...rest } = he;
        void _unused;
        resolvedHiddenEvents.push(rest);
      } else if (he.textOffset) {
        // Read text from ROM at the pre-computed offset
        const text = decodeMapText(rom, he.textOffset);
        const { textOffset: _unused, ...rest } = he;
        void _unused;
        resolvedHiddenEvents.push({ ...rest, text: text || '' });
      } else {
        resolvedHiddenEvents.push(he);
      }
    }
    result.hiddenEvents = resolvedHiddenEvents;
  }

  return result;
}

/** Resolve LAST_MAP (0xFF) destination to the parent outdoor map name */
export function resolveLastMap(mapName: string): string {
  const parentMap: Record<string, string> = {
    Route22Gate: 'Route22',
    IndigoPlateauLobby: 'IndigoPlateau',
    VictoryRoad1F: 'Route23', // scripts/VictoryRoad1F.asm: LAST_MAP is Route 23
    VictoryRoad2F: 'Route23', // scripts/VictoryRoad2F.asm: LAST_MAP is Route 23
    RedsHouse1F: 'PalletTown',
    RedsHouse2F: 'RedsHouse1F',
    BluesHouse: 'PalletTown',
    OaksLab: 'PalletTown',
    ViridianPokecenter: 'ViridianCity',
    ViridianMart: 'ViridianCity',
    ViridianSchoolHouse: 'ViridianCity',
    ViridianNicknameHouse: 'ViridianCity',
    ViridianGym: 'ViridianCity',
    PewterNidoranHouse: 'PewterCity',
    PewterMart: 'PewterCity',
    PewterSpeechHouse: 'PewterCity',
    PewterPokecenter: 'PewterCity',
    MtMoonPokecenter: 'Route4',
    RockTunnelPokecenter: 'Route10',
    RockTunnel1F: 'Route10',
    RockTunnelB1F: 'Route10',
    LavenderPokecenter: 'LavenderTown',
    LavenderMart: 'LavenderTown',
    MrFujisHouse: 'LavenderTown',
    LavenderCuboneHouse: 'LavenderTown',
    NameRatersHouse: 'LavenderTown',
    PokemonTower1F: 'LavenderTown',
    PokemonTower2F: 'LavenderTown',
    PokemonTower3F: 'LavenderTown',
    PokemonTower4F: 'LavenderTown',
    PokemonTower5F: 'LavenderTown',
    PokemonTower6F: 'LavenderTown',
    PokemonTower7F: 'LavenderTown',
    CeruleanPokecenter: 'CeruleanCity',
    CeruleanMart: 'CeruleanCity',
    CeruleanTrashedHouse: 'CeruleanCity',
    CeruleanBadgeHouse: 'CeruleanCity',
    CeruleanMelaniesHouse: 'CeruleanCity',
    SummerBeachHouse: 'Route19',
    // H1 checkpoint-02a: the four bottom-row warps of data/maps/objects/SeafoamIslands1F.asm are LAST_MAP 1 and 2.
    SeafoamIslands1F: 'Route20',
    BikeShop: 'CeruleanCity',
    BillsHouse: 'Route25',
    // home/overworld.asm updates wLastMap only when leaving an outside map;
    // Route 4 is Mt. Moon's sole entrance, so indoor ladders retain Route 4.
    MtMoon1F: 'Route4',
    MtMoonB1F: 'Route4',
    Museum1F: 'PewterCity',
    PewterGym: 'PewterCity',
    CeruleanGym: 'CeruleanCity',
    VermilionGym: 'VermilionCity',
    CeladonGym: 'CeladonCity',
    FuchsiaGym: 'FuchsiaCity',
    // Route16Gate1F's eight LAST_MAP doors return to Route 16's matching warps.
    Route16Gate1F: 'Route16',
    Route16Gate2F: 'Route16',
    Route16FlyHouse: 'Route16',
    Route18Gate1F: 'Route18',
    Route18Gate2F: 'Route18',
    Route15Gate1F: 'Route15',
    FuchsiaMart: 'FuchsiaCity',
    FuchsiaBillsGrandpasHouse: 'FuchsiaCity',
    FuchsiaPokecenter: 'FuchsiaCity',
    FuchsiaMeetingRoom: 'FuchsiaCity',
    FuchsiaGoodRodHouse: 'FuchsiaCity',
    CinnabarPokecenter: 'CinnabarIsland',
    CinnabarMart: 'CinnabarIsland',
    CinnabarLab: 'CinnabarIsland',
    // H2 checkpoint-03a: the Mansion's LAST_MAP doors return to the island's warp 0.
    PokemonMansion1F: 'CinnabarIsland',
    CinnabarGym: 'CinnabarIsland',
    WardensHouse: 'FuchsiaCity',
    SaffronPidgeyHouse: 'SaffronCity',
    SaffronMart: 'SaffronCity',
    SaffronPokecenter: 'SaffronCity',
    MrPsychicsHouse: 'SaffronCity',
    CopycatsHouse1F: 'SaffronCity',
    FightingDojo: 'SaffronCity',
    SaffronGym: 'SaffronCity',
    SilphCo1F: 'SaffronCity',
    SilphCo11F: 'SaffronCity',
    SafariZoneGate: 'FuchsiaCity',
    SafariZoneEast: 'FuchsiaCity',
    SafariZoneNorth: 'FuchsiaCity',
    SafariZoneWest: 'FuchsiaCity',
    SafariZoneCenter: 'FuchsiaCity',
    SafariZoneCenterRestHouse: 'SafariZoneCenter',
    SafariZoneSecretHouse: 'SafariZoneWest',
    SafariZoneWestRestHouse: 'SafariZoneWest',
    SafariZoneEastRestHouse: 'SafariZoneEast',
    SafariZoneNorthRestHouse: 'SafariZoneNorth',
    Route11Gate1F: 'Route11',
    Route12Gate1F: 'Route12',
    Route12SuperRodHouse: 'Route12',
    GameCorner: 'CeladonCity',
    RocketHideoutB1F: 'CeladonCity',
    RocketHideoutB4F: 'CeladonCity',
    RocketHideoutElevator: 'CeladonCity',
    GameCornerPrizeRoom: 'CeladonCity',
    // scripts/Route5Gate.asm has no wLastMap write, but its only doors lead to Route 5 (LAST_MAP warps)
    Daycare: 'Route5',
    Route5Gate: 'Route5',
    UndergroundPathRoute5: 'Route5', // scripts/UndergroundPathRoute5.asm sets wLastMap = ROUTE_5 on every pass
    // scripts/Route6Gate.asm has no wLastMap write; the player came from Route 6 (its LAST_MAP warps). The Route 6
    // Underground Path's script sets wLastMap = ROUTE_6 on every pass (scripts/UndergroundPathRoute6.asm).
    Route6Gate: 'Route6',
    UndergroundPathRoute6: 'Route6',
    // The gate exits rely on LAST_MAP; each path entrance writes its own route to wLastMap on every script pass.
    Route7Gate: 'Route7',
    Route8Gate: 'Route8',
    UndergroundPathRoute7: 'Route7',
    UndergroundPathRoute8: 'Route8',
    CeladonPokecenter: 'CeladonCity',
    CeladonDiner: 'CeladonCity',
    CeladonChiefHouse: 'CeladonCity',
    CeladonHotel: 'CeladonCity',
    CeladonMansion1F: 'CeladonCity',
    CeladonMansion2F: 'CeladonCity',
    CeladonMansion3F: 'CeladonCity',
    CeladonMansionRoof: 'CeladonCity',
    CeladonMansionRoofHouse: 'CeladonCity',
    CeladonMart1F: 'CeladonCity',
    CeladonMart2F: 'CeladonCity',
    CeladonMart3F: 'CeladonCity',
    CeladonMart4F: 'CeladonCity',
    CeladonMart5F: 'CeladonCity',
    CeladonMartRoof: 'CeladonCity',
    CeladonMartElevator: 'CeladonCity',
    Route2Gate: 'Route2',
    Route2TradeHouse: 'Route2',
    DiglettsCaveRoute11: 'Route11', // scripts/DiglettsCaveRoute11.asm forces wLastMap = ROUTE_11
    DiglettsCaveRoute2: 'Route2',  // its map script also forces wLastMap = ROUTE_2
    ViridianForestSouthGate: 'Route2',
    ViridianForestNorthGate: 'Route2',
    VermilionPokecenter: 'VermilionCity',
    VermilionMart: 'VermilionCity',
    VermilionPidgeyHouse: 'VermilionCity',
    VermilionOldRodHouse: 'VermilionCity',
    VermilionTradeHouse: 'VermilionCity',
    VermilionDock: 'VermilionCity',
    SSAnne1F: 'VermilionDock',
    SSAnne2F: 'SSAnne1F',
    SSAnne2FRooms: 'SSAnne1F',
    SSAnne3F: 'SSAnne1F',
    SSAnneBow: 'SSAnne1F',
    SSAnneKitchen: 'SSAnne1F',
    SSAnne1FRooms: 'SSAnne1F',
    SSAnneB1F: 'SSAnne1F',
    SSAnneB1FRooms: 'SSAnneB1F',
    PokemonFanClub: 'VermilionCity',
  };
  return parentMap[mapName] || 'PalletTown';
}

/** Extract every map in EXTRACTABLE_MAPS, keyed by map name */
export function extractAllMaps(
  rom: BinaryReader,
  itemNames: Record<number, string>,
  trainerClassNames: string[],
): Record<string, MapData> {
  const result: Record<string, MapData> = {};
  for (const mapName of Object.keys(EXTRACTABLE_MAPS)) {
    const data = extractMap(rom, mapName, itemNames, trainerClassNames);
    if (data) {
      result[mapName] = data;
    }
  }
  return result;
}
