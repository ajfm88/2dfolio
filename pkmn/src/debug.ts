import { GB_WIDTH, GB_HEIGHT, TILE_SIZE } from './core';
import { getCtx, getScale, resizeCanvas } from './renderer';
import type { GameMap } from './overworld/map';
import type { Player } from './overworld/player';
import type { Npc } from './overworld/npc';
import { A, type BattleState } from './battle/battle_state';
import { debugBattleMon, debugBattleInfo, debugEnemyMoves, type DebugBattleMon } from './debug_battle_view';
import type { BattlePokemon, BattleMove, StatusCondition } from './battle/types';
import { type Bag, getAllItemIds, getItemName } from './items';
import { getPikachuHappiness, getPikachuMood, restorePikachuHappiness } from './overworld';
import { createPokemon, getAllSpeciesNames, getAllLoadedMoveIds, getMove } from './battle/data';
import { getPlayerId, getPlayerName } from './core/player_state';
import { totalExpForLevel, expToNextLevel, initExperience } from './battle/experience';
import { markOwned } from './pokedex_state';
import { hasFlag, setFlag, clearFlag, setMapScript, isSafariStepsFrozen, setSafariStepsFrozen } from './events';
import { TOGGLE, hideObject, showObject } from './overworld/toggleable_objects';
import { BADGE_FLAGS } from './menus';
import { VIRIDIAN_CITY, ViridianScript } from './story/viridian_city';

let enabled = false;
let noEncounters = false;
let noClip = false;

export function isNoEncounters(): boolean { return noEncounters; }
export function isNoClip(): boolean { return noClip; }

// ──────── Debug Warp ────────

interface DebugWarpRequest {
  map: string;
  warpId: number;
  stepPos?: { x: number; y: number };
}

let pendingWarp: DebugWarpRequest | null = null;

/** Consume a pending debug warp request. Called by main.ts each frame. */
export function consumeDebugWarp(): DebugWarpRequest | null {
  const warp = pendingWarp;
  pendingWarp = null;
  return warp;
}

