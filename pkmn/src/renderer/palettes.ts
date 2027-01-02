// CGB (Game Boy Color) palette data
// Extracted from data/sgb/sgb_palettes.asm — CGBBasePalettes section
// Each palette has 4 colors: [lightest, light, dark, darkest]

type Rgb = [number, number, number];
type Palette = [Rgb, Rgb, Rgb, Rgb];

/** Apply GBC LCD color correction to RGB555 triplet.
 *  Real GBC hardware shifts colors due to LCD response characteristics.
 *  This approximates the color output of actual hardware. */
export function gbcCorrect(r5: number, g5: number, b5: number): Rgb {
  // Cross-channel blending (GBC LCD mixes color channels)
  const r = r5 * 26 + g5 * 4 + b5 * 2;
  const g = g5 * 24 + b5 * 8;
  const b = r5 * 6 + g5 * 4 + b5 * 22;
  // Max value = 31*32 = 992; scale to 0-255
  return [
    Math.min(255, Math.round(r * 255 / 992)),
    Math.min(255, Math.round(g * 255 / 992)),
    Math.min(255, Math.round(b * 255 / 992)),
  ];
}

/** Decode one CGB base-palette row from four little-endian RGB555 words. */
export function gbcPaletteFromBytes(bytes: readonly number[]): Palette {
  if (bytes.length !== 8) throw new Error(`CGB palette needs 8 bytes, got ${bytes.length}`);
  const colors: Rgb[] = [];
  for (let i = 0; i < 8; i += 2) {
    const value = (bytes[i] ?? 0) | ((bytes[i + 1] ?? 0) << 8);
    colors.push(gbcCorrect(value & 31, (value >>> 5) & 31, (value >>> 10) & 31));
  }
  return colors as Palette;
}

/** Build a palette from four RGB555 triplets with GBC LCD correction. */
function pal(
  r0: number, g0: number, b0: number,
  r1: number, g1: number, b1: number,
  r2: number, g2: number, b2: number,
  r3: number, g3: number, b3: number,
): Palette {
  return [
    gbcCorrect(r0, g0, b0),
    gbcCorrect(r1, g1, b1),
    gbcCorrect(r2, g2, b2),
    gbcCorrect(r3, g3, b3),
  ];
}

