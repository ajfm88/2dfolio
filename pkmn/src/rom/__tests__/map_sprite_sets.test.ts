// A5b2: map sprite sets (rom/extractors/map_sprite_sets.ts) against pret's source.
// Expected tables are parsed from the ASM; selection/allocation now use the A5b4 runtime.
import { describe as _describe, it, expect, beforeAll } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { resolve } from 'path';
import { BinaryReader } from '../binary_reader';
import { extractMapSpriteSets, invertSpriteNames } from '../extractors/map_sprite_sets';
import type { LinearSpriteSplit, MapSpriteSetsFile } from '../extractors/map_sprite_sets';
import { copyFrames, closeFrames, walkingCopies, allocateSlots, selectOutdoor, mapCloseFrames } from '../../overworld/sprite_sets';

const ROM_PATH = process.env.ROM_PATH;
const REFS = resolve(__dirname, '../../../../refs/pokeyellow');
const DATA_PATH = resolve(__dirname, '../../../data/map_sprite_sets.json');
const STATIC_PATH = resolve(__dirname, '../../../static/map_sprite_sets.json');
const MAPS_DIR = resolve(__dirname, '../../../data/maps');
const STORY_DIR = resolve(__dirname, '../../story');

const describeRom = _describe.skipIf(!ROM_PATH);

const CURRENT_MAPS = [
  'PalletTown', 'ViridianCity', 'Route1', 'Route22', 'Route22Gate', 'Route23', 'IndigoPlateau', 'VictoryRoad1F', 'VictoryRoad2F', 'VictoryRoad3F', 'IndigoPlateauLobby', 'LoreleisRoom', 'BrunosRoom', 'LancesRoom', 'ChampionsRoom', 'AgathasRoom', 'RedsHouse1F', 'RedsHouse2F',
  'BluesHouse', 'OaksLab', 'ViridianPokecenter', 'ViridianMart', 'ViridianSchoolHouse',
  'ViridianNicknameHouse', 'ViridianGym', 'Route2', 'DiglettsCaveRoute2', 'ViridianForestNorthGate',
  'Route2TradeHouse', 'Route2Gate', 'ViridianForestSouthGate', 'ViridianForest',
  'PewterCity', 'CeruleanCity', 'CeruleanPokecenter', 'CeruleanMart', 'CeruleanTrashedHouse', 'CeruleanBadgeHouse', 'CeruleanMelaniesHouse', 'BikeShop', 'BillsHouse',
  'PewterNidoranHouse', 'PewterMart', 'PewterSpeechHouse', 'PewterPokecenter',
  'Museum1F', 'Museum2F', 'PewterGym', 'CeruleanGym', 'Route3', 'Route4', 'Route9', 'Route10', 'LavenderTown', 'RockTunnel1F', 'RockTunnelB1F', 'Route21', 'Route19', 'Route20', 'SummerBeachHouse', 'CinnabarIsland', 'CinnabarPokecenter', 'CinnabarMart', 'CinnabarLab', 'CinnabarLabTradeRoom', 'CinnabarLabMetronomeRoom', 'CinnabarLabFossilRoom', 'PokemonMansion1F', 'PokemonMansion2F', 'PokemonMansion3F', 'PokemonMansionB1F', 'CinnabarGym', 'SeafoamIslands1F', 'SeafoamIslandsB1F', 'SeafoamIslandsB2F', 'SeafoamIslandsB3F', 'SeafoamIslandsB4F','Route5', 'Daycare', 'Route5Gate', 'UndergroundPathRoute5', 'Route6', 'Route6Gate', 'UndergroundPathRoute6', 'UndergroundPathNorthSouth', 'Route7', 'Route8', 'Route7Gate', 'UndergroundPathRoute7', 'Route8Gate', 'UndergroundPathRoute8', 'UndergroundPathWestEast', 'Route24', 'Route25', 'MtMoon1F', 'MtMoonB1F', 'MtMoonB2F', 'MtMoonPokecenter', 'RockTunnelPokecenter', 'DiglettsCave', 'DiglettsCaveRoute11',
  'VermilionCity', 'CeladonCity', 'GameCorner', 'RocketHideoutB1F', 'RocketHideoutB2F', 'RocketHideoutB3F', 'RocketHideoutB4F', 'RocketHideoutElevator', 'GameCornerPrizeRoom', 'CeladonMansion1F', 'CeladonMansion2F', 'CeladonMansion3F', 'CeladonMansionRoof', 'CeladonMansionRoofHouse',
  'CeladonMart1F', 'CeladonMart2F', 'CeladonMart3F', 'CeladonMart4F', 'CeladonMartRoof', 'CeladonMart5F', 'CeladonMartElevator',
    'Route16', 'Route17', 'Route18', 'Route18Gate1F', 'Route18Gate2F', 'Route13', 'Route14', 'Route15', 'Route15Gate1F', 'Route15Gate2F',
  'FuchsiaCity', 'SaffronCity', 'CopycatsHouse1F', 'CopycatsHouse2F', 'FightingDojo', 'SaffronGym',
  'SilphCo1F', 'SilphCo2F', 'SilphCo3F', 'SilphCo4F', 'SilphCo5F',
  'SilphCo6F', 'SilphCo7F', 'SilphCo8F', 'SilphCo9F', 'SilphCo10F', 'SilphCo11F', 'SilphCoElevator',
  'SaffronPidgeyHouse', 'SaffronMart', 'SaffronPokecenter', 'MrPsychicsHouse',
  'FuchsiaGym', 'FuchsiaMart', 'FuchsiaBillsGrandpasHouse', 'FuchsiaPokecenter', 'FuchsiaMeetingRoom', 'FuchsiaGoodRodHouse',
  'WardensHouse',
  'SafariZoneGate', 'SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest', 'SafariZoneCenter',
  'SafariZoneCenterRestHouse', 'SafariZoneSecretHouse', 'SafariZoneWestRestHouse', 'SafariZoneEastRestHouse', 'SafariZoneNorthRestHouse',
    'Route11', 'Route11Gate1F', 'Route11Gate2F', 'Route12', 'Route12Gate1F', 'Route12Gate2F', 'Route12SuperRodHouse', 'Route16Gate1F', 'Route16Gate2F', 'Route16FlyHouse', 'CeladonPokecenter', 'CeladonDiner', 'CeladonChiefHouse', 'CeladonHotel',
  'VermilionGym', 'CeladonGym', 'VermilionDock', 'SSAnne1F', 'SSAnne2F', 'SSAnne3F', 'SSAnneB1F', 'SSAnneBow',
  'SSAnneKitchen', 'SSAnneCaptainsRoom', 'SSAnne1FRooms', 'SSAnne2FRooms', 'SSAnneB1FRooms',
  'VermilionPokecenter', 'VermilionMart',
  'VermilionPidgeyHouse', 'VermilionOldRodHouse', 'VermilionTradeHouse',
  'PokemonFanClub',
  'LavenderPokecenter', 'LavenderMart', 'MrFujisHouse', 'LavenderCuboneHouse', 'NameRatersHouse',
  'PokemonTower1F', 'PokemonTower2F', 'PokemonTower3F', 'PokemonTower4F', 'PokemonTower5F', 'PokemonTower6F', 'PokemonTower7F',
] as const;

/** Engine asset name → pret picture constant. Aliases without a canonical name are absent. */
const ENGINE_SPRITE_CONSTANTS: Record<string, string> = {
  red: 'SPRITE_RED', blue: 'SPRITE_BLUE', prof: 'SPRITE_OAK', youngster: 'SPRITE_YOUNGSTER',
  monster: 'SPRITE_MONSTER', cooltrainer_f: 'SPRITE_COOLTRAINER_F', cooltrainer_m: 'SPRITE_COOLTRAINER_M',
  little_girl: 'SPRITE_LITTLE_GIRL', bird: 'SPRITE_BIRD', middle_aged_man: 'SPRITE_MIDDLE_AGED_MAN',
  gambler: 'SPRITE_GAMBLER', super_nerd: 'SPRITE_SUPER_NERD', girl: 'SPRITE_GIRL', hiker: 'SPRITE_HIKER',
  beauty: 'SPRITE_BEAUTY', gentleman: 'SPRITE_GENTLEMAN', daisy: 'SPRITE_DAISY', biker: 'SPRITE_BIKER',
  sailor: 'SPRITE_SAILOR', cook: 'SPRITE_COOK', bike_shop_clerk: 'SPRITE_BIKE_SHOP_CLERK',
  mr_fuji: 'SPRITE_MR_FUJI', giovanni: 'SPRITE_GIOVANNI', rocket: 'SPRITE_ROCKET',
  channeler: 'SPRITE_CHANNELER', waiter: 'SPRITE_WAITER', silph_worker_f: 'SPRITE_SILPH_WORKER_F',
  middle_aged_woman: 'SPRITE_MIDDLE_AGED_WOMAN', brunette_girl: 'SPRITE_BRUNETTE_GIRL', lance: 'SPRITE_LANCE',
  scientist: 'SPRITE_SCIENTIST', rocker: 'SPRITE_ROCKER', swimmer: 'SPRITE_SWIMMER',
  safari_zone_worker: 'SPRITE_SAFARI_ZONE_WORKER', gym_guide: 'SPRITE_GYM_GUIDE', gramps: 'SPRITE_GRAMPS',
  clerk: 'SPRITE_CLERK', fishing_guru: 'SPRITE_FISHING_GURU', granny: 'SPRITE_GRANNY', nurse: 'SPRITE_NURSE',
  link_receptionist: 'SPRITE_LINK_RECEPTIONIST', silph_president: 'SPRITE_SILPH_PRESIDENT',
  silph_worker_m: 'SPRITE_SILPH_WORKER_M', warden: 'SPRITE_WARDEN', captain: 'SPRITE_CAPTAIN',
  fisher: 'SPRITE_FISHER', koga: 'SPRITE_KOGA', guard: 'SPRITE_GUARD', mom: 'SPRITE_MOM',
  balding_guy: 'SPRITE_BALDING_GUY', little_boy: 'SPRITE_LITTLE_BOY', gameboy_kid: 'SPRITE_GAMEBOY_KID',
  fairy: 'SPRITE_FAIRY', agatha: 'SPRITE_AGATHA', bruno: 'SPRITE_BRUNO', lorelei: 'SPRITE_LORELEI',
  seel: 'SPRITE_SEEL', pikachu: 'SPRITE_PIKACHU', officer_jenny: 'SPRITE_OFFICER_JENNY',
  sandshrew: 'SPRITE_SANDSHREW', oddish: 'SPRITE_ODDISH', bulbasaur: 'SPRITE_BULBASAUR',
  jigglypuff: 'SPRITE_JIGGLYPUFF', clefairy: 'SPRITE_CLEFAIRY', chansey: 'SPRITE_CHANSEY',
  jessie: 'SPRITE_JESSIE', james: 'SPRITE_JAMES', poke_ball: 'SPRITE_POKE_BALL', fossil: 'SPRITE_FOSSIL',
  boulder: 'SPRITE_BOULDER', paper: 'SPRITE_PAPER', pokedex: 'SPRITE_POKEDEX', clipboard: 'SPRITE_CLIPBOARD',
  snorlax: 'SPRITE_SNORLAX', old_amber: 'SPRITE_OLD_AMBER', gambler_asleep: 'SPRITE_GAMBLER_ASLEEP',
};