// Fly destinations from assembly FlyWarpDataPtr (data/maps/special_warps.asm)
// + key indoor locations. Only maps that exist in pokemon-yellow-typescript/data/maps/.
const WARP_DESTINATIONS: { label: string; map: string; warpId: number; stepPos?: { x: number; y: number } }[] = [
  // Fly destinations (outdoor — use assembly fly coordinates in step units)
  { label: 'Pallet Town',    map: 'PalletTown',    warpId: 0, stepPos: { x: 5, y: 6 } },
  { label: 'Viridian City',  map: 'ViridianCity',  warpId: 0, stepPos: { x: 23, y: 26 } },
  { label: 'Viridian Gym', map: 'ViridianGym', warpId: 0 },
  { label: 'Pewter City',    map: 'PewterCity',    warpId: 0, stepPos: { x: 13, y: 26 } },
  { label: 'Cerulean City',  map: 'CeruleanCity',  warpId: 0, stepPos: { x: 19, y: 18 } },
  { label: 'Vermilion City', map: 'VermilionCity', warpId: 0, stepPos: { x: 11, y: 4 } },
  { label: 'Vermilion ticket square', map: 'VermilionCity', warpId: 0, stepPos: { x: 18, y: 29 } },
  { label: 'Vermilion Dock', map: 'VermilionDock', warpId: 1, stepPos: { x: 14, y: 4 } },
  { label: 'S.S. Anne 1F', map: 'SSAnne1F', warpId: 1 },
  { label: 'S.S. Anne 2F', map: 'SSAnne2F', warpId: 6 },
  { label: 'S.S. Anne Captain room', map: 'SSAnneCaptainsRoom', warpId: 0 },
  { label: 'S.S. Anne 2F cabins', map: 'SSAnne2FRooms', warpId: 0 },
  { label: 'S.S. Anne 3F', map: 'SSAnne3F', warpId: 0 },
  { label: 'S.S. Anne Bow', map: 'SSAnneBow', warpId: 0 },
  { label: 'S.S. Anne 1F cabins', map: 'SSAnne1FRooms', warpId: 0 },
  { label: 'S.S. Anne B1F', map: 'SSAnneB1F', warpId: 5 },
  { label: 'S.S. Anne B1F cabins', map: 'SSAnneB1FRooms', warpId: 0 },
  { label: 'S.S. Anne Kitchen', map: 'SSAnneKitchen', warpId: 0 },
  { label: 'Pokémon Fan Club', map: 'PokemonFanClub', warpId: 0, stepPos: { x: 2, y: 6 } },
  { label: 'Safari Zone Gate', map: 'SafariZoneGate', warpId: 0 },
  { label: 'Safari Zone Center', map: 'SafariZoneCenter', warpId: 0 },
  { label: 'Safari Zone East', map: 'SafariZoneEast', warpId: 0 },
  { label: 'Safari Zone North', map: 'SafariZoneNorth', warpId: 0 },
  { label: 'Safari Zone West', map: 'SafariZoneWest', warpId: 0 },
  { label: 'Safari Zone Center Rest House', map: 'SafariZoneCenterRestHouse', warpId: 0 },
  { label: 'Safari Zone Secret House', map: 'SafariZoneSecretHouse', warpId: 0 },
  { label: 'Safari Zone West Rest House', map: 'SafariZoneWestRestHouse', warpId: 0 },
  { label: 'Safari Zone East Rest House', map: 'SafariZoneEastRestHouse', warpId: 0 },
  { label: 'Safari Zone North Rest House', map: 'SafariZoneNorthRestHouse', warpId: 0 },
  { label: 'Pokémon Tower 1F', map: 'PokemonTower1F', warpId: 0 },
  { label: 'Pokémon Tower 2F', map: 'PokemonTower2F', warpId: 1 },
  { label: 'Pokémon Tower 3F', map: 'PokemonTower3F', warpId: 1 },
  { label: 'Pokémon Tower 4F', map: 'PokemonTower4F', warpId: 1 },
  { label: 'Pokémon Tower 5F', map: 'PokemonTower5F', warpId: 0 },
  { label: 'Pokémon Tower 6F', map: 'PokemonTower6F', warpId: 0 },
  { label: 'Pokémon Tower 7F', map: 'PokemonTower7F', warpId: 0 },
  { label: 'Silph Co 1F', map: 'SilphCo1F', warpId: 0 },
  { label: 'Silph Co 2F', map: 'SilphCo2F', warpId: 0 },
  { label: 'Silph Co 3F', map: 'SilphCo3F', warpId: 0 },
  { label: 'Silph Co 4F', map: 'SilphCo4F', warpId: 0 },
  { label: 'Silph Co 5F', map: 'SilphCo5F', warpId: 0 },
  { label: 'Silph Co 6F', map: 'SilphCo6F', warpId: 0 },
  { label: 'Silph Co 7F', map: 'SilphCo7F', warpId: 0 },
  { label: 'Silph Co 8F', map: 'SilphCo8F', warpId: 0 },
  { label: 'Silph Co 9F', map: 'SilphCo9F', warpId: 0 },
  { label: 'Silph Co 10F', map: 'SilphCo10F', warpId: 0 },
  { label: 'Silph Co 11F', map: 'SilphCo11F', warpId: 0 },
  { label: 'Silph Co elevator', map: 'SilphCoElevator', warpId: 0 },
  // Routes
  { label: 'Route 1',        map: 'Route1',        warpId: 0, stepPos: { x: 5, y: 17 } },
  { label: 'Route 3', map: 'Route3', warpId: 0, stepPos: { x: 4, y: 9 } },
  { label: 'Route 4 (west)', map: 'Route4', warpId: 0, stepPos: { x: 11, y: 6 } },
  { label: 'Route 4 (east)', map: 'Route4', warpId: 0, stepPos: { x: 24, y: 6 } },
  { label: 'Route 9 (west)', map: 'Route9', warpId: 0, stepPos: { x: 2, y: 10 } },
  { label: 'Route 10 (north)', map: 'Route10', warpId: 0, stepPos: { x: 11, y: 3 } },
  { label: 'Route 10 (south)', map: 'Route10', warpId: 0, stepPos: { x: 9, y: 68 } },
  { label: 'Route 16 (Snorlax)', map: 'Route16', warpId: 0, stepPos: { x: 27, y: 10 } },
  { label: 'Route 17 (Cycling Road)', map: 'Route17', warpId: 0, stepPos: { x: 4, y: 0 } },
  { label: 'Route 18 (Cycling Road west)', map: 'Route18', warpId: 0, stepPos: { x: 10, y: 8 } },
  { label: 'Route 18 (Fuchsia east)', map: 'Route18', warpId: 0, stepPos: { x: 45, y: 8 } },
  { label: 'Route 19 (beach)', map: 'Route19', warpId: 0, stepPos: { x: 8, y: 10 } },
  { label: 'Route 20 (Seafoam west door)', map: 'Route20', warpId: 0, stepPos: { x: 48, y: 6 } },
  { label: 'Cinnabar Island', map: 'CinnabarIsland', warpId: 3 },
  { label: 'Cinnabar Pokecenter', map: 'CinnabarPokecenter', warpId: 0 },
  { label: 'Cinnabar Mart', map: 'CinnabarMart', warpId: 0 },
  { label: 'Cinnabar Lab', map: 'CinnabarLab', warpId: 0 },
  { label: 'Cinnabar Lab Trade Room', map: 'CinnabarLabTradeRoom', warpId: 0 },
  { label: 'Cinnabar Lab Metronome Room', map: 'CinnabarLabMetronomeRoom', warpId: 0 },
  { label: 'Cinnabar Lab Fossil Room', map: 'CinnabarLabFossilRoom', warpId: 0 },
  { label: 'Pokemon Mansion 1F', map: 'PokemonMansion1F', warpId: 1 },
  { label: 'Pokemon Mansion 2F', map: 'PokemonMansion2F', warpId: 0 },
  { label: 'Pokemon Mansion 3F', map: 'PokemonMansion3F', warpId: 1 },
  { label: 'Pokemon Mansion B1F', map: 'PokemonMansionB1F', warpId: 0 },
  { label: 'Cinnabar Gym', map: 'CinnabarGym', warpId: 0 },
  { label: 'Route 18 Gate 1F', map: 'Route18Gate1F', warpId: 0 },
  { label: 'Route 18 Gate 2F', map: 'Route18Gate2F', warpId: 0 },
  { label: 'Route 16 Gate 1F', map: 'Route16Gate1F', warpId: 0 },
  { label: 'Route 16 Gate 2F', map: 'Route16Gate2F', warpId: 0 },
  { label: 'Route 16 Fly House', map: 'Route16FlyHouse', warpId: 0 },
  { label: 'Route 12 (gate)', map: 'Route12', warpId: 0, stepPos: { x: 10, y: 21 } },
  { label: 'Route 11 (gate west)', map: 'Route11', warpId: 0, stepPos: { x: 46, y: 8 } },
  { label: "Route 11 (Diglett's Cave)", map: 'Route11', warpId: 0, stepPos: { x: 5, y: 5 } },
  { label: 'Route 11 Gate 1F', map: 'Route11Gate1F', warpId: 0 },
  { label: 'Route 11 Gate 2F', map: 'Route11Gate2F', warpId: 0 },
  { label: 'Route 12 (Snorlax)', map: 'Route12', warpId: 0, stepPos: { x: 9, y: 62 } },
  { label: 'Route 12 Gate 1F', map: 'Route12Gate1F', warpId: 0 },
  { label: 'Route 12 Gate 2F', map: 'Route12Gate2F', warpId: 0 },
  { label: 'Route 12 Super Rod House', map: 'Route12SuperRodHouse', warpId: 0 },
  { label: 'Route 13', map: 'Route13', warpId: 0, stepPos: { x: 50, y: 4 } },
  { label: 'Route 14', map: 'Route14', warpId: 0, stepPos: { x: 10, y: 40 } },
  { label: 'Route 15', map: 'Route15', warpId: 0, stepPos: { x: 30, y: 4 } },
  { label: 'Route 15 Gate 1F', map: 'Route15Gate1F', warpId: 0 },
  { label: 'Route 15 Gate 2F', map: 'Route15Gate2F', warpId: 0 },
  { label: 'Fuchsia City (Route 15)', map: 'FuchsiaCity', warpId: 0, stepPos: { x: 36, y: 18 } },
  { label: 'Fuchsia Mart', map: 'FuchsiaMart', warpId: 0 },
  { label: "Fuchsia Bill's Grandpa's House", map: 'FuchsiaBillsGrandpasHouse', warpId: 0 },
  { label: 'Fuchsia Pokecenter', map: 'FuchsiaPokecenter', warpId: 0 },
  { label: 'Fuchsia Meeting Room', map: 'FuchsiaMeetingRoom', warpId: 0 },
  { label: 'Fuchsia Good Rod House', map: 'FuchsiaGoodRodHouse', warpId: 0 },
  { label: "Warden's House", map: 'WardensHouse', warpId: 0 },
  { label: 'Saffron City', map: 'SaffronCity', warpId: 0, stepPos: { x: 9, y: 30 } },
  { label: 'Saffron Pokecenter', map: 'SaffronPokecenter', warpId: 0 },
  { label: 'Saffron Mart', map: 'SaffronMart', warpId: 0 },
  { label: 'Saffron Pidgey House', map: 'SaffronPidgeyHouse', warpId: 0 },
  { label: "Mr. Psychic's House", map: 'MrPsychicsHouse', warpId: 0 },
  { label: "Copycat's House 1F", map: 'CopycatsHouse1F', warpId: 0 },
  { label: "Copycat's House 2F", map: 'CopycatsHouse2F', warpId: 0 },
  { label: 'Fighting Dojo', map: 'FightingDojo', warpId: 0 },
  { label: 'Saffron Gym', map: 'SaffronGym', warpId: 0 },
  { label: 'Route 5 (north)', map: 'Route5', warpId: 0, stepPos: { x: 10, y: 2 } },
  { label: 'Route 5 Gate', map: 'Route5Gate', warpId: 0 },
  { label: 'Underground Path (Route 5)', map: 'UndergroundPathRoute5', warpId: 0 },
  // (10,2) is solid (the gate's north wall); (10,8) is the open step under the gate's south door (10,7).
  { label: 'Route 6 (north)', map: 'Route6', warpId: 0, stepPos: { x: 10, y: 8 } },
  { label: 'Route 6 (south)', map: 'Route6', warpId: 0, stepPos: { x: 10, y: 16 } },
  { label: 'Route 6 Gate', map: 'Route6Gate', warpId: 0 },
  { label: 'Underground Path (Route 6)', map: 'UndergroundPathRoute6', warpId: 0 },
  { label: 'Underground Path (north end)', map: 'UndergroundPathNorthSouth', warpId: 0 },
  { label: 'Underground Path (south end)', map: 'UndergroundPathNorthSouth', warpId: 1 },
  { label: 'Route 8 (Lavender end)', map: 'Route8', warpId: 0, stepPos: { x: 58, y: 8 } },
  { label: 'Route 7', map: 'Route7', warpId: 0, stepPos: { x: 10, y: 8 } },
  { label: 'Celadon City', map: 'CeladonCity', warpId: 0, stepPos: { x: 41, y: 10 } },
  { label: 'Game Corner (front door)', map: 'GameCorner', warpId: 0 },
  { label: 'Rocket Hideout B1F', map: 'RocketHideoutB1F', warpId: 1 },
  { label: 'Rocket Hideout B4F', map: 'RocketHideoutB4F', warpId: 0 },
  { label: 'Rocket Hideout Elevator', map: 'RocketHideoutElevator', warpId: 0 },
  // Elevator lobby arrival (25,15): one step up starts Jessie & James. Giovanni's left side (24,3).
  { label: 'Rocket Hideout B4F (elevator lobby)', map: 'RocketHideoutB4F', warpId: 2 },
  { label: 'Rocket Hideout B4F (Giovanni)', map: 'RocketHideoutB4F', warpId: 2, stepPos: { x: 24, y: 3 } },
  { label: 'Rocket Hideout B2F', map: 'RocketHideoutB2F', warpId: 1, stepPos: { x: 11, y: 24 } },
  { label: 'Rocket Hideout B3F', map: 'RocketHideoutB3F', warpId: 0, stepPos: { x: 6, y: 12 } },
  { label: 'Game Corner Prize Room', map: 'GameCornerPrizeRoom', warpId: 0 },
  { label: 'Celadon Gym', map: 'CeladonGym', warpId: 0 },
  { label: 'Route 7 Gate', map: 'Route7Gate', warpId: 0 },
  { label: 'Route 8 Gate', map: 'Route8Gate', warpId: 0 },
  { label: 'Underground Path (Route 7)', map: 'UndergroundPathRoute7', warpId: 0 },
  { label: 'Underground Path (Route 8)', map: 'UndergroundPathRoute8', warpId: 0 },
  { label: 'Underground Path (Route 7 end)', map: 'UndergroundPathWestEast', warpId: 0 },
  { label: 'Underground Path (Route 8 end)', map: 'UndergroundPathWestEast', warpId: 1 },
  { label: 'Route 24', map: 'Route24', warpId: 0, stepPos: { x: 10, y: 34 } },
  { label: 'Route 25', map: 'Route25', warpId: 0, stepPos: { x: 4, y: 4 } },
  { label: 'Route 22',       map: 'Route22',       warpId: 0, stepPos: { x: 17, y: 4 } },
  { label: 'Route 22 Gate',  map: 'Route22Gate',   warpId: 0 },
  { label: 'Route 23',       map: 'Route23',       warpId: 0 },
  { label: 'Indigo Plateau', map: 'IndigoPlateau', warpId: 0, stepPos: { x: 9, y: 6 } },
  { label: 'Indigo Plateau Lobby', map: 'IndigoPlateauLobby', warpId: 0 },
  { label: 'Victory Road 1F', map: 'VictoryRoad1F', warpId: 0 },
  { label: 'Victory Road 2F', map: 'VictoryRoad2F', warpId: 0 },
  { label: 'Victory Road 3F', map: 'VictoryRoad3F', warpId: 0 },
  // Indoor (warp 0 = entrance door, auto-steps in)
  { label: "Lab",                  map: 'OaksLab',              warpId: 0 },
  { label: "House 1",             map: 'RedsHouse1F',          warpId: 0 },
  { label: "House 2",             map: 'BluesHouse',           warpId: 0 },
  { label: 'Viridian Pokecenter', map: 'ViridianPokecenter',   warpId: 0 },
  { label: 'Viridian Mart',       map: 'ViridianMart',         warpId: 0 },
  { label: 'Pewter Nidoran House', map: 'PewterNidoranHouse', warpId: 0 },
  { label: 'Pewter Mart',         map: 'PewterMart',           warpId: 0 },
  { label: 'Pewter Speech House', map: 'PewterSpeechHouse',    warpId: 0 },
  { label: 'Pewter Pokecenter',   map: 'PewterPokecenter',     warpId: 0 },
  { label: 'Mt. Moon Pokecenter', map: 'MtMoonPokecenter', warpId: 0 },
  { label: 'Cerulean Pokecenter', map: 'CeruleanPokecenter', warpId: 0 },
  { label: 'Celadon Pokecenter', map: 'CeladonPokecenter', warpId: 0 },
  { label: 'Celadon Diner', map: 'CeladonDiner', warpId: 0 },
  { label: 'Celadon Chief House', map: 'CeladonChiefHouse', warpId: 0 },
  { label: 'Celadon Hotel', map: 'CeladonHotel', warpId: 0 },
  { label: 'Celadon Mansion 1F', map: 'CeladonMansion1F', warpId: 0 },
  { label: 'Celadon Mansion 2F', map: 'CeladonMansion2F', warpId: 0 },
  { label: 'Celadon Mansion 3F', map: 'CeladonMansion3F', warpId: 0 },
  { label: 'Celadon Mansion Roof', map: 'CeladonMansionRoof', warpId: 0 },
  { label: 'Celadon Mansion Roof House', map: 'CeladonMansionRoofHouse', warpId: 0 },
  { label: 'Celadon Dept Store 1F', map: 'CeladonMart1F', warpId: 0 },
  { label: 'Celadon Dept Store 2F', map: 'CeladonMart2F', warpId: 0 },
  { label: 'Celadon Dept Store 3F', map: 'CeladonMart3F', warpId: 0 },
  { label: 'Celadon Dept Store 4F', map: 'CeladonMart4F', warpId: 0 },
  { label: 'Celadon Dept Store 5F', map: 'CeladonMart5F', warpId: 0 },
  { label: 'Celadon Dept Store Roof', map: 'CeladonMartRoof', warpId: 0 },
  { label: 'Celadon Dept Store Elevator', map: 'CeladonMartElevator', warpId: 0 },
  { label: 'Rock Tunnel Pokecenter', map: 'RockTunnelPokecenter', warpId: 0 },
  { label: 'Rock Tunnel 1F', map: 'RockTunnel1F', warpId: 0 },
  { label: 'Rock Tunnel B1F', map: 'RockTunnelB1F', warpId: 0 },
  // H1 checkpoint-02a: the five Seafoam Islands floors.
  { label: 'Seafoam Islands 1F', map: 'SeafoamIslands1F', warpId: 0 },
  { label: 'Seafoam Islands B1F', map: 'SeafoamIslandsB1F', warpId: 1 },
  { label: 'Seafoam Islands B2F', map: 'SeafoamIslandsB2F', warpId: 1 },
  { label: 'Seafoam Islands B3F', map: 'SeafoamIslandsB3F', warpId: 0 },
  { label: 'Seafoam Islands B4F', map: 'SeafoamIslandsB4F', warpId: 2 },
  { label: 'Lavender Town', map: 'LavenderTown', warpId: 0 },
  { label: 'Lavender Pokecenter', map: 'LavenderPokecenter', warpId: 0 },
  { label: 'Lavender Mart', map: 'LavenderMart', warpId: 0 },
  { label: 'Mr. Fuji\'s House', map: 'MrFujisHouse', warpId: 0 },
  { label: 'Lavender Cubone House', map: 'LavenderCuboneHouse', warpId: 0 },
  { label: 'Name Rater\'s House', map: 'NameRatersHouse', warpId: 0 },
  { label: 'Cerulean Mart', map: 'CeruleanMart', warpId: 0 },
  { label: 'Vermilion Pokecenter', map: 'VermilionPokecenter', warpId: 0 },
  { label: 'Vermilion Mart', map: 'VermilionMart', warpId: 0 },
  { label: 'Vermilion Pidgey house', map: 'VermilionPidgeyHouse', warpId: 0 },
  { label: 'Vermilion Old Rod house', map: 'VermilionOldRodHouse', warpId: 0 },
  { label: 'Vermilion trade house', map: 'VermilionTradeHouse', warpId: 0 },
  { label: 'Cerulean Trashed House', map: 'CeruleanTrashedHouse', warpId: 0 },
  { label: "Bill's House", map: 'BillsHouse', warpId: 0, stepPos: { x: 2, y: 6 } },
  { label: 'Cerulean Badge House', map: 'CeruleanBadgeHouse', warpId: 1 },
  { label: 'Melanie\'s House', map: 'CeruleanMelaniesHouse', warpId: 0 },
  { label: 'Summer Beach House', map: 'SummerBeachHouse', warpId: 0 },
  { label: 'Bike Shop', map: 'BikeShop', warpId: 0 },
  { label: 'Mt. Moon 1F', map: 'MtMoon1F', warpId: 0 },
  { label: 'Mt. Moon B1F exit', map: 'MtMoonB1F', warpId: 7 },
  { label: 'Mt. Moon B2F', map: 'MtMoonB2F', warpId: 0 },
  { label: 'Pewter Gym',          map: 'PewterGym',            warpId: 0 },
  { label: 'Cerulean Gym',        map: 'CeruleanGym',          warpId: 0 },
  { label: 'Vermilion Gym',       map: 'VermilionGym',         warpId: 0 },
  { label: 'Museum 1F',           map: 'Museum1F',             warpId: 0 },
  { label: 'Museum 2F',           map: 'Museum2F',             warpId: 0 },
  // Route 2 + Viridian Forest
  { label: 'Route 2',             map: 'Route2',               warpId: 5 },  // at the Forest South Gate door
  { label: 'Route 2 (north)',     map: 'Route2',               warpId: 1 },  // at the Forest North Gate exit
  { label: 'Viridian Forest',     map: 'ViridianForest',       warpId: 3 },  // south entrance
  { label: 'Forest South Gate',   map: 'ViridianForestSouthGate', warpId: 2 },
  { label: 'Forest North Gate',   map: 'ViridianForestNorthGate', warpId: 2 },
  { label: 'Route 2 Gate',        map: 'Route2Gate',           warpId: 2 },
  { label: 'Route 2 Trade House', map: 'Route2TradeHouse',     warpId: 0 },
  { label: "Diglett's Cave entrance", map: 'DiglettsCaveRoute2', warpId: 0 },
  { label: "Diglett's Cave", map: 'DiglettsCave', warpId: 0 },
  { label: "Diglett's Cave (Route 11 entrance)", map: 'DiglettsCaveRoute11', warpId: 2 },
];