// CGB base palettes (from CGBBasePalettes in sgb_palettes.asm)
export const CGB_PALETTES: Record<string, Palette> = {
  ROUTE:     pal(31,31,31, 16,31, 4, 11,23,31,  3, 3, 3),
  PALLET:    pal(31,31,31, 23,17,31, 11,23,31,  3, 3, 3),
  VIRIDIAN:  pal(31,31,31, 19,31, 0, 11,23,31,  3, 3, 3),
  PEWTER:    pal(31,31,31, 18,18,15, 11,23,31,  3, 3, 3),
  CERULEAN:  pal(31,31,31,  5, 8,31, 11,23,31,  3, 3, 3),
  LAVENDER:  pal(31,31,31, 25, 4,31, 11,23,31,  3, 3, 3),
  VERMILION: pal(31,31,31, 31,19, 0, 11,23,31,  3, 3, 3),
  CELADON:   pal(31,31,31,  5,31, 5, 11,23,31,  3, 3, 3),
  FUCHSIA:   pal(31,31,31, 31,15,15, 11,23,31,  3, 3, 3),
  CINNABAR:  pal(31,31,31, 31, 8, 8, 11,23,31,  3, 3, 3),
  INDIGO:    pal(31,31,31, 11, 8,31, 11,23,31,  3, 3, 3),
  SAFFRON:   pal(31,31,31, 31,31, 0, 11,23,31,  3, 3, 3),
  CAVE:      pal(31,31,31, 23, 8, 0, 17,14,11,  3, 3, 3),
  TOWNMAP:   pal(31,31,31,  0,21,31, 10,28, 0,  1, 1, 1),

  // Monster battle palettes (from CGBBasePalettes in sgb_palettes.asm)
  MEWMON:    pal(31,31,31, 31,31, 0, 31, 1, 1,  3, 3, 3),
  BLUEMON:   pal(31,31,31, 16,18,31,  0, 1,25,  3, 3, 3),
  REDMON:    pal(31,31,31, 31,17, 0, 31, 0, 0,  3, 3, 3),
  CYANMON:   pal(31,31,31, 16,26,31,  0,17,31,  3, 3, 3),
  PURPLEMON: pal(31,31,31, 25,15,31, 19, 0,22,  3, 3, 3),
  BROWNMON:  pal(31,31,31, 29,18,10, 17, 9, 5,  3, 3, 3),
  GREENMON:  pal(31,31,31, 17,31,11,  1,22, 6,  3, 3, 3),
  PINKMON:   pal(31,31,31, 31,15,18, 31, 0, 6,  3, 3, 3),
  YELLOWMON: pal(31,31,31, 31,31, 0, 28,14, 0,  3, 3, 3),
  GRAYMON:   pal(31,31,31, 20,23,10, 11,11, 5,  3, 3, 3),
  // PAL_PIKACHU_PORTRAIT, home/palettes.asm LoadOverworldPikachuFrontpicPalettes.
  PIKACHU_PORTRAIT: pal(31,31,31, 31,18,0, 19,7,1, 3,3,3),
  // D4 checkpoint-03a: SetPal_Slots' slot text uses palette 0.
  SLOTS1: pal(31,31,31, 25,1,31, 31,0,0, 3,3,3),
  SLOTS2: pal(31,31,31, 31,4,19, 31,31,0, 3,3,3),
  SLOTS3: pal(31,31,31, 8,31,0, 31,31,0, 3,3,3),
  SLOTS4: pal(31,31,31, 0,31,31, 31,31,0, 3,3,3),

  // SetPal_BattleBlack (sgb_palettes.asm PAL_BLACK). Not one of the overworld names.
  PAL_BLACK: pal(31,31,31,  3, 3, 3,  3, 3, 3,  3, 3, 3),

  // HP bar palettes (from CGBBasePalettes)
  GREENBAR:  pal(31,31,31, 31,31, 0,  0,31, 0,  3, 3, 3),
  YELLOWBAR: pal(31,31,31, 31,31, 0, 31,18, 0,  3, 3, 3),
  REDBAR:    pal(31,31,31, 31,31, 0, 31, 0, 0,  3, 3, 3),

  // Title screen palettes (from CGBBasePalettes — PAL_LOGO2)
  // Used for Pokemon logo: yellow letters, deep blue shadows
  LOGO2:     pal(31,31,31, 31,31, 0,  7, 7,25,  0, 0,17),
  // PAL_LOGO1: PalPacket_Titlescreen's second slot (opening checkpoint-05, note 114)
  LOGO1:     pal(31,31,31, 31,31, 0, 31, 0, 0, 31, 0, 0),
  // PAL_GAMEFREAK: PalPacket_GameFreakIntro's first slot, the copyright screen (opening checkpoint-08b, note 119)
  GAMEFREAK: pal(31,31,31, 31,19, 0, 19,19, 0,  3, 3, 3),
};