/** Every split row, including Route 20's unused $f8 line. */
const SPLIT_ROWS: Record<number, LinearSpriteSplit> = {
  0xf1: { axis: 'y', divider: 37, belowSetId: 2, atOrAboveSetId: 1 },
  0xf2: { axis: 'y', divider: 50, belowSetId: 2, atOrAboveSetId: 3 },
  0xf3: { axis: 'x', divider: 57, belowSetId: 4, atOrAboveSetId: 8 },
  0xf4: { axis: 'y', divider: 21, belowSetId: 3, atOrAboveSetId: 8 },
  0xf5: { axis: 'x', divider: 8, belowSetId: 10, atOrAboveSetId: 8 },
  0xf6: { axis: 'x', divider: 24, belowSetId: 9, atOrAboveSetId: 5 },
  0xf7: { axis: 'x', divider: 34, belowSetId: 9, atOrAboveSetId: 10 },
  0xf8: { axis: 'x', divider: 53, belowSetId: 1, atOrAboveSetId: 10 },
  0xf9: { axis: 'y', divider: 33, belowSetId: 2, atOrAboveSetId: 7 },
  0xfa: { axis: 'y', divider: 2, belowSetId: 7, atOrAboveSetId: 4 },
  0xfb: { axis: 'x', divider: 17, belowSetId: 5, atOrAboveSetId: 7 },
  0xfc: { axis: 'x', divider: 3, belowSetId: 7, atOrAboveSetId: 3 },
};

/** Map id whose selector is that split. $f8 is present and is not selected by this list. */
const SPLIT_MAPS: { mapId: number; split: number }[] = [
  { mapId: 0x0d, split: 0xf1 }, { mapId: 0x15, split: 0xf2 }, { mapId: 0x16, split: 0xf3 },
  { mapId: 0x17, split: 0xf4 }, { mapId: 0x1a, split: 0xf5 }, { mapId: 0x1b, split: 0xf6 },
  { mapId: 0x1d, split: 0xf7 }, { mapId: 0x10, split: 0xf9 }, { mapId: 0x11, split: 0xfa },
  { mapId: 0x12, split: 0xfb }, { mapId: 0x13, split: 0xfc },
];

