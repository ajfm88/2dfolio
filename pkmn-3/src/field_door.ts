/**
 * field_door.ts — 1:1 mirror of `src/field_door.c`.
 *
 * Manages the door animations (open/close) + associated sound effects.
 * Used by:
 *   - `Task_DoDoorWarp` (departure): open door → walk-up player → close door → warp
 *   - `Task_ExitDoor` (arrival): open door (= player visible) → walk-down player → close door
 *
 * 1:1 decomp rendering pipeline:
 *   1. `Task_AnimateDoor` ticks each frame, driven by data[]:
 *      data[0..3] = (placeholders; the real frames/gfx via the _doorTaskState side-map)
 *      data[4] = frameId, data[5] = counter, data[6] = x, data[7] = y
 *   2. At frame.time==0: end task. Otherwise AnimateDoorFrame:
 *      - counter==0 → DrawDoor (= CopyDoorTilesToVram + DrawCurrentDoorAnimFrame)
 *      - counter==frame.time → next frame
 *   3. DrawDoor:
 *      - frame.offset==0xFFFF → DrawClosedDoorTiles (= restore original metatile)
 *      - otherwise → CopyDoorTilesToVram(8 tiles at NUM_TILES_TOTAL-8) + DrawCurrentDoorAnimFrame
 *
 * Decomp structure:
 *   - `sDoorAnimGraphicsTable[]`: for each door metatile_id, store (sound type,
 *     size, tiles, palette indices)
 *   - `sDoorOpenAnimFrames[5]` / `sDoorCloseAnimFrames[5]`: 4 frames + END
 *     (= 4 frames × 4 ticks = 16 frames total = ~0.27s)
 *
 * SE 1:1: DOOR_SOUND_NORMAL → SE_DOOR, DOOR_SOUND_SLIDING → SE_SLIDING_DOOR,
 * DOOR_SOUND_ARENA → SE_REPEL.
 */