// Map name → palette name
// Outdoor maps use their town/route palette directly.
// Indoor maps use the palette of the parent town (mimicking wLastMap behavior).
const MAP_PALETTE: Record<string, string> = {
  // Pallet Town area
  PalletTown: 'PALLET',
  RedsHouse1F: 'PALLET',
  RedsHouse2F: 'PALLET',
  BluesHouse: 'PALLET',
  OaksLab: 'PALLET',

  // Routes
  Route1: 'ROUTE',
  // H1 checkpoint-01: routes and BEACH_HOUSE all use PAL_ROUTE.
  Route19: 'ROUTE',
  Route20: 'ROUTE',
  SummerBeachHouse: 'ROUTE',

  // Viridian City area
  ViridianCity: 'VIRIDIAN',
  ViridianPokecenter: 'VIRIDIAN',
  ViridianMart: 'VIRIDIAN',
  ViridianSchoolHouse: 'VIRIDIAN',
  ViridianNicknameHouse: 'VIRIDIAN',
  ViridianGym: 'VIRIDIAN',

  // Pewter City area
  PewterCity: 'PEWTER',
  PewterNidoranHouse: 'PEWTER',
  PewterMart: 'PEWTER',
  PewterSpeechHouse: 'PEWTER',
  PewterPokecenter: 'PEWTER',
  Museum1F: 'PEWTER',  // indoor maps take wLastMap's palette (SetPal_Overworld)
  Museum2F: 'PEWTER',
  PewterGym: 'PEWTER',
  CeruleanGym: 'CERULEAN',
  VermilionGym: 'VERMILION',
  CeruleanCity: 'CERULEAN',
  CeladonCity: 'CELADON',
  GameCorner: 'CELADON',
  // Rocket Hideout B1F–B3F retain Celadon as wLastMap (WarpFound2 between indoor maps).
  RocketHideoutB1F: 'CELADON',
  RocketHideoutB4F: 'CELADON',
  RocketHideoutElevator: 'CELADON',
  RocketHideoutB2F: 'CELADON',
  RocketHideoutB3F: 'CELADON',
  GameCornerPrizeRoom: 'CELADON',
  CeladonGym: 'CELADON',
  CeladonPokecenter: 'CELADON',
  CeladonDiner: 'CELADON',
  CeladonChiefHouse: 'CELADON',
  CeladonHotel: 'CELADON',
  CeladonMartElevator: 'CELADON',
  CeladonMansion1F: 'CELADON',
  CeladonMansion2F: 'CELADON',
  CeladonMansion3F: 'CELADON',
  CeladonMansionRoof: 'CELADON',
  CeladonMansionRoofHouse: 'CELADON',
  CeladonMart1F: 'CELADON',
  CeladonMart2F: 'CELADON',
  CeladonMart3F: 'CELADON',
  CeladonMart4F: 'CELADON',
  CeladonMart5F: 'CELADON',
  CeladonMartRoof: 'CELADON',
  // F1 checkpoint-03: indoor Fuchsia maps inherit Fuchsia City's palette.
  FuchsiaCity: 'FUCHSIA',
  FuchsiaGym: 'FUCHSIA',
  FuchsiaMart: 'FUCHSIA',
  FuchsiaBillsGrandpasHouse: 'FUCHSIA',
  FuchsiaPokecenter: 'FUCHSIA',
  FuchsiaMeetingRoom: 'FUCHSIA',
  FuchsiaGoodRodHouse: 'FUCHSIA',
  WardensHouse: 'FUCHSIA',
  // H2 checkpoint-01: the island and both buildings inherit Cinnabar's palette.
  CinnabarIsland: 'CINNABAR',
  CinnabarGym: 'CINNABAR',
  CinnabarPokecenter: 'CINNABAR',
  CinnabarMart: 'CINNABAR',
  CinnabarLab: 'CINNABAR',
  CinnabarLabTradeRoom: 'CINNABAR',
  CinnabarLabMetronomeRoom: 'CINNABAR',
  CinnabarLabFossilRoom: 'CINNABAR',
  // H2 checkpoint-03a: the indoor palette is wLastMap's, the island's (engine/gfx/palettes.asm SetPal_Overworld).
  PokemonMansion1F: 'CINNABAR',
  PokemonMansion2F: 'CINNABAR',
  PokemonMansion3F: 'CINNABAR',
  PokemonMansionB1F: 'CINNABAR',
  // G1 checkpoint-01: the four buildings inherit Saffron City's palette.
  SaffronCity: 'SAFFRON',
  SaffronPokecenter: 'SAFFRON',
  SaffronMart: 'SAFFRON',
  SaffronPidgeyHouse: 'SAFFRON',
  MrPsychicsHouse: 'SAFFRON',
  CopycatsHouse1F: 'SAFFRON',
  CopycatsHouse2F: 'SAFFRON',
  FightingDojo: 'SAFFRON',
  SaffronGym: 'SAFFRON',
  SilphCo1F: 'SAFFRON',
  SilphCo2F: 'SAFFRON',
  SilphCo3F: 'SAFFRON',
  SilphCo4F: 'SAFFRON',
  SilphCo5F: 'SAFFRON',
  SilphCo6F: 'SAFFRON',
  SilphCo7F: 'SAFFRON',
  SilphCo8F: 'SAFFRON',
  SilphCo9F: 'SAFFRON',
  SilphCo10F: 'SAFFRON',
  SilphCo11F: 'SAFFRON',
  SilphCoElevator: 'SAFFRON',
  // F2: all Safari maps inherit the Fuchsia overworld palette via wLastMap.
  SafariZoneGate: 'FUCHSIA',
  SafariZoneCenter: 'FUCHSIA',
  SafariZoneEast: 'FUCHSIA',
  SafariZoneNorth: 'FUCHSIA',
  SafariZoneWest: 'FUCHSIA',
  SafariZoneCenterRestHouse: 'FUCHSIA',
  SafariZoneSecretHouse: 'FUCHSIA',
  SafariZoneWestRestHouse: 'FUCHSIA',
  SafariZoneEastRestHouse: 'FUCHSIA',
  SafariZoneNorthRestHouse: 'FUCHSIA',
  CeruleanPokecenter: 'CERULEAN',
  CeruleanMart: 'CERULEAN',
  VermilionCity: 'VERMILION',
  VermilionDock: 'VERMILION',
  SSAnne1F: 'VERMILION',
  SSAnne1FRooms: 'VERMILION',
  SSAnne2F: 'VERMILION',
  SSAnne2FRooms: 'VERMILION',
  SSAnneCaptainsRoom: 'VERMILION',
  SSAnne3F: 'VERMILION',
  SSAnneBow: 'VERMILION',
  SSAnneB1F: 'VERMILION',
  SSAnneB1FRooms: 'VERMILION',
  SSAnneKitchen: 'VERMILION',
  VermilionPokecenter: 'VERMILION',
  VermilionMart: 'VERMILION',
  VermilionPidgeyHouse: 'VERMILION',
  VermilionOldRodHouse: 'VERMILION',
  VermilionTradeHouse: 'VERMILION',
  PokemonFanClub: 'VERMILION',
  CeruleanTrashedHouse: 'CERULEAN',
  CeruleanBadgeHouse: 'CERULEAN',
  CeruleanMelaniesHouse: 'CERULEAN',
  BikeShop: 'CERULEAN',

  // C1 checkpoint-01: Route 5 is a route (PAL_ROUTE). Its gate and the Underground Path are indoor maps, so they take
  // wLastMap's palette, which is ROUTE_5's (engine/gfx/palettes.asm SetPal_Overworld).
  Route5: 'ROUTE',
  Daycare: 'ROUTE',
  Route5Gate: 'ROUTE',
  UndergroundPathRoute5: 'ROUTE',

  // C1 checkpoint-02: Route 6 is a route (PAL_ROUTE). Its gate and the Underground Path entrance are indoor and take
  // wLastMap's palette (ROUTE_6 here). The tunnel is indoor too, and wLastMap is ROUTE_5 or ROUTE_6 when it is entered,
  // so both give PAL_ROUTE (engine/gfx/palettes.asm SetPal_Overworld, normalDungeonOrBuilding).
  Route6: 'ROUTE',
  Route6Gate: 'ROUTE',
  UndergroundPathRoute6: 'ROUTE',
  UndergroundPathNorthSouth: 'ROUTE',

  // D3 checkpoint-01: Routes 7–8, their gates, and both tunnel entrances and its west–east path use ROUTE.
  Route7: 'ROUTE',
  Route8: 'ROUTE',
  Route7Gate: 'ROUTE',
  Route8Gate: 'ROUTE',
  UndergroundPathRoute7: 'ROUTE',
  UndergroundPathRoute8: 'ROUTE',
  UndergroundPathWestEast: 'ROUTE',

  // Route 2 + Viridian Forest. Gates, houses and the Forest take wLastMap's palette
  // (Route 2 → ROUTE); the CAVERN tileset forces PAL_CAVE
  // (engine/gfx/palettes.asm SetPal_Overworld)
  Route2: 'ROUTE',
  Route3: 'ROUTE',
  Route4: 'ROUTE',
  Route9: 'ROUTE',
  Route10: 'ROUTE',
  Route17: 'ROUTE',
  Route18: 'ROUTE',
  Route18Gate1F: 'ROUTE',
  Route18Gate2F: 'ROUTE',
  RockTunnelPokecenter: 'ROUTE',
  LavenderTown: 'LAVENDER',
  LavenderPokecenter: 'LAVENDER',
  LavenderMart: 'LAVENDER',
  MrFujisHouse: 'LAVENDER',
  LavenderCuboneHouse: 'LAVENDER',
  NameRatersHouse: 'LAVENDER',
  // SetPal_Overworld's CEMETERY branch selects PAL_GRAYMON, independent of wLastMap.
  PokemonTower1F: 'GRAYMON',
  PokemonTower2F: 'GRAYMON',
  PokemonTower3F: 'GRAYMON',
  PokemonTower4F: 'GRAYMON',
  PokemonTower5F: 'GRAYMON',
  PokemonTower6F: 'GRAYMON',
  PokemonTower7F: 'GRAYMON',
  RockTunnel1F: 'CAVE',
  RockTunnelB1F: 'CAVE',
  // H1 checkpoint-02a: CAVERN tileset, so SetPal_Overworld takes PAL_CAVE (engine/gfx/palettes.asm:29-33).
  SeafoamIslands1F: 'CAVE',
  SeafoamIslandsB1F: 'CAVE',
  SeafoamIslandsB2F: 'CAVE',
  SeafoamIslandsB3F: 'CAVE',
  SeafoamIslandsB4F: 'CAVE',
  Route24: 'ROUTE',
  Route22Gate: 'ROUTE',
  Route23: 'ROUTE',
  IndigoPlateau: 'INDIGO',
  // I2 checkpoint-01 (data/maps/headers/*.asm).
  IndigoPlateauLobby: 'INDIGO',
  LoreleisRoom: 'PALLET',
  BrunosRoom: 'CAVE',
  AgathasRoom: 'GRAYMON',
  // I2 checkpoint-02 (data/maps/headers/LancesRoom.asm, ChampionsRoom.asm): both indoor rooms use INDIGO via Indigo Plateau.
  LancesRoom: 'INDIGO',
  ChampionsRoom: 'INDIGO',
  // I1 checkpoint-04a: the three Victory Road floors (CAVERN, data/maps/headers/VictoryRoad*.asm).
  VictoryRoad1F: 'CAVE',
  VictoryRoad2F: 'CAVE',
  VictoryRoad3F: 'CAVE',
  Route25: 'ROUTE',
  BillsHouse: 'ROUTE',
  MtMoon1F: 'CAVE',
  MtMoonB1F: 'CAVE',
  MtMoonB2F: 'CAVE',
  MtMoonPokecenter: 'ROUTE',
  Route2Gate: 'ROUTE',
  Route2TradeHouse: 'ROUTE',
  ViridianForest: 'ROUTE',
  ViridianForestSouthGate: 'ROUTE',
  ViridianForestNorthGate: 'ROUTE',
  DiglettsCaveRoute2: 'CAVE',
  DiglettsCave: 'CAVE',
  DiglettsCaveRoute11: 'CAVE',
};