/** Cartridge object pictures, duplicates and still objects included. Indoor maps only. */
const INDOOR_OBJECTS: Record<string, readonly string[]> = {
  // I1 checkpoint-03: the gate has one walking guard.
  Route22Gate: ['guard'],
  // I1 checkpoint-04a: Victory Road's objects in object order (the trainers, MOLTRES's bird, the items and the boulders).
  VictoryRoad1F: ['cooltrainer_f', 'cooltrainer_m', 'poke_ball', 'poke_ball', 'boulder', 'boulder', 'boulder'],
  VictoryRoad2F: ['hiker', 'super_nerd', 'cooltrainer_m', 'super_nerd', 'super_nerd', 'bird',
    'poke_ball', 'poke_ball', 'poke_ball', 'poke_ball', 'boulder', 'boulder', 'boulder'],
  VictoryRoad3F: ['cooltrainer_m', 'cooltrainer_f', 'cooltrainer_m', 'cooltrainer_f', 'poke_ball', 'poke_ball',
    'boulder', 'boulder', 'boulder', 'boulder'],
  // I2 checkpoint-01: the lobby's six object pictures and one trainer in each room.
  IndigoPlateauLobby: ['nurse', 'cooltrainer_f', 'brunette_girl', 'clerk', 'link_receptionist', 'chansey'],
  LoreleisRoom: ['lorelei'], BrunosRoom: ['bruno'], LancesRoom: ['lance'], ChampionsRoom: ['blue', 'prof'], AgathasRoom: ['agatha'],
  // H1 checkpoint-01.
  SummerBeachHouse: ['fishing_guru', 'pikachu'],
  // H1 checkpoint-02a: the floors' boulders are still pictures (73); B4F's ARTICUNO is SPRITE_BIRD (9), a walking picture.
  SeafoamIslands1F: ['boulder', 'boulder'],
  SeafoamIslandsB1F: ['boulder', 'boulder'],
  SeafoamIslandsB2F: ['boulder', 'boulder'],
  SeafoamIslandsB3F: ['boulder', 'boulder', 'boulder', 'boulder', 'boulder', 'boulder'],
  SeafoamIslandsB4F: ['boulder', 'boulder', 'bird'],
  // G1 checkpoint-02a: exact object_event picture order for Silph Co 1F-5F.
  SilphCo1F: ['link_receptionist'],
  SilphCo2F: ['silph_worker_f', 'scientist', 'scientist', 'rocket', 'rocket'],
  SilphCo3F: ['silph_worker_m', 'rocket', 'scientist', 'poke_ball'],
  SilphCo4F: ['silph_worker_m', 'rocket', 'scientist', 'rocket', 'poke_ball', 'poke_ball', 'poke_ball'],
  SilphCo5F: ['silph_worker_m', 'rocket', 'scientist', 'rocker', 'rocket', 'poke_ball', 'poke_ball', 'poke_ball', 'clipboard', 'clipboard', 'clipboard'],
  // G1 checkpoint-03: exact object_event picture order, including still item balls.
  SilphCo6F: ['silph_worker_m', 'silph_worker_m', 'silph_worker_f', 'silph_worker_f', 'silph_worker_m', 'rocket', 'scientist', 'rocket', 'poke_ball', 'poke_ball'],
  SilphCo7F: ['silph_worker_m', 'silph_worker_m', 'silph_worker_m', 'silph_worker_f', 'rocket', 'scientist', 'rocket', 'rocket', 'blue', 'poke_ball', 'poke_ball'],
  SilphCo8F: ['silph_worker_m', 'rocket', 'scientist', 'rocket'],
  SilphCo9F: ['nurse', 'rocket', 'scientist', 'rocket'],
  SilphCo10F: ['rocket', 'scientist', 'silph_worker_f', 'poke_ball', 'poke_ball', 'poke_ball'],
  SilphCo11F: ['silph_president', 'beauty', 'giovanni', 'james', 'rocket', 'jessie'],
  SilphCoElevator: [],
  // G1 checkpoint-01: indoor Saffron buildings' complete object_event picture order.
  SaffronPokecenter: ['nurse', 'beauty', 'gentleman', 'link_receptionist', 'chansey'],
  SaffronMart: ['clerk', 'super_nerd', 'cooltrainer_f'],
  SaffronPidgeyHouse: ['brunette_girl', 'bird', 'youngster', 'paper'],
  MrPsychicsHouse: ['fishing_guru'],
  // G2 checkpoint-01: both Copycat floors and the Dojo's full source object lists.
  CopycatsHouse1F: ['middle_aged_woman', 'middle_aged_man', 'chansey'],
  CopycatsHouse2F: ['brunette_girl', 'bird', 'monster', 'bird', 'fairy'],
  FightingDojo: ['hiker', 'hiker', 'hiker', 'hiker', 'hiker', 'poke_ball', 'poke_ball'],
  SaffronGym: ['cooltrainer_f', 'channeler', 'youngster', 'channeler', 'youngster', 'channeler', 'youngster', 'youngster', 'gym_guide'],
  // F1 checkpoint-03: each Fuchsia building's object_event picture order, including repeated Safari workers.
  FuchsiaMart: ['clerk', 'middle_aged_man', 'cooltrainer_f'],
  FuchsiaBillsGrandpasHouse: ['middle_aged_woman', 'gambler', 'youngster'],
  FuchsiaPokecenter: ['nurse', 'rocker', 'cooltrainer_f', 'link_receptionist', 'chansey'],
  FuchsiaMeetingRoom: ['safari_zone_worker', 'safari_zone_worker', 'safari_zone_worker'],
  FuchsiaGoodRodHouse: ['fishing_guru'],
  // H2 checkpoint-01: the two buildings; checkpoint-02: the Lab rooms' object_event picture order.
  CinnabarPokecenter: ['nurse', 'cooltrainer_f', 'gentleman', 'link_receptionist', 'chansey'],
  CinnabarMart: ['clerk', 'silph_worker_f', 'scientist'],
  CinnabarLab: ['fishing_guru'],
  CinnabarLabTradeRoom: ['super_nerd', 'gramps', 'beauty'],
  CinnabarLabMetronomeRoom: ['scientist', 'scientist'],
  CinnabarLabFossilRoom: ['scientist', 'scientist'],
  // H2 checkpoint-03a: the Mansion's object pictures in object order (the diaries are pokedex pictures; the items are poke balls).
  PokemonMansion1F: ['scientist', 'poke_ball', 'poke_ball'],
  PokemonMansion2F: ['super_nerd', 'poke_ball', 'pokedex', 'pokedex'],
  PokemonMansion3F: ['super_nerd', 'scientist', 'poke_ball', 'poke_ball', 'pokedex'],
  PokemonMansionB1F: ['super_nerd', 'scientist', 'poke_ball', 'poke_ball', 'poke_ball', 'poke_ball', 'pokedex', 'poke_ball'],
  CinnabarGym: ['silph_president', 'super_nerd', 'super_nerd', 'super_nerd', 'super_nerd', 'super_nerd', 'super_nerd', 'super_nerd', 'gym_guide'],
  // I1 checkpoint-01: Giovanni, repeated trainer pictures, the guide and the still item ball.
  ViridianGym: ['giovanni', 'cooltrainer_m', 'hiker', 'rocker', 'hiker', 'cooltrainer_m', 'hiker', 'rocker', 'cooltrainer_m', 'gym_guide', 'poke_ball'],
  WardensHouse: ['warden', 'poke_ball', 'boulder'],
  Route16FlyHouse: ['brunette_girl', 'bird'],
  SafariZoneGate: ['safari_zone_worker', 'safari_zone_worker'],
  SafariZoneEast: ['poke_ball', 'poke_ball', 'poke_ball', 'poke_ball'],
  SafariZoneNorth: ['poke_ball', 'poke_ball'],
  SafariZoneWest: ['poke_ball', 'poke_ball', 'poke_ball', 'poke_ball'],
  SafariZoneCenter: ['poke_ball'],
  SafariZoneCenterRestHouse: ['girl', 'scientist'],
  SafariZoneSecretHouse: ['fishing_guru'],
  SafariZoneWestRestHouse: ['scientist', 'cooltrainer_m', 'silph_worker_f'],
  SafariZoneEastRestHouse: ['scientist', 'rocker', 'silph_worker_m'],
  SafariZoneNorthRestHouse: ['scientist', 'safari_zone_worker', 'gentleman'],
  PewterNidoranHouse: ['monster', 'little_boy', 'middle_aged_man'],
  PewterMart: ['clerk', 'youngster', 'super_nerd'],
  PewterSpeechHouse: ['gambler', 'youngster'],
  // Indoor pictures follow object_event order, including still objects.
  Museum1F: ['scientist', 'gambler', 'scientist', 'scientist', 'old_amber'],
  Museum2F: ['youngster', 'gramps', 'scientist', 'brunette_girl', 'hiker'],
  PewterGym: ['super_nerd', 'cooltrainer_m', 'gym_guide'],
  CeruleanGym: ['brunette_girl', 'cooltrainer_f', 'swimmer', 'gym_guide'],
  VermilionGym: ['rocker', 'gentleman', 'super_nerd', 'sailor', 'gym_guide'],
  CeladonGym: ['silph_worker_f', 'cooltrainer_f', 'beauty', 'cooltrainer_f', 'beauty', 'cooltrainer_f', 'beauty', 'cooltrainer_f'],
  FuchsiaGym: ['silph_worker_m', 'rocker', 'rocker', 'rocker', 'rocker', 'rocker', 'rocker', 'gym_guide'],
  GameCorner: ['beauty', 'clerk', 'middle_aged_man', 'beauty', 'fishing_guru', 'middle_aged_woman', 'gym_guide', 'gambler', 'middle_aged_man', 'fishing_guru', 'rocket'],
  RocketHideoutB1F: ['rocket', 'rocket', 'rocket', 'rocket', 'rocket', 'poke_ball', 'poke_ball'],
  RocketHideoutB2F: ['rocket', 'poke_ball', 'poke_ball', 'poke_ball', 'poke_ball'],
  RocketHideoutB3F: ['rocket', 'rocket', 'poke_ball', 'poke_ball'],
  RocketHideoutB4F: ['giovanni', 'james', 'jessie', 'rocket', 'poke_ball', 'poke_ball', 'poke_ball', 'poke_ball', 'poke_ball'],
  GameCornerPrizeRoom: ['balding_guy', 'gambler'],
  Route16Gate1F: ['guard', 'gambler'], Route16Gate2F: ['little_boy', 'little_girl'],
  Route18Gate1F: ['guard'], Route18Gate2F: ['cook'],
  Route15Gate1F: ['guard'], Route15Gate2F: ['scientist'],
  Route11Gate1F: ['guard'], Route11Gate2F: ['youngster', 'scientist'],
  Route12Gate1F: ['guard'], Route12Gate2F: ['brunette_girl'], Route12SuperRodHouse: ['fishing_guru'],
  CeladonPokecenter: ['nurse', 'gentleman', 'beauty', 'link_receptionist', 'chansey'],
  CeladonDiner: ['cook', 'middle_aged_woman', 'middle_aged_man', 'fisher', 'gym_guide'],
  CeladonChiefHouse: ['gramps', 'rocket', 'sailor'],
  CeladonHotel: ['granny', 'beauty', 'super_nerd'],
  CeladonMansion1F: ['monster', 'granny', 'fairy', 'monster'],
  CeladonMansion2F: [],
  CeladonMansion3F: ['bike_shop_clerk', 'clerk', 'super_nerd', 'silph_worker_m'],
  CeladonMansionRoof: [],
  CeladonMansionRoofHouse: ['hiker', 'poke_ball'],
  // D3 checkpoint-04: all Dept Store object events, including the repeated clerks and Game Boy kids.
  CeladonMart1F: ['link_receptionist'],
  CeladonMart2F: ['clerk', 'clerk', 'middle_aged_man', 'girl'],
  CeladonMart3F: ['clerk', 'gameboy_kid', 'gameboy_kid', 'gameboy_kid', 'little_boy'],
  CeladonMart4F: ['clerk', 'super_nerd', 'youngster'],
  CeladonMart5F: ['gentleman', 'sailor', 'clerk', 'clerk'],
  CeladonMartRoof: ['super_nerd', 'little_girl'],
  // The elevator map has no object events.
  CeladonMartElevator: [],
  RocketHideoutElevator: [],
  PewterPokecenter: ['nurse', 'gentleman', 'jigglypuff', 'link_receptionist', 'cooltrainer_f', 'chansey'],
  MtMoonPokecenter: ['nurse', 'youngster', 'gentleman', 'middle_aged_man', 'clipboard', 'link_receptionist', 'chansey'],
  CeruleanPokecenter: ['nurse', 'super_nerd', 'gentleman', 'link_receptionist', 'chansey'],
  RockTunnelPokecenter: ['nurse', 'gentleman', 'fisher', 'link_receptionist', 'chansey'],
  CeruleanMart: ['clerk', 'cooltrainer_m', 'cooltrainer_f'],
  CeruleanTrashedHouse: ['fishing_guru', 'girl'],
  CeruleanBadgeHouse: ['middle_aged_man'],
  // C1 checkpoint-04: the Pidgey house's youngster, bird and letter (paper, a still picture), the guru and the gentleman.
  VermilionPidgeyHouse: ['youngster', 'bird', 'paper'], VermilionOldRodHouse: ['fishing_guru'], VermilionTradeHouse: ['gentleman'],
  // C1 checkpoint-05: the fans, their two Pokemon, the chairman and the link receptionist.
  PokemonFanClub: ['fisher', 'girl', 'clefairy', 'seel', 'gentleman', 'link_receptionist'],
  Route5Gate: ['guard'],
  UndergroundPathRoute5: ['little_girl'],
  // C1 checkpoint-02: the Route 6 gate's guard, the Underground Path's girl (object_event SPRITE_GIRL), and the tunnel's none.
  Route6Gate: ['guard'],
  UndergroundPathRoute6: ['girl'],
  UndergroundPathNorthSouth: [],
  // D3 checkpoint-01: the two gate guards, the path girls and the middle-aged man, and the objectless tunnel.
  Route7Gate: ['guard'], UndergroundPathRoute7: ['middle_aged_man'], Route8Gate: ['guard'],
  UndergroundPathRoute8: ['girl'], UndergroundPathWestEast: [],
  CeruleanMelaniesHouse: ['girl', 'bulbasaur', 'oddish', 'sandshrew'],
  BikeShop: ['bike_shop_clerk', 'middle_aged_woman', 'youngster'],
  BillsHouse: ['monster', 'super_nerd', 'super_nerd'],
  MtMoon1F: ['hiker', 'youngster', 'cooltrainer_f', 'super_nerd', 'cooltrainer_f', 'youngster', 'youngster',
    'poke_ball', 'poke_ball', 'poke_ball', 'poke_ball', 'poke_ball', 'poke_ball'],
  MtMoonB1F: [],
  MtMoonB2F: ['super_nerd', 'jessie', 'rocket', 'rocket', 'rocket', 'james',
    'fossil', 'fossil', 'poke_ball', 'poke_ball'],
  RockTunnel1F: ['hiker', 'hiker', 'hiker', 'super_nerd', 'cooltrainer_f', 'cooltrainer_f', 'cooltrainer_f'],
  RockTunnelB1F: ['cooltrainer_f', 'hiker', 'super_nerd', 'super_nerd', 'hiker', 'cooltrainer_f', 'hiker', 'super_nerd'],
  LavenderPokecenter: ['nurse', 'gentleman', 'little_girl', 'link_receptionist', 'chansey'],
  LavenderMart: ['clerk', 'balding_guy', 'cooltrainer_m'],
  MrFujisHouse: ['super_nerd', 'little_girl', 'monster', 'monster', 'mr_fuji', 'pokedex'],
  LavenderCuboneHouse: ['monster', 'brunette_girl'],
  NameRatersHouse: ['silph_president'],
  PokemonTower1F: ['link_receptionist', 'middle_aged_woman', 'balding_guy', 'girl', 'channeler'],
  PokemonTower2F: ['blue', 'channeler'],
  PokemonTower3F: ['channeler', 'channeler', 'channeler', 'poke_ball'],
  PokemonTower4F: ['channeler', 'channeler', 'channeler', 'poke_ball', 'poke_ball', 'poke_ball'],
  PokemonTower5F: ['channeler', 'channeler', 'channeler', 'channeler', 'channeler', 'poke_ball'],
  PokemonTower6F: ['channeler', 'channeler', 'channeler', 'poke_ball', 'poke_ball'],
  PokemonTower7F: ['jessie', 'james', 'mr_fuji'],
  Daycare: ['gentleman'],
  RedsHouse1F: ['mom'],
  RedsHouse2F: [],
  BluesHouse: ['daisy', 'daisy', 'pokedex'],
  OaksLab: ['blue', 'poke_ball', 'prof', 'pokedex', 'pokedex', 'prof', 'girl', 'scientist', 'scientist'],
  ViridianPokecenter: ['nurse', 'gentleman', 'cooltrainer_m', 'link_receptionist', 'chansey'],
  ViridianMart: ['clerk', 'youngster', 'cooltrainer_m'],
  VermilionPokecenter: ['nurse', 'fishing_guru', 'sailor', 'link_receptionist', 'chansey'],
  VermilionMart: ['clerk', 'cooltrainer_m', 'cooltrainer_f'],
  VermilionDock: [],
  SSAnne1F: ['waiter', 'sailor'],
  SSAnne2F: ['waiter', 'blue'],
  SSAnne3F: ['sailor'],
  SSAnneB1F: [],
  SSAnneBow: ['super_nerd', 'sailor', 'cooltrainer_m', 'sailor', 'sailor'],
  SSAnneKitchen: ['cook', 'cook', 'cook', 'cook', 'cook', 'cook', 'cook'],
  SSAnneCaptainsRoom: ['captain'],
  SSAnne1FRooms: ['gentleman', 'gentleman', 'youngster', 'cooltrainer_f', 'girl', 'middle_aged_man', 'little_girl',
    'jigglypuff', 'girl', 'poke_ball', 'gentleman'],
  SSAnne2FRooms: ['gentleman', 'fisher', 'gentleman', 'cooltrainer_f', 'gentleman', 'poke_ball', 'gentleman',
    'gramps', 'poke_ball', 'gentleman', 'little_boy', 'brunette_girl', 'beauty'],
  SSAnneB1FRooms: ['sailor', 'sailor', 'sailor', 'sailor', 'sailor', 'fisher', 'super_nerd', 'monster',
    'poke_ball', 'poke_ball', 'poke_ball'],
  ViridianSchoolHouse: ['brunette_girl', 'cooltrainer_f', 'little_girl'],
  ViridianNicknameHouse: ['balding_guy', 'little_girl', 'bird', 'clipboard'],
  DiglettsCave: [], DiglettsCaveRoute11: ['gambler'],
  DiglettsCaveRoute2: ['fishing_guru'],
  ViridianForestNorthGate: ['super_nerd', 'gramps'],
  Route2TradeHouse: ['scientist', 'gameboy_kid'],
  Route2Gate: ['scientist', 'youngster'],
  ViridianForestSouthGate: ['girl', 'little_girl'],
  ViridianForest: [
    'youngster', 'youngster', 'youngster', 'youngster', 'cooltrainer_f', 'youngster',
    'poke_ball', 'poke_ball', 'poke_ball', 'youngster',
  ],
};