// Toggle with backtick
window.addEventListener('keydown', (e) => {
  if (e.key === '`') {
    enabled = !enabled;
    e.preventDefault();
    console.log(`Debug mode: ${enabled ? 'ON' : 'OFF'}`);
    updatePanelVisibility();
  }
});

export function isDebugEnabled(): boolean { return enabled; }

// ──────── Canvas overlay (overworld) ────────

export function renderDebugOverlay(
  cameraX: number, cameraY: number,
  player: Player, npcs: Npc[], gameMap: GameMap,
): void {
  if (!enabled) return;

  const ctx = getCtx();
  const s = getScale();

  const startTX = Math.floor(cameraX / TILE_SIZE);
  const startTY = Math.floor(cameraY / TILE_SIZE);
  const endTX = startTX + Math.ceil(GB_WIDTH / TILE_SIZE) + 1;
  const endTY = startTY + Math.ceil(GB_HEIGHT / TILE_SIZE) + 1;

  ctx.save();

  // Draw tile grid lines
  ctx.strokeStyle = 'rgba(255, 0, 0, 0.15)';
  ctx.lineWidth = 1;
  for (let ty = startTY; ty <= endTY; ty++) {
    const screenY = (ty * TILE_SIZE - cameraY) * s;
    ctx.beginPath();
    ctx.moveTo(0, screenY);
    ctx.lineTo(GB_WIDTH * s, screenY);
    ctx.stroke();
  }
  for (let tx = startTX; tx <= endTX; tx++) {
    const screenX = (tx * TILE_SIZE - cameraX) * s;
    ctx.beginPath();
    ctx.moveTo(screenX, 0);
    ctx.lineTo(screenX, GB_HEIGHT * s);
    ctx.stroke();
  }

  // Draw 16px step grid (2-tile blocks) with coordinates
  ctx.font = `${Math.max(8, s * 5)}px monospace`;
  for (let sy = Math.floor(startTY / 2); sy <= Math.ceil(endTY / 2); sy++) {
    for (let sx = Math.floor(startTX / 2); sx <= Math.ceil(endTX / 2); sx++) {
      const px = sx * 2 * TILE_SIZE;
      const py = sy * 2 * TILE_SIZE;
      const screenX = (px - cameraX) * s;
      const screenY = (py - cameraY) * s;

      ctx.strokeStyle = 'rgba(0, 100, 255, 0.3)';
      ctx.lineWidth = 2;
      ctx.strokeRect(screenX, screenY, 16 * s, 16 * s);

      const walkable = gameMap.isWalkable(sx * 2, sy * 2);
      if (!walkable) {
        ctx.fillStyle = 'rgba(255, 0, 0, 0.2)';
        ctx.fillRect(screenX, screenY, 16 * s, 16 * s);
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillText(`${sx},${sy}`, screenX + 1 * s, screenY + 6 * s);
    }
  }

  // Highlight player position
  const pScreenX = (player.x - cameraX) * s;
  const pScreenY = (player.y - cameraY) * s;
  ctx.strokeStyle = 'rgba(0, 255, 0, 0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pScreenX, pScreenY, 16 * s, 16 * s);

  // Highlight NPC positions
  for (const npc of npcs) {
    const nScreenX = (npc.x - cameraX) * s;
    const nScreenY = (npc.y - cameraY) * s;
    ctx.strokeStyle = 'rgba(255, 255, 0, 0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(nScreenX, nScreenY, 16 * s, 16 * s);

    ctx.fillStyle = 'rgba(255, 255, 0, 0.9)';
    ctx.fillText(npc.data.id, nScreenX + 1 * s, nScreenY - 1 * s);
  }

  ctx.restore();
}

// ──────── HTML Debug Panel ────────

let panel: HTMLDivElement | null = null;
let currentBattle: BattleState | null = null;
let currentForeground = 'battle';
let currentBag: Bag | null = null;
let currentPlayer: Player | null = null;
let currentMap: GameMap | null = null;
let currentParty: BattlePokemon[] | null = null;
let needsRebuild = true;

const STATUS_OPTIONS: (StatusCondition)[] = [null, 'PSN', 'BRN', 'FRZ', 'PAR', 'SLP'];
const STAGE_STATS = ['attack', 'defense', 'speed', 'special', 'accuracy', 'evasion'] as const;

// Stored references for live refresh (avoid full DOM rebuild every frame)
interface LiveRefs {
  header: HTMLElement;
  hpLabel: HTMLElement;
  hpInput: HTMLInputElement;
  expLabel: HTMLElement;
  statsLabel: HTMLElement;
  statusBtns: { status: StatusCondition; btn: HTMLButtonElement }[];
  stageLabels: { stat: typeof STAGE_STATS[number]; el: HTMLElement }[];
}
let playerRefs: LiveRefs | null = null;
let enemyRefs: LiveRefs | null = null;
let partyRefs: LiveRefs | null = null;
let bagListEl: HTMLElement | null = null;
let battleInfoEl: HTMLElement | null = null;
let pikaHappinessInput: HTMLInputElement | null = null;
let pikaMoodInput: HTMLInputElement | null = null;
let pikaHappinessLabel: HTMLElement | null = null;
let pikaMoodLabel: HTMLElement | null = null;
let overworldInfoEl: HTMLElement | null = null;
let skipIntroRow: HTMLElement | null = null;

function createPanel(): HTMLDivElement {
  const div = document.createElement('div');
  div.id = 'debug-panel';
  div.style.cssText = `
    position: fixed; right: 0; top: 0; bottom: 0; width: 280px;
    background: #1a1a2e; color: #eee; font: 12px monospace;
    padding: 10px; overflow-y: auto; z-index: 1000;
    border-left: 2px solid #444; display: none;
    user-select: text;
  `;
  // Prevent keyboard events from reaching the game
  div.addEventListener('keydown', (e) => e.stopPropagation());
  div.addEventListener('keyup', (e) => e.stopPropagation());
  document.body.appendChild(div);
  return div;
}

function updatePanelVisibility(): void {
  if (!panel) panel = createPanel();
  panel.style.display = enabled ? 'block' : 'none';
  if (enabled) needsRebuild = true; // rebuild when toggled on
  // Re-fit the canvas to the available space (minus debug panel if open)
  resizeCanvas();
}

/** Call from main.ts each frame to keep panel in sync with battle state. */
export function updateDebugPanel(battle: BattleState | null, bag: Bag | null, player?: Player, map?: GameMap, party?: BattlePokemon[], foreground = 'battle'): void {
  if (!enabled) return;
  if (!panel) panel = createPanel();

  const playerReady = !!battle?.wBattleMonSpecies && !!battle.mem[A.wBattleMonNick];
  const enemyReady = !!battle?.wEnemyMonSpecies && !!battle.mem[A.wEnemyMonNick];
  if (battle !== currentBattle || !!playerRefs !== playerReady || !!enemyRefs !== enemyReady) needsRebuild = true;
  currentBattle = battle;
  currentForeground = foreground;
  currentBag = bag;
  currentPlayer = player ?? null;
  currentMap = map ?? null;
  currentParty = party ?? null;

  if (needsRebuild) {
    needsRebuild = false;
    rebuildPanel();
  }

  refreshPanel();
}

function rebuildPanel(): void {
  if (!panel) return;
  panel.innerHTML = '';
  playerRefs = null;
  enemyRefs = null;
  bagListEl = null;

  const title = el('div', `<b>DEBUG PANEL</b> <span style="color:#888">(~ to hide)</span>`);
  title.style.marginBottom = '8px';
  panel.appendChild(title);

  // No encounters toggle
  const encRow = row();
  const encBtn = btn(noEncounters ? 'Encounters: OFF' : 'Encounters: ON', () => {
    noEncounters = !noEncounters;
    encBtn.textContent = noEncounters ? 'Encounters: OFF' : 'Encounters: ON';
    encBtn.style.background = noEncounters ? '#833' : '#383';
  });
  encBtn.style.background = noEncounters ? '#833' : '#383';
  encBtn.style.padding = '4px 8px';
  encRow.appendChild(encBtn);
  panel.appendChild(encRow);

  // No-clip toggle (walk through walls and NPCs)
  const clipRow = row();
  const clipBtn = btn(noClip ? 'No-Clip: ON' : 'No-Clip: OFF', () => {
    noClip = !noClip;
    clipBtn.textContent = noClip ? 'No-Clip: ON' : 'No-Clip: OFF';
    clipBtn.style.background = noClip ? '#383' : '#833';
  });
  clipBtn.style.background = noClip ? '#383' : '#833';
  clipBtn.style.padding = '4px 8px';
  clipRow.appendChild(clipBtn);
  panel.appendChild(clipRow);

  // Safari Zone step limit toggle (the ball count still ends the game)
  const safariRow = row();
  const safariBtn = btn(isSafariStepsFrozen() ? 'Safari step limit: OFF' : 'Safari step limit: ON', () => {
    setSafariStepsFrozen(!isSafariStepsFrozen());
    safariBtn.textContent = isSafariStepsFrozen() ? 'Safari step limit: OFF' : 'Safari step limit: ON';
    safariBtn.style.background = isSafariStepsFrozen() ? '#833' : '#383';
  });
  safariBtn.style.background = isSafariStepsFrozen() ? '#833' : '#383';
  safariBtn.style.padding = '4px 8px';
  safariRow.appendChild(safariBtn);
  panel.appendChild(safariRow);

  // Warp to location
  const warpRow = row();
  const warpSelect = document.createElement('select');
  warpSelect.style.cssText = 'flex: 1; background: #222; color: #eee; border: 1px solid #555; border-radius: 2px; font: 11px monospace; padding: 2px 3px;';
  // Option values are list indexes: a map can have more than one entry (Route 2)
  WARP_DESTINATIONS.forEach((dest, i) => {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = dest.label;
    warpSelect.appendChild(opt);
  });
  warpRow.appendChild(warpSelect);
  const warpBtn = btn('Warp', () => {
    const dest = WARP_DESTINATIONS[Number(warpSelect.value)];
    if (dest) {
      pendingWarp = { map: dest.map, warpId: dest.warpId, stepPos: dest.stepPos };
    }
  });
  warpBtn.style.background = '#538';
  warpBtn.style.padding = '4px 8px';
  warpRow.appendChild(warpBtn);
  panel.appendChild(warpRow);

  // Skip Intro button (only visible when intro not yet completed)
  const skipRow = row();
  skipIntroRow = skipRow;
  const skipBtn = btn('Skip Intro', () => {
    if (hasFlag('GOT_POKEDEX')) return;
    // Set all intro flags in story order for consistency
    setFlag('OAK_APPEARED_IN_PALLET');
    setFlag('FOLLOWED_OAK_INTO_LAB');
    setFlag('OAK_ASKED_TO_CHOOSE_MON');
    setFlag('GOT_STARTER');
    setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
    setFlag('GOT_OAKS_PARCEL');
    setFlag('GOT_POKEDEX');
    setMapScript(VIRIDIAN_CITY, ViridianScript.AFTER_POKEDEX);
    setFlag('OAK_GOT_PARCEL');
    setFlag('1ST_ROUTE22_RIVAL_BATTLE');
    clearFlag('2ND_ROUTE22_RIVAL_BATTLE');
    setFlag('ROUTE22_RIVAL_WANTS_BATTLE');
    showObject(TOGGLE.OAKS_LAB_OAK_1);
    for (const toggle of [TOGGLE.STARTER_BALL_1, TOGGLE.OAKS_LAB_RIVAL, TOGGLE.POKEDEX_1, TOGGLE.POKEDEX_2, TOGGLE.LYING_OLD_MAN]) hideObject(toggle);
    showObject(TOGGLE.OLD_MAN_2);
    showObject(TOGGLE.ROUTE_22_RIVAL_1);
    if (currentParty && currentParty.length < 6) {
      const pikachu = createPokemon(25, 5);
      if (pikachu) {
        initExperience(pikachu);
        pikachu.otName = getPlayerName();
        pikachu.otId = getPlayerId();
        currentParty.push(pikachu);
        markOwned(pikachu.species.id);
      }
    }
    needsRebuild = true;
  });
  skipBtn.style.background = '#538';
  skipBtn.style.padding = '4px 8px';
  skipRow.appendChild(skipBtn);
  skipRow.style.display = hasFlag('GOT_POKEDEX') ? 'none' : 'flex';
  panel.appendChild(skipRow);

  // Overworld info (always shown)
  const owInfo = el('div', '') as HTMLDivElement;
  owInfo.style.cssText = 'margin-bottom: 8px; color: #0f0; font-size: 11px; line-height: 1.5;';
  overworldInfoEl = owInfo;
  panel.appendChild(owInfo);

  if (currentBattle) {
    // Battle info header (state, speed, EXP, catch rate)
    const info = el('div', '') as HTMLDivElement;
    info.style.cssText = 'margin-bottom: 8px; color: #ccc; font-size: 11px; line-height: 1.5;';
    battleInfoEl = info;
    panel.appendChild(info);

    partyRefs = null;
    if (currentBattle.wBattleMonSpecies && currentBattle.mem[A.wBattleMonNick]) {
      const [section, refs] = buildPokemonSection('PLAYER', debugBattleMon(currentBattle), '#4f4');
      playerRefs = refs; panel.appendChild(section);
    }
    if (currentBattle.wEnemyMonSpecies && currentBattle.mem[A.wEnemyMonNick]) {
      const [section, refs] = buildPokemonSection('ENEMY', debugBattleMon(currentBattle,true), '#f66');
      enemyRefs = refs; panel.appendChild(section);
      const enemy = currentBattle;
      section.appendChild(el('div', 'Moves (edit at FIGHT menu)'));
      section.appendChild(buildMoveEditor(debugEnemyMoves(enemy), moves => { debugEnemyMoves(enemy, moves); }));
    }
  } else {
    battleInfoEl = null;
    // Party lead Pokemon controls (outside battle)
    if (currentParty && currentParty.length > 0) {
      const [partySection, pRefs] = buildPokemonSection('PARTY LEAD', currentParty[0], '#4cf');
      partyRefs = pRefs;
      panel.appendChild(partySection);
    } else {
      partyRefs = null;
      panel.appendChild(el('div', '<i style="color:#888">No party</i>'));
    }
  }

  // Party management section (outside battle only)
  if (!currentBattle) {
    panel.appendChild(el('hr', ''));
    panel.appendChild(buildPartySection());
  }

  // Badges section (always shown — badges are event flags)
  panel.appendChild(el('hr', ''));
  panel.appendChild(buildBadgesSection());

  // Pikachu Happiness/Mood controls
  panel.appendChild(el('hr', ''));
  panel.appendChild(buildPikachuSection());

  panel.appendChild(el('hr', ''));
  const [bagSection, bagList] = buildItemsSection();
  bagListEl = bagList;
  panel.appendChild(bagSection);
}

/** Live-refresh displayed values without rebuilding DOM. */
function refreshPanel(): void {
  if (currentBattle && playerRefs) {
    refreshMon(debugBattleMon(currentBattle), playerRefs);
  }
  if (currentBattle && enemyRefs) {
    refreshMon(debugBattleMon(currentBattle,true), enemyRefs);
  }
  if (!currentBattle && partyRefs && currentParty && currentParty.length > 0) {
    refreshMon(currentParty[0], partyRefs);
  }
  if (currentBattle && battleInfoEl) {
    const p = debugBattleMon(currentBattle);
    const e = debugBattleMon(currentBattle,true);
    const info = debugBattleInfo(currentBattle,currentForeground);
    const html =
      `<span style="color:#ff0">State: ${info.foreground}</span><br>` +
      `<span style="color:#ff0">Spd: ${p.speed} vs ${e.speed}</span> ` +
      `<span style="color:#8f8">EXP:${p.exp}</span><br>` +
      `<span style="color:#f80">CR:${info.catchRate} BX:${info.baseExp}</span>`;
    if (battleInfoEl.innerHTML !== html) battleInfoEl.innerHTML = html;
  }
  if (overworldInfoEl && currentPlayer) {
    const p = currentPlayer;
    const mapName = currentMap?.mapData?.name ?? '?';
    const html =
      `<span style="color:#0f0">Map: ${mapName}</span><br>` +
      `<span style="color:#0f0">tile:${p.tileX},${p.tileY}  step:${Math.floor(p.tileX/2)},${Math.floor(p.tileY/2)}</span><br>` +
      `<span style="color:#0f0">px:${Math.round(p.x)},${Math.round(p.y)}  dir:${p.direction}</span>`;
    if (overworldInfoEl.innerHTML !== html) overworldInfoEl.innerHTML = html;
  }
  if (bagListEl && currentBag) {
    const text = currentBag.items.length === 0
      ? '(empty)'
      : currentBag.items.map(i => `${getItemName(i.id)} x${i.count}`).join(', ');
    if (bagListEl.textContent !== text) bagListEl.textContent = text;
  }
  // Hide skip intro button once intro is completed
  if (skipIntroRow) {
    skipIntroRow.style.display = hasFlag('GOT_POKEDEX') ? 'none' : 'flex';
  }
  // Sync pikachu sliders if changed externally (walking/battle)
  if (pikaHappinessInput && document.activeElement !== pikaHappinessInput) {
    const h = String(getPikachuHappiness());
    if (pikaHappinessInput.value !== h) {
      pikaHappinessInput.value = h;
      if (pikaHappinessLabel) pikaHappinessLabel.textContent = `Happiness: ${h}`;
    }
  }
  if (pikaMoodInput && document.activeElement !== pikaMoodInput) {
    const m = String(getPikachuMood());
    if (pikaMoodInput.value !== m) {
      pikaMoodInput.value = m;
      if (pikaMoodLabel) pikaMoodLabel.textContent = `Mood: ${m}`;
    }
  }
}

function refreshMon(mon: BattlePokemon | DebugBattleMon, refs: LiveRefs): void {
  // Header (level may change)
  const headerText = `${mon.nickname} Lv${mon.level}`;
  if (!refs.header.textContent?.endsWith(headerText)) {
    refs.header.innerHTML = refs.header.innerHTML.replace(/:.+/, `: ${headerText}</b>`);
  }

  // HP label
  const hpText = ` / ${mon.maxHp} `;
  if (refs.hpLabel.textContent !== hpText) refs.hpLabel.textContent = hpText;
  // Only update input if user isn't focused on it
  if (document.activeElement !== refs.hpInput) {
    const hpVal = String(mon.currentHp);
    if (refs.hpInput.value !== hpVal) refs.hpInput.value = hpVal;
    refs.hpInput.max = String(mon.maxHp);
  }

  // EXP
  const expText = mon.level >= 100
    ? `EXP: ${mon.exp} (MAX)`
    : `EXP: ${mon.exp} / ${totalExpForLevel(mon.species.growthRate, mon.level + 1)}  (${expToNextLevel(mon.species.growthRate, mon.level, mon.exp)} to next)`;
  if ('memoryPoke' in mon && mon.enemy) refs.expLabel.parentElement!.style.display = 'none';
  if (refs.expLabel.textContent !== expText) refs.expLabel.textContent = expText;

  // Stats
  const statsText = `Atk:${mon.attack} Def:${mon.defense} Spd:${mon.speed} Spc:${mon.special}`;
  if (refs.statsLabel.textContent !== statsText) refs.statsLabel.textContent = statsText;

  // Status highlights
  for (const { status, btn: b } of refs.statusBtns) {
    b.style.background = mon.status === status ? '#558' : '#333';
  }

  // Stat stages
  for (const { stat, el: label } of refs.stageLabels) {
    const abbr = statAbbr(stat);
    const stageText = `${abbr}: ${fmtStage(mon.statStages[stat])}`;
    if (label.textContent !== stageText) label.textContent = stageText;
  }
}

function buildPokemonSection(label: string, mon: BattlePokemon | DebugBattleMon, color: string): [HTMLDivElement, LiveRefs] {
  const section = el('div', '') as HTMLDivElement;
  section.style.cssText = `margin-bottom: 12px; border: 1px solid ${color}; border-radius: 4px; padding: 6px;`;

  // Header
  const header = el('div', `<b style="color:${color}">${label}: ${mon.nickname} Lv${mon.level}</b>`);
  section.appendChild(header);

  // HP
  const hpRow = row();
  hpRow.appendChild(el('span', 'HP: '));
  const hpInput = numInput(mon.currentHp, 0, mon.maxHp, 40);
  hpRow.appendChild(hpInput);
  const hpLabel = el('span', ` / ${mon.maxHp} `);
  hpRow.appendChild(hpLabel);
  hpRow.appendChild(btn('Set', () => {
    mon.currentHp = clamp(parseInt(hpInput.value) || 0, 0, mon.maxHp);
  }));
  hpRow.appendChild(btn('1', () => { mon.currentHp = 1; }));
  hpRow.appendChild(btn('Full', () => { mon.currentHp = mon.maxHp; }));
  section.appendChild(hpRow);

  // EXP
  const nextLvlExp = totalExpForLevel(mon.species.growthRate, mon.level + 1);
  const toNext = expToNextLevel(mon.species.growthRate, mon.level, mon.exp);
  const expRow = row();
  const expLabel = el('span', '');
  expLabel.style.cssText = 'color: #8f8; font-size: 11px;';
  expLabel.textContent = mon.level >= 100
    ? `EXP: ${mon.exp} (MAX)`
    : `EXP: ${mon.exp} / ${nextLvlExp}  (${toNext} to next)`;
  expRow.appendChild(expLabel);
  if (mon.level < 100 && !('memoryPoke' in mon && mon.enemy)) {
    expRow.appendChild(btn('Near Lvl', () => {
      mon.exp = totalExpForLevel(mon.species.growthRate, mon.level + 1) - 1;
    }));
  }
  section.appendChild(expRow);

  if ('memoryPoke' in mon && mon.enemy) expRow.style.display = 'none';

  // Stats (Atk/Def/Spd/Spc) — live-updated to show badge boosts
  const statsLabel = el('div', '');
  statsLabel.style.cssText = 'color: #adf; font-size: 11px; margin: 2px 0;';
  statsLabel.textContent = `Atk:${mon.attack} Def:${mon.defense} Spd:${mon.speed} Spc:${mon.special}`;
  section.appendChild(statsLabel);

  // Status
  const statusRow = row();
  statusRow.appendChild(el('span', 'Status: '));
  const statusBtns: LiveRefs['statusBtns'] = [];
  for (const st of STATUS_OPTIONS) {
    const btnLabel = st ?? 'None';
    const b = btn(btnLabel, () => {
      if ('memoryPoke' in mon) { mon.status = st; return; }
      // Restore stats from old status before applying new one
      if (mon.status === 'BRN') {
        mon.attack = Math.floor(((mon.species.attack + mon.atkDV) * 2 * mon.level) / 100) + 5;
      } else if (mon.status === 'PAR') {
        mon.speed = Math.floor(((mon.species.speed + mon.spdDV) * 2 * mon.level) / 100) + 5;
      }
      mon.status = st;
      mon.sleepTurns = 0;
      mon.toxicCounter = 0;
      mon.badlyPoisoned = false;
      // Apply stat modifications for new status
      if (st === 'SLP') {
        mon.sleepTurns = 3; // default debug sleep turns
      } else if (st === 'BRN') {
        mon.attack = Math.max(1, Math.floor(mon.attack / 2));
      } else if (st === 'PAR') {
        mon.speed = Math.max(1, Math.floor(mon.speed / 4));
      }
    });
    b.style.fontSize = '10px';
    b.style.padding = '1px 4px';
    statusBtns.push({ status: st, btn: b });
    statusRow.appendChild(b);
  }
  section.appendChild(statusRow);

  // Stat stages
  section.appendChild(el('div', '<small style="color:#aaa">Stat Stages (-6 to +6):</small>'));
  const stageLabels: LiveRefs['stageLabels'] = [];
  for (const stat of STAGE_STATS) {
    const stageRow = row();
    const abbr = statAbbr(stat);
    const valSpan = el('span', `${abbr}: ${fmtStage(mon.statStages[stat])}`);
    valSpan.style.cssText = 'display:inline-block; width: 60px;';
    stageLabels.push({ stat, el: valSpan });
    stageRow.appendChild(valSpan);
    stageRow.appendChild(btn('-', () => {
      mon.statStages[stat] = clamp(mon.statStages[stat] - 1, -6, 6);
    }));
    stageRow.appendChild(btn('+', () => {
      mon.statStages[stat] = clamp(mon.statStages[stat] + 1, -6, 6);
    }));
    stageRow.appendChild(btn('0', () => {
      mon.statStages[stat] = 0;
    }));
    section.appendChild(stageRow);
  }

  const refs: LiveRefs = { header, hpLabel, hpInput, expLabel, statsLabel, statusBtns, stageLabels };
  return [section, refs];
}

// Debug-only setup. Whole edits validate before any write; blank slots are removed.
function buildMoveEditor(moves: readonly BattleMove[], apply: (moves: BattleMove[]) => void): HTMLElement {
  const moveRow = row();
  moveRow.style.cssText += 'flex-wrap: wrap;';
  const moveListId = 'debug-move-list';
  if (!document.getElementById(moveListId)) {
    const list = document.createElement('datalist'); list.id = moveListId;
    for (const id of getAllLoadedMoveIds()) {
      const option = document.createElement('option'); option.value = id; list.appendChild(option);
    }
    document.body.appendChild(list);
  }
  const moveInputs = Array.from({ length: 4 }, (_, slot) => {
    const input = document.createElement('input'); input.type = 'text';
    input.value = moves[slot]?.id ?? ''; input.placeholder = `Move ${slot + 1}`;
    input.setAttribute('list', moveListId);
    input.style.cssText = 'width: 100px; background: #222; color: #eee; border: 1px solid #555; font: 11px monospace;';
    // Editing a move must not also press A/B, move the player or toggle debug.
    input.addEventListener('keydown', e => e.stopPropagation());
    input.addEventListener('keyup', e => e.stopPropagation());
    moveRow.appendChild(input); return input;
  });
  const moveMessage = el('span', '');
  moveRow.appendChild(btn('Set moves', () => {
    const ids = moveInputs.map(input => input.value.trim().toUpperCase()).filter(Boolean);
    if (!ids.length || ids.some(id => !getMove(id))) {
      moveMessage.textContent = 'Choose 1-4 valid move IDs.'; return;
    }
    apply(ids.map(id => { const move = getMove(id)!; return { id, pp: move.pp, maxPp: move.pp }; }));
    needsRebuild = true;
  }));
  moveRow.appendChild(moveMessage); return moveRow;
}

function buildPartySection(): HTMLElement {
  const section = document.createElement('div');
  section.style.cssText = 'margin-bottom: 12px;';
  section.appendChild(el('div', '<b style="color:#4cf">PARTY</b>'));

  if (!currentParty) {
    section.appendChild(el('div', '<i style="color:#888">No party</i>'));
    return section;
  }

  const party = currentParty;

  // Species datalist (shared by all inputs)
  const datalistId = 'debug-species-list';
  let datalist = document.getElementById(datalistId) as HTMLDataListElement | null;
  if (!datalist) {
    datalist = document.createElement('datalist');
    datalist.id = datalistId;
    document.body.appendChild(datalist);
  }
  datalist.innerHTML = '';
  for (const name of getAllSpeciesNames()) {
    const opt = document.createElement('option');
    opt.value = name;
    datalist.appendChild(opt);
  }

  // Per-slot rows
  for (let i = 0; i < party.length; i++) {
    const mon = party[i];
    const slotRow = row();
    slotRow.style.cssText += 'justify-content: space-between;';

    const label = el('span', `#${i + 1} <b>${mon.nickname}</b> Lv${mon.level}`);
    label.style.cssText = 'color: #ccc; font-size: 11px; min-width: 120px;';
    slotRow.appendChild(label);

    const btnGroup = row();
    btnGroup.style.margin = '0';

    // Replace button & inline edit
    const editContainer = document.createElement('div');
    editContainer.style.cssText = 'display: none; margin: 2px 0;';

    const replaceBtn = btn('Replace', () => {
      editContainer.style.display = editContainer.style.display === 'none' ? 'flex' : 'none';
    });
    replaceBtn.style.fontSize = '10px';
    replaceBtn.style.padding = '1px 4px';

    const speciesInput = document.createElement('input');
    speciesInput.type = 'text';
    speciesInput.placeholder = 'Species';
    speciesInput.setAttribute('list', datalistId);
    speciesInput.style.cssText = 'width: 90px; background: #222; color: #eee; border: 1px solid #555; border-radius: 2px; font: 11px monospace; padding: 1px 3px;';

    const levelInput = numInput(mon.level, 1, 100, 36);
    const replaceDvs = dvInputs({ atk: mon.atkDV, def: mon.defDV, spd: mon.spdDV, spc: mon.spcDV });

    const applyBtn = btn('OK', () => {
      const name = speciesInput.value.trim();
      const lvl = clamp(parseInt(levelInput.value) || 5, 1, 100);
      const newMon = createPokemon(name, lvl, undefined, replaceDvs.read());
      if (newMon) {
        newMon.otName = getPlayerName();
        newMon.otId = getPlayerId();
        markOwned(newMon.species.id);
        party[i] = newMon;
        needsRebuild = true;
      }
    });
    applyBtn.style.fontSize = '10px';
    applyBtn.style.padding = '1px 4px';

    editContainer.style.cssText += 'align-items: center; gap: 3px; flex-wrap: wrap;';
    editContainer.appendChild(speciesInput);
    editContainer.appendChild(el('span', 'Lv'));
    editContainer.appendChild(levelInput);
    replaceDvs.elements.forEach(e => editContainer.appendChild(e));
    editContainer.appendChild(applyBtn);

    // Remove button
    const removeBtn = btn('Remove', () => {
      party.splice(i, 1);
      needsRebuild = true;
    });
    removeBtn.style.fontSize = '10px';
    removeBtn.style.padding = '1px 4px';
    removeBtn.style.background = '#633';

    btnGroup.appendChild(replaceBtn);
    btnGroup.appendChild(removeBtn);
    slotRow.appendChild(btnGroup);

    section.appendChild(slotRow);
    section.appendChild(editContainer);

    section.appendChild(buildMoveEditor(mon.moves, moves => { mon.moves = moves; }));
  }

  // Add row (if party < 6)
  if (party.length < 6) {
    const addContainer = row();
    addContainer.style.cssText += 'margin-top: 6px; border-top: 1px solid #444; padding-top: 6px;';

    const addSpecies = document.createElement('input');
    addSpecies.type = 'text';
    addSpecies.placeholder = 'Species';
    addSpecies.setAttribute('list', datalistId);
    addSpecies.style.cssText = 'width: 90px; background: #222; color: #eee; border: 1px solid #555; border-radius: 2px; font: 11px monospace; padding: 1px 3px;';

    const addLevel = numInput(5, 1, 100, 36);
    const addDvs = dvInputs({ atk: 0, def: 0, spd: 0, spc: 0 });

    const addBtn = btn('+ Add', () => {
      const name = addSpecies.value.trim();
      const lvl = clamp(parseInt(addLevel.value) || 5, 1, 100);
      const newMon = createPokemon(name, lvl, undefined, addDvs.read());
      if (newMon) {
        newMon.otName = getPlayerName();
        newMon.otId = getPlayerId();
        markOwned(newMon.species.id);
        party.push(newMon);
        needsRebuild = true;
      }
    });
    addBtn.style.background = '#363';
    addBtn.style.fontSize = '10px';
    addBtn.style.padding = '2px 6px';

    addContainer.appendChild(addSpecies);
    addContainer.appendChild(el('span', 'Lv'));
    addContainer.appendChild(addLevel);
    addDvs.elements.forEach(e => addContainer.appendChild(e));
    addBtn.style.marginLeft = '2px';
    addContainer.appendChild(addBtn);
    section.appendChild(addContainer);
  }

  return section;
}

// Badge display names (strip BADGE_ prefix, title-case)
const BADGE_NAMES: Record<string, string> = {
  BADGE_1: 'Badge 1',
  BADGE_2: 'Badge 2',
  BADGE_3: 'Badge 3',
  BADGE_4: 'Badge 4',
  BADGE_5: 'Badge 5',
  BADGE_6: 'Badge 6',
  BADGE_7: 'Badge 7',
  BADGE_8: 'Badge 8',
};

function buildBadgesSection(): HTMLElement {
  const section = document.createElement('div');
  section.appendChild(el('div', '<b style="color:#f80">BADGES</b>'));

  // Two rows of 4 badges
  const grid = document.createElement('div');
  grid.style.cssText = 'display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 4px; margin: 6px 0;';

  for (const flag of BADGE_FLAGS) {
    const name = BADGE_NAMES[flag] ?? flag;
    const owned = hasFlag(flag);
    const b = btn(name, () => {
      if (hasFlag(flag)) {
        clearFlag(flag);
      } else {
        setFlag(flag);
      }
      needsRebuild = true;
    });
    b.style.fontSize = '10px';
    b.style.padding = '3px 2px';
    b.style.textAlign = 'center';
    if (owned) {
      b.style.background = '#b87333';
      b.style.color = '#fff';
      b.style.borderColor = '#da8';
    } else {
      b.style.background = '#2a2a2a';
      b.style.color = '#666';
      b.style.borderColor = '#444';
    }
    // Override hover for owned badges
    const ownedNow = owned;
    b.onmouseenter = () => { b.style.background = ownedNow ? '#d08040' : '#444'; };
    b.onmouseleave = () => { b.style.background = ownedNow ? '#b87333' : '#2a2a2a'; };
    grid.appendChild(b);
  }
  section.appendChild(grid);

  // Toggle all buttons
  const allRow = row();
  const allOnBtn = btn('Grant All', () => {
    for (const flag of BADGE_FLAGS) setFlag(flag);
    needsRebuild = true;
  });
  allOnBtn.style.fontSize = '10px';
  allOnBtn.style.padding = '2px 6px';
  allOnBtn.style.background = '#363';
  const allOffBtn = btn('Remove All', () => {
    for (const flag of BADGE_FLAGS) clearFlag(flag);
    needsRebuild = true;
  });
  allOffBtn.style.fontSize = '10px';
  allOffBtn.style.padding = '2px 6px';
  allOffBtn.style.background = '#633';
  allRow.appendChild(allOnBtn);
  allRow.appendChild(allOffBtn);
  section.appendChild(allRow);

  return section;
}

function buildItemsSection(): [HTMLDivElement, HTMLElement] {
  const section = el('div', '') as HTMLDivElement;
  section.appendChild(el('div', '<b style="color:#ff0">BAG</b>'));

  const listDiv = el('div', '') as HTMLDivElement;
  listDiv.style.cssText = 'margin: 4px 0; color: #ccc; font-size: 11px;';
  if (currentBag) {
    listDiv.textContent = currentBag.items.length === 0
      ? '(empty)'
      : currentBag.items.map(i => `${getItemName(i.id)} x${i.count}`).join(', ');
  } else {
    listDiv.textContent = '(no bag)';
  }
  section.appendChild(listDiv);

  if (currentBag) {
    const bag = currentBag;
    const addRow = row();
    addRow.style.cssText += 'align-items: center; gap: 3px; flex-wrap: wrap;';

    const itemSelect = document.createElement('select');
    itemSelect.style.cssText = 'width: 120px; background: #222; color: #eee; border: 1px solid #555; border-radius: 2px; font: 10px monospace; padding: 1px 3px;';
    // Badges are item ids but never bag items (the cartridge keeps them as flags), so the add list skips them.
    for (const id of getAllItemIds().filter(id => !id.endsWith('BADGE'))) {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = getItemName(id);
      itemSelect.appendChild(opt);
    }
    addRow.appendChild(itemSelect);

    const qtyLabel = el('span', 'x');
    qtyLabel.style.cssText = 'color: #aaa; font-size: 10px;';
    addRow.appendChild(qtyLabel);

    const qtyInput = numInput(1, 1, 99, 36);
    addRow.appendChild(qtyInput);

    const addBtn = btn('Add', () => {
      const qty = clamp(parseInt(qtyInput.value) || 1, 1, 99);
      bag.add(itemSelect.value, qty);
      needsRebuild = true;
    });
    addBtn.style.fontSize = '10px';
    addBtn.style.padding = '1px 4px';
    addRow.appendChild(addBtn);

    section.appendChild(addRow);
  }

  return [section, listDiv];
}

// ──────── Pikachu Happiness/Mood ────────

const MOOD_PRESETS: [string, number, number][] = [
  ['Very Sad',    20,  30],
  ['Sad',         60,  80],
  ['Neutral',     90,  128],
  ['Happy',       160, 170],
  ['Very Happy',  220, 200],
  ['Max Love',    255, 255],
];

function buildPikachuSection(): HTMLElement {
  const section = document.createElement('div');
  section.appendChild(el('div', '<b style="color:#ff0">FOLLOWER MOOD</b>'));

  // Happiness slider
  const hRow = row();
  const hLabel = el('span', `Happiness: ${getPikachuHappiness()}`);
  hLabel.style.cssText = 'color: #ff0; min-width: 110px; font-size: 11px;';
  pikaHappinessLabel = hLabel;
  const hSlider = document.createElement('input');
  hSlider.type = 'range'; hSlider.min = '0'; hSlider.max = '255';
  hSlider.value = String(getPikachuHappiness());
  hSlider.style.cssText = 'flex: 1; accent-color: #ff0;';
  hSlider.oninput = () => {
    restorePikachuHappiness(Number(hSlider.value), Number(pikaMoodInput?.value ?? 128));
    hLabel.textContent = `Happiness: ${hSlider.value}`;
  };
  pikaHappinessInput = hSlider;
  hRow.appendChild(hLabel);
  hRow.appendChild(hSlider);
  section.appendChild(hRow);

  // Mood slider
  const mRow = row();
  const mLabel = el('span', `Mood: ${getPikachuMood()}`);
  mLabel.style.cssText = 'color: #0ff; min-width: 110px; font-size: 11px;';
  pikaMoodLabel = mLabel;
  const mSlider = document.createElement('input');
  mSlider.type = 'range'; mSlider.min = '0'; mSlider.max = '255';
  mSlider.value = String(getPikachuMood());
  mSlider.style.cssText = 'flex: 1; accent-color: #0ff;';
  mSlider.oninput = () => {
    restorePikachuHappiness(Number(pikaHappinessInput?.value ?? 90), Number(mSlider.value));
    mLabel.textContent = `Mood: ${mSlider.value}`;
  };
  pikaMoodInput = mSlider;
  mRow.appendChild(mLabel);
  mRow.appendChild(mSlider);
  section.appendChild(mRow);

  // Preset buttons
  const presetRow = row();
  for (const [name, h, m] of MOOD_PRESETS) {
    const b = btn(name, () => {
      restorePikachuHappiness(h, m);
      hSlider.value = String(h);
      mSlider.value = String(m);
      hLabel.textContent = `Happiness: ${h}`;
      mLabel.textContent = `Mood: ${m}`;
    });
    b.style.fontSize = '10px';
    b.style.padding = '2px 4px';
    presetRow.appendChild(b);
  }
  section.appendChild(presetRow);

  return section;
}

// ──────── DOM Helpers ────────

function el(tag: string, html: string): HTMLElement {
  const e = document.createElement(tag);
  e.innerHTML = html;
  return e;
}

function row(): HTMLDivElement {
  const d = document.createElement('div');
  d.style.cssText = 'display: flex; align-items: center; gap: 3px; margin: 3px 0; flex-wrap: wrap;';
  return d;
}

function btn(text: string, onclick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = text;
  b.onclick = onclick;
  b.style.cssText = 'background: #333; color: #eee; border: 1px solid #666; border-radius: 3px; padding: 2px 6px; cursor: pointer; font: 11px monospace;';
  b.onmouseenter = () => { b.style.background = '#555'; };
  b.onmouseleave = () => { b.style.background = '#333'; };
  return b;
}

function numInput(value: number, min: number, max: number, width: number): HTMLInputElement {
  const inp = document.createElement('input');
  inp.type = 'number';
  inp.value = String(value);
  inp.min = String(min);
  inp.max = String(max);
  inp.style.cssText = `width: ${width}px; background: #222; color: #eee; border: 1px solid #555; border-radius: 2px; font: 11px monospace; padding: 1px 3px;`;
  return inp;
}

function statAbbr(stat: string): string {
  switch (stat) {
    case 'special': return 'Spc';
    case 'accuracy': return 'Acc';
    case 'evasion': return 'Eva';
    default: return stat.charAt(0).toUpperCase() + stat.slice(1, 3);
  }
}

type Dvs = { atk: number; def: number; spd: number; spc: number };
/** Debug-only DV inputs (0-15). The HP DV is derived from these four, as on the cartridge. */
function dvInputs(initial: Dvs): { elements: HTMLElement[]; read(): Dvs } {
  const keys = ['atk', 'def', 'spd', 'spc'] as const;
  const inputs = keys.map(key => numInput(initial[key], 0, 15, 44)); // room for two digits beside the spinner
  const labels = { atk: 'Atk', def: 'Def', spd: 'Spd', spc: 'Spc' } as const;
  const elements: HTMLElement[] = [el('span', '<span style="color:#888">DVs</span>')];
  keys.forEach((key, i) => {
    inputs[i].title = `${labels[key]} DV (0-15)`;
    const label = el('span', labels[key]);
    label.style.cssText = 'color: #aaa; font-size: 10px;';
    elements.push(label, inputs[i]);
  });
  return {
    elements,
    read: () => Object.fromEntries(keys.map((key, i) => [key, clamp(parseInt(inputs[i].value) || 0, 0, 15)])) as Dvs,
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function fmtStage(v: number): string {
  return v > 0 ? `+${v}` : String(v);
}