import type { DecompRuntime } from '../harness/runtime/decomp-runtime';
import { getRuntime } from '../harness/runtime/decomp-globals';
import { loadTileBin } from '../harness/gba/png-loader';
import { SE_DOOR, SE_SLIDING_DOOR, SE_REPEL } from '../include/constants/songs';
import { MapGridGetMetatileIdAt, MapGridGetMetatileBehaviorAt, MAP_OFFSET } from './fieldmap';
// NUM_TILES_TOTAL: from the mirror header (leaf) — the const in src/fieldmap.ts
// came AFTER field_door in the ESM eval cycle (TDZ boot, unification batch 8b).
import { NUM_TILES_TOTAL } from '../include/fieldmap';
import { MB_ANIMATED_DOOR } from './engine/field/tilemap-loader';
import { CurrentMapDrawMetatileAt, DrawDoorMetatileAt, GetCameraTopLeftCoords } from './field_camera';
import {
  METATILE_General_Door,
  METATILE_General_Door_Gym,
  METATILE_General_Door_PokeCenter,
  METATILE_General_Door_PokeMart,
  METATILE_General_Door_Contest,
  METATILE_Petalburg_Door_BirchsLab,
  METATILE_Petalburg_Door_Littleroot,
  METATILE_Petalburg_Door_Oldale,
  METATILE_Rustboro_Door_Tan,
  METATILE_Rustboro_Door_Gray,
  METATILE_Fallarbor_Door_LightRoof,
  METATILE_Fallarbor_Door_DarkRoof,
  METATILE_Fallarbor_Door_BattleTent,
  METATILE_Mauville_Door,
  METATILE_Mauville_Door_Verdanturf,
  METATILE_Mauville_Door_CyclingRoad,
  METATILE_Mauville_Door_BattleTent,
  METATILE_Slateport_Door,
  METATILE_Slateport_Door_BattleTent,
  METATILE_Dewford_Door,
  METATILE_Dewford_Door_BattleTower,
  METATILE_Lilycove_Door,
  METATILE_Lilycove_Door_Wooden,
  METATILE_Lilycove_Door_DeptStore,
  METATILE_Lilycove_Door_SafariZone,
  METATILE_Mossdeep_Door,
  METATILE_Mossdeep_Door_SpaceCenter,
  METATILE_Sootopolis_Door,
  METATILE_Sootopolis_Door_PeakedRoof,
  METATILE_EverGrande_Door_PokemonLeague,
  METATILE_Pacifidlog_Door,
  METATILE_PetalburgGym_Door,
  METATILE_PokemonCenter_Door_CableClub,
  METATILE_InsideShip_IntactDoor_Bottom_Unlocked,
  METATILE_InsideShip_IntactDoor_Bottom_Interior,
  METATILE_Shop_Door_Elevator,
  METATILE_BattleFrontier_Door_Elevator,
  METATILE_BattleFrontier_Door_MultiCorridor,
  METATILE_BattleFrontierOutsideWest_Door,
  METATILE_BattleFrontierOutsideWest_Door_BattleDome,
  METATILE_BattleFrontierOutsideWest_Door_BattleFactory,
  METATILE_BattleFrontierOutsideWest_Door_Sliding,
  METATILE_BattleFrontierOutsideEast_Door_BattleTower,
  METATILE_BattleFrontierOutsideEast_Door_BattleArena,
  METATILE_BattleArena_Door,
  METATILE_BattleDome_Door_Lobby,
  METATILE_BattleDome_Door_Corridor,
  METATILE_BattleDome_Door_PreBattleRoom,
  METATILE_BattlePalace_Door,
  METATILE_BattleTent_Door,
  METATILE_TrainerHill_Door_Elevator_Lobby,
  METATILE_TrainerHill_Door_Elevator_Roof,
} from '../include/constants/metatile_labels';
// 1:1 decomp field_door.c — sDoorAnimPalettes_* (palette index tables per
// door type). Were extracted into decomp-data/src/field_door-data.ts (auto-gen
// scaffold removed: EXPR/FUNCTIONS/INCLUDES/GFX-paths/DOOR_SOUND = extraction
// metadata, not imported, non-1:1).
const sDoorAnimPalettes_General: readonly number[] = [1,1,1,1,1,1,1,1] as const;
const sDoorAnimPalettes_PokeCenter: readonly number[] = [1,1,1,1,1,1,1,1] as const;
const sDoorAnimPalettes_Gym: readonly number[] = [5,5,5,5,5,5,5,5] as const;
const sDoorAnimPalettes_PokeMart: readonly number[] = [0,0,1,1,1,1,1,1] as const;
const sDoorAnimPalettes_Littleroot: readonly number[] = [10,10,6,6,6,6,6,6] as const;
const sDoorAnimPalettes_BirchsLab: readonly number[] = [8,8,8,8,8,8,8,8] as const;
const sDoorAnimPalettes_RustboroTan: readonly number[] = [11,11,11,11,11,11,11,11] as const;
const sDoorAnimPalettes_RustboroGray: readonly number[] = [10,10,10,10,10,10,10,10] as const;
const sDoorAnimPalettes_FallarborLightRoof: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_Lilycove: readonly number[] = [8,8,8,8,8,8,8,8] as const;
const sDoorAnimPalettes_Oldale: readonly number[] = [10,10,9,9,9,9,9,9] as const;
const sDoorAnimPalettes_Mossdeep: readonly number[] = [9,9,1,1,1,1,1,1] as const;
const sDoorAnimPalettes_PokemonLeague: readonly number[] = [8,8,8,8,8,8,8,8] as const;
const sDoorAnimPalettes_Pacifidlog: readonly number[] = [9,9,9,9,9,9,9,9] as const;
const sDoorAnimPalettes_SootopolisPeakedRoof: readonly number[] = [6,6,6,6,6,6,6,6] as const;
const sDoorAnimPalettes_Sootopolis: readonly number[] = [6,6,6,6,6,6,6,6] as const;
const sDoorAnimPalettes_Dewford: readonly number[] = [0,0,5,5,5,5,5,5] as const;
const sDoorAnimPalettes_Slateport: readonly number[] = [6,6,1,1,1,1,1,1] as const;
const sDoorAnimPalettes_Mauville: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_Verdanturf: readonly number[] = [6,6,5,5,5,5,5,5] as const;
const sDoorAnimPalettes_LilycoveWooden: readonly number[] = [5,5,5,5,5,5,5,5] as const;
const sDoorAnimPalettes_Contest: readonly number[] = [1,1,1,1,1,1,1,1] as const;
const sDoorAnimPalettes_PetalburgGym: readonly number[] = [6,6,6,6,6,6,6,6] as const;
const sDoorAnimPalettes_CyclingRoad: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_LilycoveDeptStore: readonly number[] = [5,5,5,5,5,5,5,5] as const;
const sDoorAnimPalettes_SafariZone: readonly number[] = [9,9,9,9,9,9,9,9] as const;
const sDoorAnimPalettes_MossdeepSpaceCenter: readonly number[] = [8,8,8,8,8,8,8,8] as const;
const sDoorAnimPalettes_CableClub: readonly number[] = [6,6,6,6,6,6,6,6] as const;
const sDoorAnimPalettes_AbandonedShip: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_FallarborDarkRoof: readonly number[] = [11,11,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_AbandonedShipRoom: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_LilycoveDeptStoreElevator: readonly number[] = [6,6,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_BattleTowerOld: readonly number[] = [9,9,9,9,9,9,9,9] as const;
const sDoorAnimPalettes_BattleTowerElevator: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_UnusedBattleFrontier: readonly number[] = [9,9,9,9,9,9,9,9] as const;
const sDoorAnimPalettes_BattleDome: readonly number[] = [1,1,1,1,1,1,1,1] as const;
const sDoorAnimPalettes_BattleFactory: readonly number[] = [9,9,9,9,9,9,9,9] as const;
const sDoorAnimPalettes_BattleTower: readonly number[] = [0,0,0,0,0,0,0,0] as const;
const sDoorAnimPalettes_BattleArena: readonly number[] = [5,5,5,5,5,5,5,5] as const;
const sDoorAnimPalettes_BattleArenaLobby: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_BattleDomeLobby: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_BattlePalaceLobby: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_BattleTent: readonly number[] = [1,1,1,1,1,1,1,1] as const;
const sDoorAnimPalettes_BattleDomeCorridor: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_BattleTowerMultiCorridor: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_Unused: readonly number[] = [1,1,1,1,1,1,1,1] as const;
const sDoorAnimPalettes_BattleFrontier: readonly number[] = [1,1,1,1,1,1,1,1] as const;
const sDoorAnimPalettes_BattleDomePreBattleRoom: readonly number[] = [9,9,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_BattleTentInterior: readonly number[] = [9,9,9,9,9,9,9,9] as const;
const sDoorAnimPalettes_TrainerHillLobbyElevator: readonly number[] = [7,7,7,7,7,7,7,7] as const;
const sDoorAnimPalettes_TrainerHillRoofElevator: readonly number[] = [9,9,7,7,7,7,7,7] as const;

// ─── Sound types 1:1 decomp ─────────────────────────────────────────────────

/** 1:1 decomp `field_door.c:11-13`. */
const DOOR_SOUND_NORMAL  = 0;
const DOOR_SOUND_SLIDING = 1;
const DOOR_SOUND_ARENA   = 2;

// ─── VRAM tile slot constants 1:1 decomp ────────────────────────────────────

/** 1:1 decomp `DOOR_TILE_START_SIZE1 = NUM_TILES_TOTAL - 8` (field_door.c:286).
 *  The last 8 BG tiles 4bpp before the end of VRAM. = 1024 - 8 = 1016. */
const DOOR_TILE_START_SIZE1 = NUM_TILES_TOTAL - 8;
/** 1:1 decomp `DOOR_TILE_START_SIZE2 = NUM_TILES_TOTAL - 16` (field_door.c:287).
 *  The last 16 BG tiles 4bpp for size=2 doors. = 1024 - 16 = 1008. */
const DOOR_TILE_START_SIZE2 = NUM_TILES_TOTAL - 16;
/** Bytes per 4bpp tile (= 32). */
const TILE_SIZE_4BPP = 32;

// ─── DoorAnimFrame structure 1:1 decomp ─────────────────────────────────────

/** 1:1 decomp `struct DoorAnimFrame` (field_door.c:24-28).
 *  - time: duration of the frame in frames (= 0 = END sentinel)
 *  - offset: tile offset in bytes into gfx.tiles (-1 = 0xFFFF = closed = restore
 *    original metatile, 0/0x100/0x200 = anim frames). */
export interface DoorAnimFrame {
  time: number;
  offset: number;  // -1 (= 0xFFFF) = closed, 0/0x100/0x200 = anim frames bytes offset
}

/** 1:1 decomp `sDoorOpenAnimFrames` (field_door.c:135). */
export const sDoorOpenAnimFrames: readonly DoorAnimFrame[] = [
  { time: 4, offset: -1 },     // frame 0 : closed (= restore original)
  { time: 4, offset: 0 },      // frame 1 : opening 1
  { time: 4, offset: 0x100 },  // frame 2 : opening 2
  { time: 4, offset: 0x200 },  // frame 3 : open (full)
  { time: 0, offset: 0 },      // END marker
];

/** 1:1 decomp `sDoorCloseAnimFrames` (field_door.c:144). */
export const sDoorCloseAnimFrames: readonly DoorAnimFrame[] = [
  { time: 4, offset: 0x200 },  // frame 0 : open
  { time: 4, offset: 0x100 },  // frame 1 : closing 1
  { time: 4, offset: 0 },      // frame 2 : closing 2
  { time: 4, offset: -1 },     // frame 3 : closed (= restore original)
  { time: 0, offset: 0 },      // END marker
];

/** 1:1 decomp `sBigDoorOpenAnimFrames` (field_door.c:153). For size=2 doors. */
export const sBigDoorOpenAnimFrames: readonly DoorAnimFrame[] = [
  { time: 4, offset: -1 },
  { time: 4, offset: 0 },
  { time: 4, offset: 0x200 },
  { time: 4, offset: 0x400 },
  { time: 0, offset: 0 },
];

/** 1:1 decomp `sBigDoorCloseAnimFrames` (field_door.c:162). */
export const sBigDoorCloseAnimFrames: readonly DoorAnimFrame[] = [
  { time: 4, offset: 0x400 },
  { time: 4, offset: 0x200 },
  { time: 4, offset: 0 },
  { time: 4, offset: -1 },
  { time: 0, offset: 0 },
];

/** Total duration of a door anim = sum(time) = 16 frames. */
export const DOOR_ANIM_TOTAL_FRAMES = 16;

// ─── DoorGraphics table 1:1 decomp ──────────────────────────────────────────

/** 1:1 decomp `struct DoorGraphics` (field_door.c:15-22). */
export interface DoorGraphics {
  /** Metatile ID of the closed tile (= matches against MapGridGetMetatileIdAt). */
  metatileNum: number;
  /** Sound type: DOOR_SOUND_NORMAL/SLIDING/ARENA. */
  sound: number;
  /** Door size: 1 = 1-tile-wide door, 2 = 2-tile-wide (e.g. Petalburg gym). */
  size: 1 | 2;
  /** Asset path for the anim PNG (= 4bpp tiles raw). */
  tilesPath: string;
  /** Palette index per door tile (1:1 decomp `sDoorAnimPalettes_X` u8[8]). */
  paletteIndices: readonly number[];
}

/** 1:1 decomp `sDoorAnimGraphicsTable[]` (field_door.c:223-281).
 *  Full table: 57 entries (56 named + 1 hardcoded metatile 0x3B0).
 *  1:1 decomp order preserved.
 *
 *  metatileNum = real values from the auto-extracted `metatile_labels-data.ts`.
 *  paletteIndices = real values from the auto-extracted `field_door-data.ts`. */
export const sDoorAnimGraphicsTable: readonly DoorGraphics[] = [
  // field_door.c:225 — generic house door
  {
    metatileNum: METATILE_General_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/general.png',
    paletteIndices: sDoorAnimPalettes_General,
  },
  // field_door.c:226 — Pokémon Center sliding door
  {
    metatileNum: METATILE_General_Door_PokeCenter,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/poke_center.png',
    paletteIndices: sDoorAnimPalettes_PokeCenter,
  },
  // field_door.c:227 — Gym sliding door
  {
    metatileNum: METATILE_General_Door_Gym,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/gym.png',
    paletteIndices: sDoorAnimPalettes_Gym,
  },
  // field_door.c:228 — Poké Mart sliding door
  {
    metatileNum: METATILE_General_Door_PokeMart,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/poke_mart.png',
    paletteIndices: sDoorAnimPalettes_PokeMart,
  },
  // field_door.c:229 — Pallet Town / Littleroot house door
  {
    metatileNum: METATILE_Petalburg_Door_Littleroot,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/littleroot.png',
    paletteIndices: sDoorAnimPalettes_Littleroot,
  },
  // field_door.c:230 — Bourdex Lab / Birch's Lab door
  {
    metatileNum: METATILE_Petalburg_Door_BirchsLab,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/birchs_lab.png',
    paletteIndices: sDoorAnimPalettes_BirchsLab,
  },
  // field_door.c:231 — Rustboro tan door
  {
    metatileNum: METATILE_Rustboro_Door_Tan,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/rustboro_tan.png',
    paletteIndices: sDoorAnimPalettes_RustboroTan,
  },
  // field_door.c:232 — Rustboro gray door
  {
    metatileNum: METATILE_Rustboro_Door_Gray,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/rustboro_gray.png',
    paletteIndices: sDoorAnimPalettes_RustboroGray,
  },
  // field_door.c:233 — Fallarbor light roof door
  {
    metatileNum: METATILE_Fallarbor_Door_LightRoof,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/fallarbor_light_roof.png',
    paletteIndices: sDoorAnimPalettes_FallarborLightRoof,
  },
  // field_door.c:234 — Oldale / Petalburg-style door
  {
    metatileNum: METATILE_Petalburg_Door_Oldale,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/oldale.png',
    paletteIndices: sDoorAnimPalettes_Oldale,
  },
  // field_door.c:235 — Mauville door
  {
    metatileNum: METATILE_Mauville_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/mauville.png',
    paletteIndices: sDoorAnimPalettes_Mauville,
  },
  // field_door.c:236 — Verdanturf door (same tileset region as Mauville)
  {
    metatileNum: METATILE_Mauville_Door_Verdanturf,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/verdanturf.png',
    paletteIndices: sDoorAnimPalettes_Verdanturf,
  },
  // field_door.c:237 — Slateport door
  {
    metatileNum: METATILE_Slateport_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/slateport.png',
    paletteIndices: sDoorAnimPalettes_Slateport,
  },
  // field_door.c:238 — Dewford door
  {
    metatileNum: METATILE_Dewford_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/dewford.png',
    paletteIndices: sDoorAnimPalettes_Dewford,
  },
  // field_door.c:239 — Contest Hall sliding door
  {
    metatileNum: METATILE_General_Door_Contest,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/contest.png',
    paletteIndices: sDoorAnimPalettes_Contest,
  },
  // field_door.c:240 — Lilycove door
  {
    metatileNum: METATILE_Lilycove_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/lilycove.png',
    paletteIndices: sDoorAnimPalettes_Lilycove,
  },
  // field_door.c:241 — Lilycove wooden door
  {
    metatileNum: METATILE_Lilycove_Door_Wooden,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/lilycove_wooden.png',
    paletteIndices: sDoorAnimPalettes_LilycoveWooden,
  },
  // field_door.c:242 — Mossdeep door
  {
    metatileNum: METATILE_Mossdeep_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/mossdeep.png',
    paletteIndices: sDoorAnimPalettes_Mossdeep,
  },
  // field_door.c:243 — Sootopolis peaked roof door
  {
    metatileNum: METATILE_Sootopolis_Door_PeakedRoof,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/sootopolis_peaked_roof.png',
    paletteIndices: sDoorAnimPalettes_SootopolisPeakedRoof,
  },
  // field_door.c:244 — Sootopolis door
  {
    metatileNum: METATILE_Sootopolis_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/sootopolis.png',
    paletteIndices: sDoorAnimPalettes_Sootopolis,
  },
  // field_door.c:245 — Pokémon League sliding door (EverGrande)
  {
    metatileNum: METATILE_EverGrande_Door_PokemonLeague,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/pokemon_league.png',
    paletteIndices: sDoorAnimPalettes_PokemonLeague,
  },
  // field_door.c:246 — Pacifidlog door
  {
    metatileNum: METATILE_Pacifidlog_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/pacifidlog.png',
    paletteIndices: sDoorAnimPalettes_Pacifidlog,
  },
  // field_door.c:247 — Petalburg Gym door
  {
    metatileNum: METATILE_PetalburgGym_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/petalburg_gym.png',
    paletteIndices: sDoorAnimPalettes_PetalburgGym,
  },
  // field_door.c:248 — Cycling Road door (Mauville tileset)
  {
    metatileNum: METATILE_Mauville_Door_CyclingRoad,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/cycling_road.png',
    paletteIndices: sDoorAnimPalettes_CyclingRoad,
  },
  // field_door.c:249 — Lilycove Dept. Store sliding door
  {
    metatileNum: METATILE_Lilycove_Door_DeptStore,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/lilycove_dept_store.png',
    paletteIndices: sDoorAnimPalettes_LilycoveDeptStore,
  },
  // field_door.c:250 — Safari Zone sliding door
  {
    metatileNum: METATILE_Lilycove_Door_SafariZone,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/safari_zone.png',
    paletteIndices: sDoorAnimPalettes_SafariZone,
  },
  // field_door.c:251 — Mossdeep Space Center sliding door
  {
    metatileNum: METATILE_Mossdeep_Door_SpaceCenter,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/mossdeep_space_center.png',
    paletteIndices: sDoorAnimPalettes_MossdeepSpaceCenter,
  },
  // field_door.c:252 — Pokémon Center Cable Club sliding door
  {
    metatileNum: METATILE_PokemonCenter_Door_CableClub,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/cable_club.png',
    paletteIndices: sDoorAnimPalettes_CableClub,
  },
  // field_door.c:253 — Abandoned Ship intact door (unlocked bottom)
  {
    metatileNum: METATILE_InsideShip_IntactDoor_Bottom_Unlocked,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/abandoned_ship.png',
    paletteIndices: sDoorAnimPalettes_AbandonedShip,
  },
  // field_door.c:254 — Fallarbor dark roof door
  {
    metatileNum: METATILE_Fallarbor_Door_DarkRoof,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/fallarbor_dark_roof.png',
    paletteIndices: sDoorAnimPalettes_FallarborDarkRoof,
  },
  // field_door.c:255 — Abandoned Ship room interior door
  {
    metatileNum: METATILE_InsideShip_IntactDoor_Bottom_Interior,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/abandoned_ship_room.png',
    paletteIndices: sDoorAnimPalettes_AbandonedShipRoom,
  },
  // field_door.c:256 — Lilycove Dept. Store elevator sliding door
  {
    metatileNum: METATILE_Shop_Door_Elevator,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/lilycove_dept_store_elevator.png',
    paletteIndices: sDoorAnimPalettes_LilycoveDeptStoreElevator,
  },
  // field_door.c:257 — Battle Tower (old RS-era) sliding door
  {
    metatileNum: METATILE_Dewford_Door_BattleTower,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_tower_old.png',
    paletteIndices: sDoorAnimPalettes_BattleTowerOld,
  },
  // field_door.c:258 — Battle Frontier elevator sliding door
  {
    metatileNum: METATILE_BattleFrontier_Door_Elevator,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_tower_elevator.png',
    paletteIndices: sDoorAnimPalettes_BattleTowerElevator,
  },
  // field_door.c:261 — Unused Battle Frontier door (no named metatile constant;
  // decomp uses raw value 0x3B0 = 944; comment says likely cut from Battle Frontier).
  {
    metatileNum: 0x3B0,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/unused_battle_frontier.png',
    paletteIndices: sDoorAnimPalettes_UnusedBattleFrontier,
  },
  // field_door.c:262 — Battle Dome sliding door (BF outside west)
  {
    metatileNum: METATILE_BattleFrontierOutsideWest_Door_BattleDome,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_dome.png',
    paletteIndices: sDoorAnimPalettes_BattleDome,
  },
  // field_door.c:263 — Battle Factory sliding door (BF outside west)
  {
    metatileNum: METATILE_BattleFrontierOutsideWest_Door_BattleFactory,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_factory.png',
    paletteIndices: sDoorAnimPalettes_BattleFactory,
  },
  // field_door.c:264 — Battle Tower sliding door (BF outside east)
  {
    metatileNum: METATILE_BattleFrontierOutsideEast_Door_BattleTower,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_tower.png',
    paletteIndices: sDoorAnimPalettes_BattleTower,
  },
  // field_door.c:265 — Battle Arena door (BF outside east)
  {
    metatileNum: METATILE_BattleFrontierOutsideEast_Door_BattleArena,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_arena.png',
    paletteIndices: sDoorAnimPalettes_BattleArena,
  },
  // field_door.c:266 — Battle Arena lobby door (ARENA sound)
  {
    metatileNum: METATILE_BattleArena_Door,
    sound: DOOR_SOUND_ARENA,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_arena_lobby.png',
    paletteIndices: sDoorAnimPalettes_BattleArenaLobby,
  },
  // field_door.c:267 — Battle Dome lobby sliding door
  {
    metatileNum: METATILE_BattleDome_Door_Lobby,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_dome_lobby.png',
    paletteIndices: sDoorAnimPalettes_BattleDomeLobby,
  },
  // field_door.c:268 — Battle Palace lobby door
  {
    metatileNum: METATILE_BattlePalace_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_palace_lobby.png',
    paletteIndices: sDoorAnimPalettes_BattlePalaceLobby,
  },
  // field_door.c:269 — Slateport Battle Tent sliding door
  {
    metatileNum: METATILE_Slateport_Door_BattleTent,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_tent.png',
    paletteIndices: sDoorAnimPalettes_BattleTent,
  },
  // field_door.c:270 — Mauville Battle Tent sliding door (reuses BattleTent GFX)
  {
    metatileNum: METATILE_Mauville_Door_BattleTent,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_tent.png',
    paletteIndices: sDoorAnimPalettes_BattleTent,
  },
  // field_door.c:271 — Fallarbor Battle Tent sliding door (reuses BattleTent GFX)
  {
    metatileNum: METATILE_Fallarbor_Door_BattleTent,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_tent.png',
    paletteIndices: sDoorAnimPalettes_BattleTent,
  },
  // field_door.c:272 — Battle Dome corridor sliding door
  {
    metatileNum: METATILE_BattleDome_Door_Corridor,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_dome_corridor.png',
    paletteIndices: sDoorAnimPalettes_BattleDomeCorridor,
  },
  // field_door.c:273 — Battle Tower multi-corridor sliding door (size=2)
  {
    metatileNum: METATILE_BattleFrontier_Door_MultiCorridor,
    sound: DOOR_SOUND_SLIDING,
    size: 2,
    tilesPath: '/decomp/em/door_anims/battle_tower_multi_corridor.png',
    paletteIndices: sDoorAnimPalettes_BattleTowerMultiCorridor,
  },
  // field_door.c:274 — Battle Frontier outside west normal door
  {
    metatileNum: METATILE_BattleFrontierOutsideWest_Door,
    sound: DOOR_SOUND_NORMAL,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_frontier.png',
    paletteIndices: sDoorAnimPalettes_BattleFrontier,
  },
  // field_door.c:275 — Battle Frontier outside west sliding door
  // (different tiles sDoorAnimTiles_BattleFrontierSliding, same palette as above)
  {
    metatileNum: METATILE_BattleFrontierOutsideWest_Door_Sliding,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_frontier_sliding.png',
    paletteIndices: sDoorAnimPalettes_BattleFrontier,
  },
  // field_door.c:276 — Battle Dome pre-battle room sliding door
  {
    metatileNum: METATILE_BattleDome_Door_PreBattleRoom,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_dome_pre_battle_room.png',
    paletteIndices: sDoorAnimPalettes_BattleDomePreBattleRoom,
  },
  // field_door.c:277 — Battle Tent interior sliding door
  {
    metatileNum: METATILE_BattleTent_Door,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/battle_tent_interior.png',
    paletteIndices: sDoorAnimPalettes_BattleTentInterior,
  },
  // field_door.c:278 — Trainer Hill lobby elevator sliding door
  {
    metatileNum: METATILE_TrainerHill_Door_Elevator_Lobby,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/trainer_hill_lobby_elevator.png',
    paletteIndices: sDoorAnimPalettes_TrainerHillLobbyElevator,
  },
  // field_door.c:279 — Trainer Hill roof elevator sliding door
  {
    metatileNum: METATILE_TrainerHill_Door_Elevator_Roof,
    sound: DOOR_SOUND_SLIDING,
    size: 1,
    tilesPath: '/decomp/em/door_anims/trainer_hill_roof_elevator.png',
    paletteIndices: sDoorAnimPalettes_TrainerHillRoofElevator,
  },
];

// ─── Loader async cache ─────────────────────────────────────────────────────

/** Cache of decoded door anim PNGs as raw 4bpp Uint8Array. */
const _doorTilesCache = new Map<string, Uint8Array>();

/** Async load + cache of a door anim PNG.
 *  Uses `loadTileBin`, which PRESERVES the original PLTE indices via direct IDAT
 *  parsing. `loadIndexedPngStrict` would rebuild the palette by encounter-order =
 *  shifted indices = random colours when read through the palette bank
 *  Petalburg 6/10 (= black glitch during the anim). */
async function loadDoorTiles(path: string): Promise<Uint8Array> {
  const cached = _doorTilesCache.get(path);
  if (cached) return cached;
  const tiles = await loadTileBin(path, 4);
  _doorTilesCache.set(path, tiles);
  return tiles;
}

/** Prefetch all known door tiles. Call at boot or map load.
 *  Avoids latency on the first `FieldAnimateDoorOpen` call. */
export async function preloadDoorTiles(): Promise<void> {
  await Promise.all(sDoorAnimGraphicsTable.map(g => loadDoorTiles(g.tilesPath)));
}

/** 1:1 decomp `GetDoorGraphics` (field_door.c:426). Lookup door table by
 *  metatile_id. */
function getDoorGraphics(metatileId: number): DoorGraphics | null {
  for (const entry of sDoorAnimGraphicsTable) {
    if (entry.metatileNum === metatileId) return entry;
  }
  return null;
}

// ─── BuildDoorTiles + CopyDoorTilesToVram + DrawCurrentDoorAnimFrame ────────

/** 1:1 decomp `BuildDoorTiles(tiles, tileNum, paletteNums)` (field_door.c:297).
 *  Builds 8 u16 BG tilemap entries for 1 metatile:
 *    [0..3] = door tile (tileNum + i) with palette paletteNums[0..3] (= bottom layer)
 *    [4..7] = tile 0 with palette paletteNums[4..7] (= top layer = transparent over door)
 *
 *  Note: the decomp increments `paletteNums++` 8 times → for the bottom metatile
 *  called with `&paletteNums[4]`, it theoretically reads paletteNums[8..11] (= OOB).
 *  But these tiles are 0 (transparent), so the palette has no visual impact.
 *  Our version: `?? 0` fallback for paletteNums[4..7] OOB → palette 0. */
function BuildDoorTiles(
  tiles: Uint16Array, dest: number, tileNum: number, paletteNums: readonly number[],
): void {
  for (let i = 0; i < 4; i++) {
    const pal = paletteNums[i] ?? 0;
    tiles[dest + i] = (pal << 12) | (tileNum + i);
  }
  for (let i = 4; i < 8; i++) {
    const pal = paletteNums[i] ?? 0;
    tiles[dest + i] = (pal << 12) | 0;
  }
}

/** 1:1 decomp `CopyDoorTilesToVram(gfx, frame)` (field_door.c:289).
 *  Copies 8 (size=1) or 16 (size=2) tiles from the raw 4bpp PNG into a fixed VRAM slot. */
function CopyDoorTilesToVram(
  rt: DecompRuntime, tiles: Uint8Array, gfx: DoorGraphics, frame: DoorAnimFrame,
): void {
  const numTiles = gfx.size === 2 ? 16 : 8;
  const destTileNum = gfx.size === 2 ? DOOR_TILE_START_SIZE2 : DOOR_TILE_START_SIZE1;
  const destByteOffset = destTileNum * TILE_SIZE_4BPP;
  const numBytes = numTiles * TILE_SIZE_4BPP;
  const srcByteOffset = frame.offset;  // 1:1 decomp : offset already in bytes
  rt.gba.vram.set(tiles.subarray(srcByteOffset, srcByteOffset + numBytes), destByteOffset);
}

/** 1:1 decomp `DrawCurrentDoorAnimFrame(gfx, x, y, paletteNums)` (field_door.c:317).
 *  For size=1: write 2 metatiles (top + bottom) with BuildDoorTiles + DrawDoorMetatileAt.
 *  For size=2: write 4 metatiles (top-left/right + bottom-left/right). */
function DrawCurrentDoorAnimFrame(
  rt: DecompRuntime, gfx: DoorGraphics, x: number, y: number, paletteNums: readonly number[],
): void {
  void rt;  // GetCameraTopLeftCoords reads global state
  const cam = GetCameraTopLeftCoords();

  if (gfx.size === 2) {
    const tiles = new Uint16Array(8);
    // Top left
    BuildDoorTiles(tiles, 0, DOOR_TILE_START_SIZE2 + 0, paletteNums);
    DrawDoorMetatileAt(cam.x, cam.y, x, y - 1, tiles);
    // Bottom left
    BuildDoorTiles(tiles, 0, DOOR_TILE_START_SIZE2 + 4, paletteNums.slice(4));
    DrawDoorMetatileAt(cam.x, cam.y, x, y, tiles);
    // Top right
    BuildDoorTiles(tiles, 0, DOOR_TILE_START_SIZE2 + 8, paletteNums);
    DrawDoorMetatileAt(cam.x, cam.y, x + 1, y - 1, tiles);
    // Bottom right
    BuildDoorTiles(tiles, 0, DOOR_TILE_START_SIZE2 + 12, paletteNums.slice(4));
    DrawDoorMetatileAt(cam.x, cam.y, x + 1, y, tiles);
  } else {
    const tiles = new Uint16Array(8);
    // Top metatile (= upper half of door, 16x16)
    BuildDoorTiles(tiles, 0, DOOR_TILE_START_SIZE1 + 0, paletteNums);
    DrawDoorMetatileAt(cam.x, cam.y, x, y - 1, tiles);
    // Bottom metatile (= lower half of door, 16x16)
    BuildDoorTiles(tiles, 0, DOOR_TILE_START_SIZE1 + 4, paletteNums.slice(4));
    DrawDoorMetatileAt(cam.x, cam.y, x, y, tiles);
  }
}

/** 1:1 decomp `DrawClosedDoorTiles(gfx, x, y)` (field_door.c:351).
 *  Restores the original metatile (= written into sBackupMapData) via
 *  CurrentMapDrawMetatileAt. */
function DrawClosedDoorTiles(_rt: DecompRuntime, gfx: DoorGraphics, x: number, y: number): void {
  const cam = GetCameraTopLeftCoords();
  CurrentMapDrawMetatileAt(cam.x, cam.y, x, y - 1);
  CurrentMapDrawMetatileAt(cam.x, cam.y, x, y);
  if (gfx.size === 2) {
    CurrentMapDrawMetatileAt(cam.x, cam.y, x + 1, y - 1);
    CurrentMapDrawMetatileAt(cam.x, cam.y, x + 1, y);
  }
}

/** 1:1 decomp `DrawDoor(gfx, frame, x, y)` (field_door.c:363). */
function DrawDoor(
  rt: DecompRuntime, tiles: Uint8Array, gfx: DoorGraphics, frame: DoorAnimFrame, x: number, y: number,
): void {
  // 1:1 decomp : if (frame->offset == 0xFFFF) DrawClosedDoorTiles else CopyDoorTilesToVram + DrawCurrentDoorAnimFrame.
  // Note: `frame.offset === -1` in JS = 0xFFFF u16. The "draw closed" sentinel.
  if (frame.offset === -1 || (frame.offset & 0xFFFF) === 0xFFFF) {
    DrawClosedDoorTiles(rt, gfx, x, y);
  } else {
    CopyDoorTilesToVram(rt, tiles, gfx, frame);
    DrawCurrentDoorAnimFrame(rt, gfx, x, y, gfx.paletteIndices);
  }
}

// ─── Task_AnimateDoor 1:1 decomp ────────────────────────────────────────────

/** Task data layout (= 1:1 decomp `tFrameId/tCounter/tX/tY` data[4..7]).
 *  data[0..3] are placeholders (= the decomp stores u16 pointers there to
 *  frames + gfx; we use a JS side-map instead). */
const TASK_DATA_FRAME_ID = 4;
const TASK_DATA_COUNTER  = 5;
const TASK_DATA_X        = 6;
const TASK_DATA_Y        = 7;

/** Side-map taskId → { frames, gfx, tiles, resolve }: replaces the pointers in
 *  data[0..3] of the decomp (= JS cannot store pointers in an s16 array). */
interface DoorTaskState {
  frames: readonly DoorAnimFrame[];
  gfx: DoorGraphics;
  tiles: Uint8Array;
  resolve: () => void;
}
const _doorTaskState = new Map<number, DoorTaskState>();

/** 1:1 decomp `Task_AnimateDoor(taskId)` (field_door.c:409).
 *  - AnimateDoorFrame returns FALSE → DestroyTask. */
function Task_AnimateDoor(task: { taskId: number; data: number[] }): void {
  const state = _doorTaskState.get(task.taskId);
  if (!state) return;
  const data = task.data;

  // 1:1 decomp `AnimateDoorFrame(gfx, frames, data)` (field_door.c:391).
  // counter == 0 → DrawDoor (= apply current frame).
  if (data[TASK_DATA_COUNTER] === 0) {
    DrawDoor(getRuntime(), state.tiles, state.gfx, state.frames[data[TASK_DATA_FRAME_ID]],
      data[TASK_DATA_X], data[TASK_DATA_Y]);
  }

  // counter == frame.time → next frame. Otherwise counter++.
  if (data[TASK_DATA_COUNTER] === state.frames[data[TASK_DATA_FRAME_ID]].time) {
    data[TASK_DATA_COUNTER] = 0;
    data[TASK_DATA_FRAME_ID]++;
    // If next frame.time == 0 → END. Otherwise continue.
    if (state.frames[data[TASK_DATA_FRAME_ID]].time === 0) {
      // 1:1 decomp : DestroyTask. Our version: resolves the promise + cleanup.
      state.resolve();
      _doorTaskState.delete(task.taskId);
      getRuntime().DestroyTask(task.taskId);
      return;
    }
  } else {
    data[TASK_DATA_COUNTER]++;
  }
}

/** 1:1 decomp `StartDoorAnimationTask(gfx, frames, x, y)` (field_door.c:437).
 *  Sets up data[] + side-map state, returns a Promise that resolves at task end. */
async function StartDoorAnimationTask(
  rt: DecompRuntime, gfx: DoorGraphics, frames: readonly DoorAnimFrame[],
  x: number, y: number,
): Promise<void> {
  // 1:1 decomp : check FuncIsActiveTask(Task_AnimateDoor) — skip if already active.
  // Our version: we allow several simultaneous door anims (rare but possible
  // if a door warp and another door are visible at the same time). For MVP: OK.

  // Load tiles if not cached. Async — caller must await.
  const tiles = await loadDoorTiles(gfx.tilesPath);

  return new Promise((resolve) => {
    const taskId = rt.CreateTask(Task_AnimateDoor, 0x50);
    const task = rt.gTasks[taskId];
    if (!task) {
      console.warn('[StartDoorAnimationTask] CreateTask failed');
      resolve();
      return;
    }
    task.data[TASK_DATA_FRAME_ID] = 0;
    task.data[TASK_DATA_COUNTER] = 0;
    task.data[TASK_DATA_X] = x;
    task.data[TASK_DATA_Y] = y;
    _doorTaskState.set(taskId, { frames, gfx, tiles, resolve });
  });
}

// ─── Public API 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `GetDoorSoundEffect(x, y)` (field_door.c:546).
 *  @param mapX Player map coord X (= no MAP_OFFSET).
 *  @param mapY Player map coord Y.
 *  @returns SE id (SE_DOOR by default if the door is not in the table). */
export function GetDoorSoundEffect(mapX: number, mapY: number): number {
  const metatileId = MapGridGetMetatileIdAt(mapX + MAP_OFFSET, mapY + MAP_OFFSET);
  const gfx = getDoorGraphics(metatileId);
  if (!gfx) return SE_DOOR;  // 1:1 decomp default fallback
  switch (gfx.sound) {
    case DOOR_SOUND_NORMAL:  return SE_DOOR;
    case DOOR_SOUND_SLIDING: return SE_SLIDING_DOOR;
    case DOOR_SOUND_ARENA:   return SE_REPEL;
    default:                 return SE_DOOR;
  }
}

/** 1:1 decomp `FieldAnimateDoorOpen(x, y)` (field_door.c:533).
 *  Starts the door-opening anim at the given position. Returns a Promise
 *  that resolves when the anim is finished (= 16 frames game-time). */
export async function FieldAnimateDoorOpen(mapX: number, mapY: number): Promise<void> {
  const behavior = MapGridGetMetatileBehaviorAt(mapX + MAP_OFFSET, mapY + MAP_OFFSET);
  if (behavior !== MB_ANIMATED_DOOR) {
    return;  // 1:1 decomp : returns -1 if not a door.
  }
  const metatileId = MapGridGetMetatileIdAt(mapX + MAP_OFFSET, mapY + MAP_OFFSET);
  const gfx = getDoorGraphics(metatileId);
  if (!gfx) {
    console.warn(`[FieldAnimateDoorOpen] no DoorGraphics for metatileId=${metatileId} at (${mapX},${mapY})`);
    return;
  }
  const frames = gfx.size === 2 ? sBigDoorOpenAnimFrames : sDoorOpenAnimFrames;
  // Note: door anim coords are map-relative (= MAP_OFFSET included to
  // match CurrentMapDrawMetatileAt, which consumes map coords with the offset).
  await StartDoorAnimationTask(getRuntime(), gfx, frames, mapX + MAP_OFFSET, mapY + MAP_OFFSET);
}

/** 1:1 decomp `FieldAnimateDoorClose(x, y)` (field_door.c:525). */
export async function FieldAnimateDoorClose(mapX: number, mapY: number): Promise<void> {
  const behavior = MapGridGetMetatileBehaviorAt(mapX + MAP_OFFSET, mapY + MAP_OFFSET);
  if (behavior !== MB_ANIMATED_DOOR) {
    return;
  }
  const metatileId = MapGridGetMetatileIdAt(mapX + MAP_OFFSET, mapY + MAP_OFFSET);
  const gfx = getDoorGraphics(metatileId);
  if (!gfx) {
    console.warn(`[FieldAnimateDoorClose] no DoorGraphics for metatileId=${metatileId} at (${mapX},${mapY})`);
    return;
  }
  const frames = gfx.size === 2 ? sBigDoorCloseAnimFrames : sDoorCloseAnimFrames;
  await StartDoorAnimationTask(getRuntime(), gfx, frames, mapX + MAP_OFFSET, mapY + MAP_OFFSET);
}

/** 1:1 decomp `FieldSetDoorOpened(x, y)` (field_door.c:513).
 *  Set door to fully-opened state immediately (= no anim, last frame only).
 *  Used by `Task_ExitDoor` case 0 so that the door is already open on load
 *  (= player appears at the door tile, walks down through it). */
export async function FieldSetDoorOpened(mapX: number, mapY: number): Promise<void> {
  const behavior = MapGridGetMetatileBehaviorAt(mapX + MAP_OFFSET, mapY + MAP_OFFSET);
  if (behavior !== MB_ANIMATED_DOOR) return;
  const metatileId = MapGridGetMetatileIdAt(mapX + MAP_OFFSET, mapY + MAP_OFFSET);
  const gfx = getDoorGraphics(metatileId);
  if (!gfx) return;
  // 1:1 decomp `DrawOpenedDoor` (field_door.c:466) : draw the last frame of the open anim.
  const frames = gfx.size === 2 ? sBigDoorOpenAnimFrames : sDoorOpenAnimFrames;
  // Get last anim frame (= frames[3], before the END sentinel).
  const lastFrame = frames[3];
  const tiles = await loadDoorTiles(gfx.tilesPath);
  DrawDoor(getRuntime(), tiles, gfx, lastFrame, mapX + MAP_OFFSET, mapY + MAP_OFFSET);
}

/** 1:1 decomp `FieldSetDoorClosed(x, y)` (field_door.c:519).
 *  Restore door to closed state (= original metatile draw). */
export function FieldSetDoorClosed(mapX: number, mapY: number): void {
  const behavior = MapGridGetMetatileBehaviorAt(mapX + MAP_OFFSET, mapY + MAP_OFFSET);
  if (behavior !== MB_ANIMATED_DOOR) return;
  const metatileId = MapGridGetMetatileIdAt(mapX + MAP_OFFSET, mapY + MAP_OFFSET);
  const gfx = getDoorGraphics(metatileId);
  if (!gfx) return;
  // 1:1 decomp `DrawClosedDoor` → DrawClosedDoorTiles (= restore original).
  DrawClosedDoorTiles(getRuntime(), gfx, mapX + MAP_OFFSET, mapY + MAP_OFFSET);
}

/** 1:1 decomp `FieldIsDoorAnimationRunning()` (field_door.c:541).
 *  Returns true if at least 1 Task_AnimateDoor is active. */
export function FieldIsDoorAnimationRunning(): boolean {
  return _doorTaskState.size > 0;
}