const EXPECTED_W: Record<(typeof CURRENT_MAPS)[number], number> = {
  PewterCity: 9, PewterNidoranHouse: 4, PewterMart: 4, PewterSpeechHouse: 3, PewterPokecenter: 7,
  Route3: 9, Route4: 9, Route9: 9, Route10: 9, LavenderTown: 9, RockTunnel1F: 4, RockTunnelB1F: 4,
  LavenderPokecenter: 6, LavenderMart: 4, MrFujisHouse: 5, LavenderCuboneHouse: 3, NameRatersHouse: 2,
  Route24: 9, Route25: 9, BillsHouse: 3, MtMoon1F: 5, MtMoonB1F: 1, MtMoonB2F: 5, MtMoonPokecenter: 7, PalletTown: 9, ViridianCity: 9, Route1: 9, Route22: 9, Route2: 9,
  OaksLab: 5, ViridianPokecenter: 6, ViridianMart: 4, ViridianSchoolHouse: 4,
  ViridianNicknameHouse: 4, ViridianForest: 3, ViridianForestNorthGate: 3,
  ViridianGym: 6,
  ViridianForestSouthGate: 3, Route2Gate: 3, Route2TradeHouse: 3,
  RedsHouse1F: 2, BluesHouse: 2, DiglettsCaveRoute2: 2, RedsHouse2F: 1,
  // V3: Pikachu plus each distinct walking picture (old_amber is a still picture).
  Museum1F: 3, Museum2F: 6, PewterGym: 4, CeruleanGym: 5,
  DiglettsCave: 1, DiglettsCaveRoute11: 2,
  // C1 checkpoint-01: Route 5's north half uses SPRITESET_PEWTER_CERULEAN (SPLITSET_ROUTE_5), so 9 as Routes 3 and 4 do; the
  // gate and the Underground Path each hold Pikachu plus one object picture.
  Route5: 9, Route5Gate: 2, UndergroundPathRoute5: 2,
  // C1 checkpoint-02: Route 6 is a split map (SPLITSET_ROUTE_6, divider y=2: SAFFRON above it, VERMILION from y=2). Both
  // halves hold nine walking copies, as Route 5's SAFFRON south half does (pinned below). The tunnel holds Pikachu only.
  Route6: 9, Route6Gate: 2, UndergroundPathRoute6: 2, UndergroundPathNorthSouth: 1,
  // D3 checkpoint-01: both split routes have nine copies; each gate/entrance has one picture plus Pikachu.
  Route7: 9, Route8: 9, Route7Gate: 2, UndergroundPathRoute7: 2, Route8Gate: 2, UndergroundPathRoute8: 2,
  UndergroundPathWestEast: 1,
  // Note 249: Route 21 is an outdoor map on SPRITESET_PALLET_VIRIDIAN (data/maps/sprite_sets.asm: ROUTE_21), the set Pallet
  // uses, so its walking half holds Pallet's nine copies.
  Route21: 9, Route19: 9, Route20: 9, SummerBeachHouse: 2, RockTunnelPokecenter: 6,
  CeruleanCity: 9, CeruleanPokecenter: 6, CeruleanMart: 4,
  CeruleanTrashedHouse: 3, CeruleanBadgeHouse: 2,
  CeruleanMelaniesHouse: 5, BikeShop: 4,
  // C1 checkpoint-03: Vermilion City is outdoors; its two buildings are indoors (their objects are INDOOR_OBJECTS).
  VermilionCity: 9, CeladonCity: 9, GameCorner: 9, RocketHideoutB1F: 2, RocketHideoutB2F: 2, RocketHideoutB3F: 2, RocketHideoutB4F: 5, RocketHideoutElevator: 1, GameCornerPrizeRoom: 3, Route16: 9, Route17: 9,
  Route16Gate1F: 3, Route16Gate2F: 3, Route16FlyHouse: 3, Route18: 9, Route18Gate1F: 2, Route18Gate2F: 2,
  Route11: 9, Route11Gate1F: 2, Route11Gate2F: 3,
  Route13: 9, Route14: 9, Route15: 9, Route15Gate1F: 2, Route15Gate2F: 2,
  // F1 checkpoint-03: Fuchsia City uses its outdoor set; each building includes Pikachu plus distinct walking sprites.
  FuchsiaCity: 9, FuchsiaMart: 4, FuchsiaBillsGrandpasHouse: 4, FuchsiaPokecenter: 6, FuchsiaMeetingRoom: 2, FuchsiaGoodRodHouse: 2,
  // H2 checkpoint-01: Cinnabar Island and buildings; checkpoint-02 adds the four Lab walking sets.
  CinnabarIsland: 9, CinnabarPokecenter: 6, CinnabarMart: 4,
  CinnabarLab: 2, CinnabarLabTradeRoom: 4, CinnabarLabMetronomeRoom: 2, CinnabarLabFossilRoom: 2,
  // H2 checkpoint-03a: Pikachu plus each distinct walking picture (the scientist; the super nerd; the super nerd and scientist; the burglar and scientist).
  PokemonMansion1F: 2, PokemonMansion2F: 2, PokemonMansion3F: 3, PokemonMansionB1F: 3,
  // H2 checkpoint-04: Pikachu plus the Gym's president, super nerd and guide.
  CinnabarGym: 4,
  // G1 checkpoint-01: each entry counts the walking copies extracted from the map's object_event sprites.
  SaffronCity: 9, SaffronPokecenter: 6, SaffronMart: 4, SaffronPidgeyHouse: 4, MrPsychicsHouse: 2,
  CopycatsHouse1F: 4, CopycatsHouse2F: 5, FightingDojo: 2,
  SaffronGym: 5,
  // G1 checkpoint-02a: Silph's indoor allocator includes Pikachu and walking object pictures only.
  SilphCo1F: 2, SilphCo2F: 4, SilphCo3F: 4, SilphCo4F: 4, SilphCo5F: 5,
  // G1 checkpoint-03: Pikachu plus the distinct walking pictures (still object pictures excluded).
  SilphCo6F: 5, SilphCo7F: 6, SilphCo8F: 4, SilphCo9F: 4, SilphCo10F: 4, SilphCo11F: 7, SilphCoElevator: 1,
  WardensHouse: 2,
  // H1 checkpoint-02a: Pikachu alone on the boulder-only floors; B4F adds ARTICUNO's walking bird.
  SeafoamIslands1F: 1, SeafoamIslandsB1F: 1, SeafoamIslandsB2F: 1, SeafoamIslandsB3F: 1, SeafoamIslandsB4F: 2,
  // I1 checkpoint-03: Route23 and IndigoPlateau use the Plateau outdoor sprite set; the gate has Pikachu plus its guard.
  Route22Gate: 2, Route23: 9, IndigoPlateau: 9,
  // I1 checkpoint-04a: the three Victory Road floors' walking copies (Pikachu and the distinct walking pictures; boulders and items are still).
  VictoryRoad1F: 3, VictoryRoad2F: 5, VictoryRoad3F: 3,
  // I2 checkpoint-01: six lobby walkers plus Pikachu; each room has its trainer plus Pikachu.
  IndigoPlateauLobby: 7, LoreleisRoom: 2, BrunosRoom: 2, LancesRoom: 2, ChampionsRoom: 3, AgathasRoom: 2,
  SafariZoneGate: 2, SafariZoneEast: 1, SafariZoneNorth: 1, SafariZoneWest: 1, SafariZoneCenter: 1,
  SafariZoneCenterRestHouse: 3, SafariZoneSecretHouse: 2, SafariZoneWestRestHouse: 4,
  SafariZoneEastRestHouse: 4, SafariZoneNorthRestHouse: 4,
  Route12: 9, Route12Gate1F: 2, Route12Gate2F: 2, Route12SuperRodHouse: 2,
  CeladonMansion1F: 4, CeladonMansion2F: 1, CeladonMansion3F: 5, CeladonMansionRoof: 1, CeladonMansionRoofHouse: 2,
  // D3 checkpoint-04: Pikachu plus the distinct walking pictures on each store floor.
  // D3 checkpoint-05: the empty elevator map has only Pikachu.
  CeladonMart1F: 2, CeladonMart2F: 4, CeladonMart3F: 4, CeladonMart4F: 4, CeladonMartRoof: 3, CeladonMart5F: 4, CeladonMartElevator: 1,
  CeladonPokecenter: 6, CeladonDiner: 6, CeladonChiefHouse: 4, CeladonHotel: 4,
  VermilionPokecenter: 6, VermilionMart: 4,
  VermilionGym: 6, CeladonGym: 4, FuchsiaGym: 4,
  // C2 upper decks: Pikachu plus each distinct walking picture. Cabins share pictures across repeated objects.
  VermilionDock: 1, SSAnne1F: 3, SSAnne2F: 3, SSAnne3F: 2, SSAnneB1F: 1, SSAnneBow: 4,
  SSAnneKitchen: 2, SSAnneCaptainsRoom: 2, SSAnne1FRooms: 8, SSAnne2FRooms: 8, SSAnneB1FRooms: 5,
  // C1 checkpoint-04: Pikachu plus each distinct walking picture: the youngster and the bird (the letter is still), the guru, the gentleman.
  VermilionPidgeyHouse: 3, VermilionOldRodHouse: 2, VermilionTradeHouse: 2,
  // C1 checkpoint-05: Pikachu plus the six distinct walking Fan Club pictures.
  PokemonFanClub: 7,
  // D2 checkpoint-02: Pikachu plus each distinct walking picture on the two indoor Tower floors.
  PokemonTower1F: 6, PokemonTower2F: 3, PokemonTower3F: 2, PokemonTower4F: 2, PokemonTower5F: 2, PokemonTower6F: 2,
  PokemonTower7F: 4, Daycare: 2,
};