/** Get the palette name for a map. Falls back to 'ROUTE' for unknown maps. */
export function getMapPalette(mapName: string): string {
  return MAP_PALETTE[mapName] ?? 'ROUTE';
}

/** Get the RGBA palette array for a given palette name. */
export function getPaletteColors(paletteName: string): Palette {
  return CGB_PALETTES[paletteName] ?? CGB_PALETTES['ROUTE'];
}

/** Get the hex color string for a palette color index. */
export function paletteToHex(paletteName: string): [string, string, string, string] {
  const p = getPaletteColors(paletteName);
  return p.map(([r, g, b]) =>
    '#' + r.toString(16).padStart(2, '0') +
          g.toString(16).padStart(2, '0') +
          b.toString(16).padStart(2, '0')
  ) as [string, string, string, string];
}

// Pokemon dex number → battle palette (from data/pokemon/palettes.asm MonsterPalettes)
// Palette indices: 0=MEWMON 1=BLUEMON 2=REDMON 3=CYANMON 4=PURPLEMON 5=BROWNMON 6=GREENMON 7=PINKMON 8=YELLOWMON 9=GRAYMON
const PAL_NAMES = ['MEWMON','BLUEMON','REDMON','CYANMON','PURPLEMON','BROWNMON','GREENMON','PINKMON','YELLOWMON','GRAYMON'];
// Index 0 = no-pokemon fallback (MEWMON), indices 1-151 = dex number → palette index
const MONSTER_PAL_IDS: number[] = [0,6,6,6,2,2,2,3,3,3,6,6,3,8,8,8,5,5,5,9,9,5,5,4,4,8,8,5,5,1,1,1,4,4,4,7,7,2,8,7,7,1,1,6,2,2,2,2,4,4,5,5,8,8,8,3,5,5,5,2,1,1,1,8,8,8,9,9,9,6,6,6,3,3,9,9,9,2,2,7,7,9,9,5,5,5,1,1,4,4,9,9,4,4,4,9,8,8,2,2,8,8,7,6,9,9,5,5,7,4,4,9,9,7,1,5,3,3,2,2,2,9,7,6,0,8,2,5,9,2,1,3,9,9,3,8,2,9,1,1,5,5,9,7,1,8,2,9,1,5,0,0];

/** Get the battle palette name for a Pokemon by dex number (0 = no-pokemon fallback). */
export function getMonsterPalette(dexNumber: number): string {
  return PAL_NAMES[MONSTER_PAL_IDS[dexNumber] ?? 9] ?? 'GRAYMON';
}