function fileOff(bank: number, addr: number): number {
  return bank * 0x4000 + (addr & 0x3fff);
}

/** CamelCase engine map → pret constant. `2F` stays one token; `Route2TradeHouse` splits after the digit. */
function asmMapConst(name: string): string {
  if (name === 'RocketHideoutB1F') return 'ROCKET_HIDEOUT_B1F';
  if (name === 'RocketHideoutB2F') return 'ROCKET_HIDEOUT_B2F';
  if (name === 'RocketHideoutB3F') return 'ROCKET_HIDEOUT_B3F';
  if (name === 'RocketHideoutB4F') return 'ROCKET_HIDEOUT_B4F';
  if (name === 'RocketHideoutElevator') return 'ROCKET_HIDEOUT_ELEVATOR';
  if (name === 'MtMoonB1F') return 'MT_MOON_B1F';
  if (name === 'MtMoonB2F') return 'MT_MOON_B2F';
  if (name === 'RockTunnelB1F') return 'ROCK_TUNNEL_B1F';
  if (name === 'SSAnne1F') return 'SS_ANNE_1F';
  if (name === 'SSAnne2F') return 'SS_ANNE_2F';
  if (name === 'SSAnne2FRooms') return 'SS_ANNE_2F_ROOMS';
  if (name === 'SSAnne3F') return 'SS_ANNE_3F';
  if (name === 'SSAnneB1F') return 'SS_ANNE_B1F';
  if (name === 'SSAnneBow') return 'SS_ANNE_BOW';
  if (name === 'SSAnne1FRooms') return 'SS_ANNE_1F_ROOMS';
  if (name === 'SSAnneB1FRooms') return 'SS_ANNE_B1F_ROOMS';
  if (name === 'SSAnneKitchen') return 'SS_ANNE_KITCHEN';
  if (name === 'SSAnneCaptainsRoom') return 'SS_ANNE_CAPTAINS_ROOM';
  if (name === 'SeafoamIslands1F') return 'SEAFOAM_ISLANDS_1F';
  if (name === 'SeafoamIslandsB1F') return 'SEAFOAM_ISLANDS_B1F';
  if (name === 'SeafoamIslandsB2F') return 'SEAFOAM_ISLANDS_B2F';
  if (name === 'SeafoamIslandsB3F') return 'SEAFOAM_ISLANDS_B3F';
  if (name === 'SeafoamIslandsB4F') return 'SEAFOAM_ISLANDS_B4F';
  if (name === 'PokemonMansionB1F') return 'POKEMON_MANSION_B1F';
  return name
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .replace(/([A-Za-z])(\d)/g, '$1_$2')
    .replace(/(\d)([A-Z][a-z])/g, '$1_$2')
    .toUpperCase();
}

function requireRef(rel: string): string {
  const path = resolve(REFS, rel);
  if (!existsSync(path)) {
    throw new Error(`A5b2 ROM suite needs refs/pokeyellow/${rel}. Refusing to skip the source comparison.`);
  }
  return path;
}

function sourceLines(rel: string): string[] {
  return readFileSync(requireRef(rel), 'utf8')
    .split(/\r?\n/)
    .map(line => line.replace(/;.*$/, '').trim())
    .filter(line => line.length > 0);
}

function parseNumber(token: string): number {
  if (/^\$[0-9a-fA-F]+$/.test(token)) return parseInt(token.slice(1), 16);
  if (/^\d+$/.test(token)) return Number(token);
  throw new Error(`unsupported number ${token}`);
}

function evalEqu(expr: string, constValue: number, known: Record<string, number>): number {
  const replaced = expr.trim().replace(/const_value/g, String(constValue)).replace(/[A-Z_][A-Z0-9_]*/g, name => {
    if (!(name in known)) throw new Error(`unsupported EQU ${expr}`);
    return String(known[name]);
  });
  if (/^\$[0-9a-fA-F]+$/.test(replaced)) return parseNumber(replaced);
  const parts = replaced.replace(/\s+/g, '').match(/[+-]?\d+/g);
  if (!parts || parts.join('') !== replaced.replace(/\s+/g, '')) throw new Error(`unsupported EQU ${expr}`);
  return parts.reduce((sum, part) => sum + Number(part), 0);
}

function parseConsts(rel: string): Record<string, number> {
  const known: Record<string, number> = {};
  let value = 0;
  let inc = 1;
  let inDef = false;
  let macro = 0;
  for (const line of sourceLines(rel)) {
    if (/^MACRO\b/.test(line)) { macro++; continue; }
    if (/^ENDM\b/.test(line)) { macro--; continue; }
    if (macro > 0) continue;
    let match: RegExpExecArray | null;
    if ((match = /^const_def(?:\s+(\$?[0-9a-fA-F]+))?(?:\s*,\s*(\$?[0-9a-fA-F]+))?$/.exec(line))) {
      value = match[1] ? parseNumber(match[1]) : 0;
      inc = match[2] ? parseNumber(match[2]) : 1;
      inDef = true;
      continue;
    }
    if ((match = /^const_next\s+(\$?[0-9a-fA-F]+)$/.exec(line))) {
      value = parseNumber(match[1]);
      inDef = true;
      continue;
    }
    if ((match = /^(?:const|map_const)\s+([A-Z0-9_]+)\b/.exec(line))) {
      if (!inDef) throw new Error(`const outside const_def: ${line}`);
      known[match[1]] = value;
      value += inc;
      continue;
    }
    if ((match = /^DEF\s+([A-Z0-9_]+)\s+EQU\s+(.+)$/.exec(line))) {
      known[match[1]] = evalEqu(match[2], value, known);
      continue;
    }
    if (/^end_indoor_group\b/.test(line) || /^ASSERT\b/.test(line)) continue;
    throw new Error(`unsupported constant syntax: ${line}`);
  }
  return known;
}

function labelBody(lines: string[], label: string): string[] {
  const start = lines.findIndex(line => line === `${label}:`);
  if (start < 0) throw new Error(`missing label ${label}`);
  const body: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^[A-Za-z_][\w]*:$/.test(lines[i])) break;
    body.push(lines[i]);
  }
  return body;
}

function resolveToken(token: string, consts: Record<string, number>): number {
  if (token in consts) return consts[token];
  return parseNumber(token);
}

function dbRows(body: string[], width: number, consts: Record<string, number>): number[][] {
  const rows: number[][] = [];
  for (const line of body) {
    if (line.startsWith('table_width ') || line.startsWith('assert_table_length ')) continue;
    const match = /^db\s+(.+)$/.exec(line);
    if (!match) throw new Error(`unsupported sprite-set syntax: ${line}`);
    const args = match[1].split(',').map(part => resolveToken(part.trim(), consts));
    if (args.length !== width) throw new Error(`expected ${width} bytes in: ${line}`);
    rows.push(args);
  }
  return rows;
}

function readerOf(bytes: Uint8Array): BinaryReader {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new BinaryReader(buffer);
}

function loadCommitted(): MapSpriteSetsFile {
  return JSON.parse(readFileSync(DATA_PATH, 'utf8')) as MapSpriteSetsFile;
}

function idsFor(file: MapSpriteSetsFile, names: readonly string[]): number[] {
  return names.map(name => {
    const id = file.pictureIdsBySprite[name];
    if (id === undefined) throw new Error(`missing sprite binding ${name}`);
    return id;
  });
}

function kindOf(file: MapSpriteSetsFile): (id: number) => 'walking' | 'still' {
  return id => {
    const meta = file.pictures[id];
    if (!meta) throw new Error(`malformed picture id ${id}`);
    return meta.kind;
  };
}

describe('A5b2 committed map sprite sets', () => {
  const file = loadCommitted();

  it('keeps the cartridge ids and the current map bridge', () => {
    expect(file.firstIndoorMapId).toBe(0x25);
    expect(file.firstStillPictureId).toBe(0x47);
    expect(file.pikachuPictureId).toBe(0x3d);
    expect(Object.keys(file.mapIds)).toEqual([...CURRENT_MAPS]);
    expect(file.mapIds.Route2).toBe(13);
    expect(file.mapIds.ViridianForest).toBe(51);
    expect(file.mapIds.RedsHouse2F).toBe(38);
    expect(file.pictureIdsBySprite.prof).toBe(3);
    expect(file.pictureIdsBySprite.pikachu).toBe(61);
    expect(file.pictureIdsBySprite.poke_ball).toBe(71);
    expect(file.pictureIdsBySprite.pokedex).toBe(75);
    expect(file.pictureIdsBySprite.gambler_asleep).toBe(82);
    expect(Object.values(file.pictureIdsBySprite)).not.toContain(0x50);
    expect(file.outdoorSetIds).toHaveLength(37);
    expect(file.outdoorSetIds).not.toContain(0xf0);
    expect(Object.keys(file.splitSets).map(Number).sort((a, b) => a - b)).toEqual(
      Object.keys(SPLIT_ROWS).map(Number).sort((a, b) => a - b),
    );
    expect(file.splitSets).toEqual(SPLIT_ROWS);
    expect(file.route20).toEqual({
      splitSetId: 0xf8, xCuts: [43, 55, 62], yCuts: [13, 8], westSetId: 1, eastSetId: 10,
    });
  });

  it('rejects a repeated engine sprite name', () => {
    expect(() => invertSpriteNames({ 1: 'red', 31: 'red' })).toThrow(/duplicate sprite name red/);
  });

  it('classifies every picture id, including aliases that share graphics', () => {
    expect(Object.keys(file.pictures)).toHaveLength(82);
    for (let id = 1; id <= 82; id++) {
      const meta = file.pictures[id];
      const still = id !== file.pikachuPictureId && id >= file.firstStillPictureId;
      expect(meta).toEqual({ kind: still ? 'still' : 'walking', tileCount: still ? 4 : 12 });
    }
    for (const id of [0x1f, 0x32, 0x36]) expect(file.pictures[id].kind).toBe('walking');
    for (const id of [0x4e, 0x4f, 0x50, 0x51, 0x52]) expect(file.pictures[id].kind).toBe('still');
    for (const slots of Object.values(file.spriteSets)) {
      expect(slots).toHaveLength(11);
      expect(slots[0]).toBe(file.pikachuPictureId);
      expect(slots.slice(0, 9).every(id => file.pictures[id].kind === 'walking')).toBe(true);
      expect(slots.slice(9).every(id => file.pictures[id].kind === 'still')).toBe(true);
    }
  });

  it('selects ordinary splits on the map-step coordinate, equality on the second set', () => {
    for (const { mapId, split } of SPLIT_MAPS) {
      const row = SPLIT_ROWS[split];
      expect(file.outdoorSetIds[mapId]).toBe(split);
      const below = row.axis === 'y' ? [0, row.divider - 1] : [row.divider - 1, 0];
      const edge = row.axis === 'y' ? [99, row.divider] : [row.divider, 99];
      expect(selectOutdoor(file, mapId, below[0], below[1])).toBe(row.belowSetId);
      expect(selectOutdoor(file, mapId, edge[0], edge[1])).toBe(row.atOrAboveSetId);
    }
    expect(selectOutdoor(file, 0x0d, 0, 36)).toBe(2);
    expect(selectOutdoor(file, 0x0d, 99, 36)).toBe(2);
    expect(selectOutdoor(file, 0x0d, 0, 37)).toBe(1);
    expect(selectOutdoor(file, 0x0d, 99, 37)).toBe(1);
    expect(file.outdoorSetIds[0x12]).toBe(0xfb);
    expect(selectOutdoor(file, 0x12, 16, 0)).toBe(5);
    expect(selectOutdoor(file, 0x12, 17, 0)).toBe(7);
    expect(file.outdoorSetIds[0x13]).toBe(0xfc);
    expect(selectOutdoor(file, 0x13, 2, 0)).toBe(7);
    expect(selectOutdoor(file, 0x13, 3, 0)).toBe(3);
    for (const mapId of [0x00, 0x01, 0x0c, 0x21]) {
      expect(file.outdoorSetIds[mapId]).toBe(1);
      expect(selectOutdoor(file, mapId, 0, 0)).toBe(1);
      expect(selectOutdoor(file, mapId, 99, 99)).toBe(1);
    }
  });

  it('uses Route 20\'s branch instead of the unused X = 53 row', () => {
    expect(file.outdoorSetIds[0x1f]).toBe(0xf8);
    const cases: [number, number, number][] = [
      [42, 0, 1], [43, 12, 10], [43, 13, 1], [54, 12, 10], [54, 13, 1],
      [55, 7, 10], [55, 8, 1], [61, 7, 10], [61, 8, 1], [62, 0, 10], [53, 20, 1],
    ];
    for (const [x, y, setId] of cases) expect(selectOutdoor(file, 0x1f, x, y)).toBe(setId);
    const unused = file.splitSets[0xf8];
    const linear = 53 < unused.divider ? unused.belowSetId : unused.atOrAboveSetId;
    expect(unused.divider).toBe(53);
    expect(linear).toBe(10);
    expect(selectOutdoor(file, 0x1f, 53, 20)).not.toBe(linear);
  });

  it('splits Route 18 at the Cycling Road and Fuchsia sprite boundary', () => {
    expect(file.outdoorSetIds[0x1d]).toBe(0xf7);
    expect(selectOutdoor(file, 0x1d, 33, 8)).toBe(9);
    expect(selectOutdoor(file, 0x1d, 34, 8)).toBe(10);
    expect(file.spriteSets[9]).not.toEqual(file.spriteSets[10]);
  });

  it('allocates eleven slots and drops pictures past the class capacity', () => {
    const pikachu = file.pikachuPictureId;
    const of = kindOf(file);
    const alloc = (ids: number[]) => allocateSlots(pikachu, of, ids);
    expect(alloc([])).toEqual([pikachu, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(alloc([0, 0x04, 0, 0x47])).toEqual([pikachu, 0x04, 0, 0, 0, 0, 0, 0, 0, 0x47, 0]);
    expect(alloc([0x04, 0x04, 0x47, 0x47])).toEqual([pikachu, 0x04, 0, 0, 0, 0, 0, 0, 0, 0x47, 0]);
    expect(alloc([pikachu, 0x04])).toEqual([pikachu, 0x04, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(alloc([0x47, 0x48, 0x49])).toEqual([pikachu, 0, 0, 0, 0, 0, 0, 0, 0, 0x47, 0x48]);
    expect(alloc([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toEqual([pikachu, 1, 2, 3, 4, 5, 6, 7, 8, 0, 0]);
    expect(alloc([0x01, 0x1f])).toEqual([pikachu, 0x01, 0x1f, 0, 0, 0, 0, 0, 0, 0, 0]);
    const before = alloc([0x04]);
    const after = alloc([0x04, 0x05]);
    expect(before).toEqual([pikachu, 0x04, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(after).toEqual([pikachu, 0x04, 0x05, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(walkingCopies(before)).toBe(2);
    expect(walkingCopies(after)).toBe(3);
    expect(() => alloc([0x99])).toThrow(/malformed picture id 153/);
  });

  it('counts a copy as floor(tiles / 8) + 1 frames', () => {
    expect([4, 8, 12, 16].map(copyFrames)).toEqual([1, 2, 2, 3]);
    expect(copyFrames(8)).not.toBe(Math.ceil(8 / 8));
    expect(copyFrames(16)).not.toBe(Math.ceil(16 / 8));
  });

  it('gives every current map its walking-half count and normal close', () => {
    const of = kindOf(file);
    for (const name of CURRENT_MAPS) {
      const mapId = file.mapIds[name];
      let slots: number[];
      if (mapId < file.firstIndoorMapId) {
        const setId = name === 'Route2' ? selectOutdoor(file, mapId, 0, 36) : selectOutdoor(file, mapId, 0, 0);
        slots = file.spriteSets[setId];
        if (name === 'Route2') {
          expect(walkingCopies(file.spriteSets[selectOutdoor(file, mapId, 0, 37)])).toBe(EXPECTED_W.Route2);
        }
        // C1 checkpoint-01 follow-up: Route 5's south half (divider y=33) is SPRITESET_SAFFRON; C1 checkpoint-02: Route 6's
        // south half (divider y=2) is SPRITESET_VERMILION. Both are nine walking copies.
        if (name === 'Route5') expect(walkingCopies(file.spriteSets[selectOutdoor(file, mapId, 0, 33)])).toBe(9);
        if (name === 'Route6') expect(walkingCopies(file.spriteSets[selectOutdoor(file, mapId, 0, 2)])).toBe(9);
      } else {
        slots = allocateSlots(file.pikachuPictureId, of, idsFor(file, INDOOR_OBJECTS[name]));
      }
      const w = walkingCopies(slots);
      expect(w, name).toBe(EXPECTED_W[name]);
      expect(closeFrames(w), name).toBe(5 + 2 * EXPECTED_W[name]);
      expect(mapCloseFrames(file, name, { x: 0, y: 36 }), name).toBe(5 + 2 * EXPECTED_W[name]);
      if (name === 'Route2') expect(mapCloseFrames(file, name, { x: 0, y: 37 })).toBe(23);
    }
    expect(file.pictures[file.pictureIdsBySprite.poke_ball].kind).toBe('still');
    expect(file.pictures[file.pictureIdsBySprite.pokedex].kind).toBe('still');
    expect(file.pictures[file.pictureIdsBySprite.clipboard].kind).toBe('still');
    const withoutStills = (names: readonly string[]) =>
      names.filter(sprite => file.pictures[file.pictureIdsBySprite[sprite]].kind === 'walking');
    const copies = (names: readonly string[]) =>
      walkingCopies(allocateSlots(file.pikachuPictureId, of, idsFor(file, names)));
    const lab = INDOOR_OBJECTS.OaksLab;
    const house = INDOOR_OBJECTS.ViridianNicknameHouse;
    const blues = INDOOR_OBJECTS.BluesHouse;
    const forest = INDOOR_OBJECTS.ViridianForest;
    expect(copies(lab)).toBe(5);
    expect(copies(withoutStills(lab))).toBe(5);
    expect(copies(blues)).toBe(2);
    expect(copies(withoutStills(blues))).toBe(2);
    expect(copies(forest)).toBe(3);
    expect(copies(withoutStills(forest))).toBe(3);
    expect(copies(house)).toBe(4);
    expect(copies(withoutStills(house))).toBe(4);
    expect(lab.length).toBe(9);
    expect(INDOOR_OBJECTS.BluesHouse.length).toBe(3);
  });

  it('charges bike and Surf closes for the same two 12-tile player copies as walking', () => {
    for (const name of CURRENT_MAPS) {
      const step = { x: 10, y: 10 };
      expect(mapCloseFrames(file, name, step, 1), name).toBe(mapCloseFrames(file, name, step, 0));
      expect(mapCloseFrames(file, name, step, 2), name).toBe(mapCloseFrames(file, name, step, 0));
    }
  });

  it('binds every sprite name used by current map JSON and showNpc', () => {
    const bound = new Set(Object.keys(file.pictureIdsBySprite));
    for (const mapFile of readdirSync(MAPS_DIR)) {
      const map = JSON.parse(readFileSync(resolve(MAPS_DIR, mapFile), 'utf8')) as { npcs?: { sprite: string }[] };
      for (const npc of map.npcs ?? []) expect(bound.has(npc.sprite), `${mapFile} ${npc.sprite}`).toBe(true);
    }
    const shown = new Set<string>();
    for (const story of readdirSync(STORY_DIR).filter(name => name.endsWith('.ts'))) {
      const text = readFileSync(resolve(STORY_DIR, story), 'utf8');
      if (!text.includes('showNpc')) continue;
      for (const match of text.matchAll(/sprite:\s*'([^']+)'/g)) shown.add(match[1]);
    }
    expect([...shown]).toContain('prof');
    for (const name of shown) expect(bound.has(name), name).toBe(true);
  });

  it('mirrors the committed JSON into static/', () => {
    expect(readFileSync(STATIC_PATH).equals(readFileSync(DATA_PATH))).toBe(true);
  });
});

describeRom('A5b2 map sprite sets from the ROM', () => {
  let romBytes: Buffer;
  let extracted: MapSpriteSetsFile;

  beforeAll(() => {
    if (!ROM_PATH) return;
    requireRef('data/maps/sprite_sets.asm');
    requireRef('data/sprites/sprites.asm');
    requireRef('constants/sprite_set_constants.asm');
    requireRef('constants/sprite_constants.asm');
    requireRef('constants/map_constants.asm');
    romBytes = readFileSync(ROM_PATH);
    extracted = extractMapSpriteSets(readerOf(romBytes));
  });

  function romAt(addr: number, length: number): number[] {
    const offset = fileOff(5, addr);
    return [...romBytes.subarray(offset, offset + length)];
  }

  it('matches the referring instructions and the Route 20 branch', () => {
    const branch = [
      0xfe, 0x2b, 0x3e, 0x01, 0xd8, 0x7e, 0xfe, 0x3e, 0x3e, 0x0a, 0xd0, 0x7e, 0xfe, 0x37,
      0x06, 0x08, 0x30, 0x02, 0x06, 0x0d, 0xfa, 0x60, 0xd3, 0xb8, 0x3e, 0x0a, 0xd8, 0x3e, 0x01, 0xc9,
    ];
    expect(romAt(0x41c8, branch.length)).toEqual(branch);
    expect(romAt(0x4196, 3)).toEqual([0x21, 0xe6, 0x41]);
    expect(romAt(0x41a2, 3)).toEqual([0x21, 0x0b, 0x42]);
    expect(romAt(0x404a, 3)).toEqual([0x21, 0x3b, 0x42]);
    expect(romAt(0x4140, 3)).toEqual([0x11, 0xa9, 0x42]);
    expect(romAt(0x402c, 2)).toEqual([0xfe, 0x25]);
    expect(romAt(0x406b, 2)).toEqual([0x3e, 0x3d]);
    expect(romAt(0x40ac, 2)).toEqual([0xfe, 0x3d]);
    expect(romAt(0x40af, 2)).toEqual([0xfe, 0x47]);
    expect(romAt(0x419b, 2)).toEqual([0xfe, 0xf0]);
    expect(romAt(0x419e, 2)).toEqual([0xfe, 0xf8]);
    expect(extracted.firstIndoorMapId).toBe(romAt(0x402c, 2)[1]);
    expect(extracted.pikachuPictureId).toBe(romAt(0x406b, 2)[1]);
    expect(extracted.firstStillPictureId).toBe(romAt(0x40af, 2)[1]);
    expect(extracted.route20.splitSetId).toBe(romAt(0x419e, 2)[1]);
    expect(extracted.route20.xCuts).toEqual([romAt(0x41c8, 2)[1], romAt(0x41d4, 2)[1], romAt(0x41ce, 2)[1]]);
    expect(extracted.route20.yCuts).toEqual([romAt(0x41da, 2)[1], romAt(0x41d6, 2)[1]]);
    expect(extracted.route20.westSetId).toBe(romAt(0x41ca, 2)[1]);
    expect(extracted.route20.eastSetId).toBe(romAt(0x41d0, 2)[1]);
    expect(romAt(0x41e3, 2)[1]).toBe(extracted.route20.westSetId);
    expect(romAt(0x41e0, 2)[1]).toBe(extracted.route20.eastSetId);
  });

  it('matches the three source tables, in declaration order', () => {
    const setConsts = parseConsts('constants/sprite_set_constants.asm');
    const pictureConsts = parseConsts('constants/sprite_constants.asm');
    const consts = { ...setConsts, ...pictureConsts };
    const lines = sourceLines('data/maps/sprite_sets.asm');
    const selectors = dbRows(labelBody(lines, 'MapSpriteSets'), 1, consts).map(row => row[0]);
    const splits = dbRows(labelBody(lines, 'SplitMapSpriteSets'), 4, consts);
    const sets = dbRows(labelBody(lines, 'SpriteSets'), 1, consts).map(row => row[0]);
    expect(setConsts.NUM_SPRITE_SETS).toBe(10);
    expect(setConsts.NUM_SPLIT_SETS).toBe(12);
    expect(setConsts.SPRITE_SET_LENGTH).toBe(11);
    expect(setConsts.FIRST_SPLIT_SET).toBe(0xf1);
    expect(selectors).toHaveLength(37);
    expect(splits).toHaveLength(12);
    expect(sets).toHaveLength(110);
    const setAddr = romAt(0x404a, 3)[1] | (romAt(0x404a, 3)[2] << 8);
    const splitAddr = romAt(0x41a2, 3)[1] | (romAt(0x41a2, 3)[2] << 8);
    const mapAddr = romAt(0x4196, 3)[1] | (romAt(0x4196, 3)[2] << 8);
    expect(romAt(mapAddr, 37)).toEqual(selectors);
    expect(romAt(splitAddr, 48)).toEqual(splits.flat());
    expect(romAt(setAddr, 110)).toEqual(sets);
    expect(extracted.outdoorSetIds).toEqual(selectors);
    for (let id = 1; id <= 10; id++) {
      expect(extracted.spriteSets[id], `set ${id}`).toEqual(sets.slice((id - 1) * 11, id * 11));
    }
    splits.forEach((row, index) => {
      const id = 0xf1 + index;
      expect(extracted.splitSets[id]).toEqual({
        axis: row[0] === setConsts.EAST_WEST ? 'x' : 'y',
        divider: row[1],
        belowSetId: row[2],
        atOrAboveSetId: row[3],
      });
    });
  });

  it('matches every overworld_sprite tile count', () => {
    const body = labelBody(sourceLines('data/sprites/sprites.asm'), 'SpriteSheetPointerTable');
    const counts: number[] = [];
    for (const line of body) {
      if (line.startsWith('table_width ') || line.startsWith('assert_table_length ')) continue;
      const match = /^overworld_sprite\s+\w+\s*,\s*(\d+)$/.exec(line);
      if (!match) throw new Error(`unsupported picture syntax: ${line}`);
      counts.push(Number(match[1]));
    }
    expect(counts).toHaveLength(82);
    const table = romAt(0x4140, 3)[1] | (romAt(0x4140, 3)[2] << 8);
    counts.forEach((tiles, index) => {
      expect(romAt(table + index * 4 + 2, 1)[0]).toBe((tiles * 16) & 0xff);
      expect(extracted.pictures[index + 1].tileCount).toBe(tiles === 12 ? 12 : 4);
    });
  });

  it('binds current map ids and engine names to the source constants', () => {
    const maps = parseConsts('constants/map_constants.asm');
    const pictures = parseConsts('constants/sprite_constants.asm');
    expect(maps.FIRST_INDOOR_MAP).toBe(0x25);
    expect(maps.ROUTE_2).toBe(13);
    expect(maps.VIRIDIAN_FOREST).toBe(51);
    expect(maps.REDS_HOUSE_2F).toBe(38);
    expect(pictures.SPRITE_OAK).toBe(3);
    expect(pictures.SPRITE_PIKACHU).toBe(61);
    expect(pictures.SPRITE_POKE_BALL).toBe(71);
    expect(pictures.SPRITE_POKEDEX).toBe(75);
    expect(pictures.SPRITE_GAMBLER_ASLEEP).toBe(82);
    expect(pictures.NUM_SPRITES).toBe(82);
    expect(pictures.FIRST_STILL_SPRITE).toBe(0x47);
    for (const name of CURRENT_MAPS) {
      expect(extracted.mapIds[name], name).toBe(maps[asmMapConst(name)]);
    }
    expect(Object.keys(extracted.pictureIdsBySprite).sort()).toEqual(Object.keys(ENGINE_SPRITE_CONSTANTS).sort());
    for (const [name, constant] of Object.entries(ENGINE_SPRITE_CONSTANTS)) {
      expect(extracted.pictureIdsBySprite[name], name).toBe(pictures[constant]);
    }
  });

  it('reproduces the current close counts from the source object lists', () => {
    const pictures = parseConsts('constants/sprite_constants.asm');
    const maps = parseConsts('constants/map_constants.asm');
    const sourceKind = (id: number): 'walking' | 'still' => {
      if (id === pictures.SPRITE_PIKACHU) return 'walking';
      if (id >= pictures.FIRST_STILL_SPRITE) return 'still';
      return 'walking';
    };
    for (const name of CURRENT_MAPS) {
      const lines = sourceLines(`data/maps/objects/${name}.asm`);
      const ids = lines.flatMap(line => {
        const match = /^object_event\s+[^,]+,\s*[^,]+,\s*(SPRITE_[A-Z0-9_]+)\b/.exec(line);
        return match ? [pictures[match[1]]] : [];
      });
      const mapId = maps[asmMapConst(name)];
      let w: number;
      if (mapId < maps.FIRST_INDOOR_MAP) {
        const setId = name === 'Route2' ? selectOutdoor(extracted, mapId, 0, 36) : selectOutdoor(extracted, mapId, 0, 0);
        w = walkingCopies(extracted.spriteSets[setId]);
        // These routes happen to have nine objects as well as nine walking copies; allocation still comes from the outdoor set.
        // Note 249: Route21 is the same coincidence (nine objects on the Pallet/Viridian set, nine walking copies).
        // D3 checkpoint-01: Route8 has nine trainer objects, matching its nine walking copies by coincidence.
        // D3 checkpoint-02: Celadon City has nine people, matching its nine walking copies by coincidence; Route16 has seven object events.
        if (name === 'Route3' || name === 'Route24' || name === 'Route21' || name === 'Route8' || name === 'CeladonCity') expect(ids.length).toBe(9);
        else expect(ids.length, name).not.toBe(w);
      } else {
        w = walkingCopies(allocateSlots(pictures.SPRITE_PIKACHU, sourceKind, ids));
        expect(w, name).toBe(walkingCopies(allocateSlots(
          extracted.pikachuPictureId,
          kindOf(extracted),
          ids,
        )));
      }
      expect(w, name).toBe(EXPECTED_W[name]);
      expect(closeFrames(w)).toBe(5 + 2 * w);
    }
    const oakLines = sourceLines('data/maps/objects/OaksLab.asm').filter(line => line.startsWith('object_event '));
    const blueLines = sourceLines('data/maps/objects/BluesHouse.asm').filter(line => line.startsWith('object_event '));
    expect(oakLines).toHaveLength(9);
    expect(blueLines).toHaveLength(3);
    expect(EXPECTED_W.OaksLab).not.toBe(oakLines.length);
    expect(EXPECTED_W.BluesHouse).not.toBe(blueLines.length);
  });

  it('preserves every cartridge object picture before engine filtering', () => {
    const pictures = parseConsts('constants/sprite_constants.asm');
    for (const name of CURRENT_MAPS) {
      const ids = sourceLines(`data/maps/objects/${name}.asm`)
        .filter(line => line.startsWith('object_event '))
        .map(line => pictures[line.split(',')[2].trim()]);
      expect(extracted.mapObjects[name], name).toEqual(ids);
    }
    expect(extracted.mapObjects.Route22).toHaveLength(2); // both rivals
    expect(extracted.mapObjects.OaksLab).toHaveLength(9); // both Oaks
    expect(extracted.mapObjects.BluesHouse).toHaveLength(3); // both Daisies and the Town Map
  });

  it('preserves NPC/sign text IDs from the source object and text-pointer declarations', () => {
    for (const name of CURRENT_MAPS) {
      const textIds: Record<string, number> = {};
      let index = 0;
      for (const line of sourceLines(`scripts/${name}.asm`)) {
        if (line === 'def_text_pointers') index = 0;
        const match = /^dw_const\s+[^,]+,\s*(TEXT_\w+)/.exec(line);
        if (match) textIds[match[1]] = ++index;
      }
      const lines = sourceLines(`data/maps/objects/${name}.asm`);
      const objects = lines.filter(line => line.startsWith('object_event '))
        .map(line => textIds[line.split(',')[5].trim()]);
      const signs = lines.filter(line => line.startsWith('bg_event '))
        .map(line => textIds[line.split(',')[2].trim()]);
      const map = JSON.parse(readFileSync(resolve(MAPS_DIR, `${name}.json`), 'utf8')) as {
        npcs: { textId?: number }[]; signs: { textId?: number }[];
      };
      expect(map.npcs.map(npc => npc.textId), name).toEqual(objects);
      expect(map.signs.map(sign => sign.textId), name).toEqual(signs.slice(0, map.signs.length));
      expect([...map.npcs, ...map.signs].every(object => Number.isInteger(object.textId) && object.textId! > 0), name).toBe(true);
    }
  });

  it('detects an in-memory mutation of middle sprite set 3 against its independent source row', () => {
    const consts = { ...parseConsts('constants/sprite_set_constants.asm'), ...parseConsts('constants/sprite_constants.asm') };
    const sets = dbRows(labelBody(sourceLines('data/maps/sprite_sets.asm'), 'SpriteSets'), 1, consts).map(row => row[0]);
    const copy = Buffer.from(romBytes);
    const at = fileOff(5, 0x423b) + 2 * 11 + 1;
    copy[at] = copy[at] === 4 ? 5 : 4; // valid walking id: schema validation alone cannot catch this
    const mutated = extractMapSpriteSets(readerOf(copy));
    expect(() => expect(mutated.spriteSets[3]).toEqual(sets.slice(22, 33))).toThrow();
  });

  it('equals the committed data and static mirror', () => {
    const data = readFileSync(DATA_PATH);
    expect(JSON.parse(data.toString('utf8'))).toEqual(extracted);
    expect(readFileSync(STATIC_PATH).equals(data)).toBe(true);
  });

  it('rejects a truncated table, a bad axis, a bad reference and a bad size byte', () => {
    expect(() => extractMapSpriteSets(readerOf(romBytes.subarray(0, 0x141e6)))).toThrow(/outside the ROM/);
    const mutate = (offset: number, value: number) => {
      const copy = Buffer.from(romBytes);
      copy[offset] = value;
      return readerOf(copy);
    };
    expect(() => extractMapSpriteSets(mutate(0x1420b, 0x03))).toThrow(/axis byte/);
    expect(() => extractMapSpriteSets(mutate(0x141e6, 0xf0))).toThrow(/selector/);
    expect(() => extractMapSpriteSets(mutate(0x1423c, 0x00))).toThrow(/picture id/);
    expect(() => extractMapSpriteSets(mutate(0x142ab, 0x80))).toThrow(/tiles/);
  });
});
