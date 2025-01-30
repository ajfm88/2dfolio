import Phaser from 'phaser';
// Native GBA resolution (240×160). LOCAL constants: importing from harness/main
// (the bundle's ENTRY) re-injected the whole main subtree into the graph of THIS
// module → cascading ESM/TDZ cycles (« Cannot access 'X' before initialization »
// at boot, diagnosed in the workstream on egg hatching 2026-07-02).
const GAME_W = 240;
const GAME_H = 160;

export interface TilesetPairInfo {
  primaryTileset: string;
  secondaryTileset: string | null;
  atlasCols: number;
  atlasRows: number;
  atlasWidth: number;
  atlasHeight: number;
  totalMetatiles: number;
  numPrimaryMetatiles: number;
  numSecondaryMetatiles: number;
  primaryMetatileIdStart: number;
  secondaryMetatileIdStart: number;
}

export interface LoadedTilemap {
  lowerLayer: Phaser.Tilemaps.TilemapLayer;
  upperLayer: Phaser.Tilemaps.TilemapLayer;
  /** Layer 3: upper tiles of the NORMAL/SPLIT metatiles — covers the player (tree tops).
   *  Cf. METATILE_LAYER_TYPE_* (include/global.fieldmap.h:49). */
  upperCoverLayer: Phaser.Tilemaps.TilemapLayer;
  collisions: number[][];
  /** Behavior metatile per tile (cf. include/constants/metatile_behaviors.h).
   *  0 = MB_NORMAL. Lets you tell apart doors/stairs/grass/water. */
  behaviors: number[][];
  widthTiles: number;
  heightTiles: number;
  widthPx: number;
  heightPx: number;
}

/** Metatile behavior IDs 1:1 decomp `include/constants/metatile_behaviors.h`.
 *  Re-export from the auto-extracted ENUM_MB_0 to guarantee alignment with
 *  the source decomp (= single source of truth).
 *
 *  Historical note: before this alignment, these constants were hardcoded
 *  with hex values (= MB_BATTLE_PYRAMID_WARP=0x12, etc.) that drifted from the
 *  real enum values (= MB_BATTLE_PYRAMID_WARP=13). Latent bug: tile
 *  collision wrong for these metatiles. Fix audit Opus session 102. */
import { ENUM_MB_0 } from '../../../include/constants/metatile_behaviors';
export const MB_NORMAL                     = ENUM_MB_0.MB_NORMAL;
export const MB_TALL_GRASS                 = ENUM_MB_0.MB_TALL_GRASS;
export const MB_LONG_GRASS                 = ENUM_MB_0.MB_LONG_GRASS;
export const MB_BATTLE_PYRAMID_WARP        = ENUM_MB_0.MB_BATTLE_PYRAMID_WARP;
export const MB_MOSSDEEP_GYM_WARP          = ENUM_MB_0.MB_MOSSDEEP_GYM_WARP;
export const MB_MT_PYRE_HOLE               = ENUM_MB_0.MB_MT_PYRE_HOLE;
export const MB_LAVARIDGE_GYM_B1F_WARP     = ENUM_MB_0.MB_LAVARIDGE_GYM_B1F_WARP;
// Directional impassables — 1:1 decomp `IsEastBlocked/IsWestBlocked/etc.`
// (metatile_behavior.c:933-977). They block when the player tries to leave this
// tile in the given dir (= used by IsMetatileDirectionallyImpassable
// via gOppositeDirectionBlockedMetatileFuncs).
export const MB_IMPASSABLE_EAST            = ENUM_MB_0.MB_IMPASSABLE_EAST;
export const MB_IMPASSABLE_WEST            = ENUM_MB_0.MB_IMPASSABLE_WEST;
export const MB_IMPASSABLE_NORTH           = ENUM_MB_0.MB_IMPASSABLE_NORTH;
export const MB_IMPASSABLE_SOUTH           = ENUM_MB_0.MB_IMPASSABLE_SOUTH;
export const MB_IMPASSABLE_NORTHEAST       = ENUM_MB_0.MB_IMPASSABLE_NORTHEAST;
export const MB_IMPASSABLE_NORTHWEST       = ENUM_MB_0.MB_IMPASSABLE_NORTHWEST;
export const MB_IMPASSABLE_SOUTHEAST       = ENUM_MB_0.MB_IMPASSABLE_SOUTHEAST;
export const MB_IMPASSABLE_SOUTHWEST       = ENUM_MB_0.MB_IMPASSABLE_SOUTHWEST;
// Ledges (= jump 1-way drop) — 1:1 decomp `IsJumpEast/IsJumpWest/etc.`
// (metatile_behavior.c:143-173). The player jumps if they walk in this direction
// from these tiles.
export const MB_JUMP_EAST                  = ENUM_MB_0.MB_JUMP_EAST;
export const MB_JUMP_WEST                  = ENUM_MB_0.MB_JUMP_WEST;
export const MB_JUMP_NORTH                 = ENUM_MB_0.MB_JUMP_NORTH;
export const MB_JUMP_SOUTH                 = ENUM_MB_0.MB_JUMP_SOUTH;
export const MB_JUMP_NORTHEAST             = ENUM_MB_0.MB_JUMP_NORTHEAST;
export const MB_JUMP_NORTHWEST             = ENUM_MB_0.MB_JUMP_NORTHWEST;
export const MB_JUMP_SOUTHEAST             = ENUM_MB_0.MB_JUMP_SOUTHEAST;
export const MB_JUMP_SOUTHWEST             = ENUM_MB_0.MB_JUMP_SOUTHWEST;
export const MB_NON_ANIMATED_DOOR          = ENUM_MB_0.MB_NON_ANIMATED_DOOR;
export const MB_LADDER                     = ENUM_MB_0.MB_LADDER;
export const MB_EAST_ARROW_WARP            = ENUM_MB_0.MB_EAST_ARROW_WARP;
export const MB_WEST_ARROW_WARP            = ENUM_MB_0.MB_WEST_ARROW_WARP;
export const MB_NORTH_ARROW_WARP           = ENUM_MB_0.MB_NORTH_ARROW_WARP;
export const MB_SOUTH_ARROW_WARP           = ENUM_MB_0.MB_SOUTH_ARROW_WARP;
export const MB_CRACKED_FLOOR_HOLE         = ENUM_MB_0.MB_CRACKED_FLOOR_HOLE;
export const MB_AQUA_HIDEOUT_WARP          = ENUM_MB_0.MB_AQUA_HIDEOUT_WARP;
export const MB_LAVARIDGE_GYM_1F_WARP      = ENUM_MB_0.MB_LAVARIDGE_GYM_1F_WARP;
export const MB_ANIMATED_DOOR              = ENUM_MB_0.MB_ANIMATED_DOOR;
export const MB_UP_ESCALATOR               = ENUM_MB_0.MB_UP_ESCALATOR;
export const MB_DOWN_ESCALATOR             = ENUM_MB_0.MB_DOWN_ESCALATOR;
export const MB_WATER_DOOR                 = ENUM_MB_0.MB_WATER_DOOR;
export const MB_WATER_SOUTH_ARROW_WARP     = ENUM_MB_0.MB_WATER_SOUTH_ARROW_WARP;
export const MB_DEEP_SOUTH_WARP            = ENUM_MB_0.MB_DEEP_SOUTH_WARP;
export const MB_SECRET_BASE_BREAKABLE_DOOR = ENUM_MB_0.MB_SECRET_BASE_BREAKABLE_DOOR;
export const MB_IMPASSABLE_SOUTH_AND_NORTH = ENUM_MB_0.MB_IMPASSABLE_SOUTH_AND_NORTH;
export const MB_IMPASSABLE_WEST_AND_EAST   = ENUM_MB_0.MB_IMPASSABLE_WEST_AND_EAST;

import type { Facing } from './character-anims';

/** Door (house entrance/exit). On arrival, the auto-step DOWN is performed.
 *  Cf. `MetatileBehavior_IsWarpDoor` of the decomp. */
export function isDoorWarp(behavior: number): boolean {
  return behavior === MB_NON_ANIMATED_DOOR
      || behavior === MB_ANIMATED_DOOR
      || behavior === MB_WATER_DOOR;
}

/** Animated door (opening animation frame by frame when warping).
 *  Cf. `MetatileBehavior_IsWarpDoor` of the decomp. */
export function isAnimatedDoor(behavior: number): boolean {
  return behavior === MB_ANIMATED_DOOR;
}

/** Tile that warps INSTANTLY on step (no need to push an extra direction):
 *  ladders, escalators, AquaHideout, Lavaridge gym, and the non-animated doors.
 *  Cf. `IsWarpMetatileBehavior` + instant-warp branches in field_control_avatar.c. */
export function isInstantStepWarp(behavior: number): boolean {
  return behavior === MB_LADDER
      || behavior === MB_NON_ANIMATED_DOOR
      || behavior === MB_WATER_DOOR
      || behavior === MB_DEEP_SOUTH_WARP
      || behavior === MB_UP_ESCALATOR
      || behavior === MB_DOWN_ESCALATOR
      || behavior === MB_AQUA_HIDEOUT_WARP
      || behavior === MB_LAVARIDGE_GYM_1F_WARP
      || behavior === MB_LAVARIDGE_GYM_B1F_WARP
      || behavior === MB_MOSSDEEP_GYM_WARP
      || behavior === MB_BATTLE_PYRAMID_WARP;
}

/** Arrow warp: a tile that warps ONLY if the player pushes the direction of the arrow
 *  while standing on the tile (heldDirection == arrow direction). This is the
 *  behaviour of the house "exit mats" (MB_SOUTH_ARROW_WARP). */
export function isArrowWarp(behavior: number): boolean {
  return behavior === MB_EAST_ARROW_WARP
      || behavior === MB_WEST_ARROW_WARP
      || behavior === MB_NORTH_ARROW_WARP
      || behavior === MB_SOUTH_ARROW_WARP
      || behavior === MB_WATER_SOUTH_ARROW_WARP;
}

/** Direction to hold/push for an arrow warp to trigger. */
export function getArrowWarpDirection(behavior: number): Facing | null {
  switch (behavior) {
    case MB_EAST_ARROW_WARP: return 'right';
    case MB_WEST_ARROW_WARP: return 'left';
    case MB_NORTH_ARROW_WARP: return 'up';
    case MB_SOUTH_ARROW_WARP:
    case MB_WATER_SOUTH_ARROW_WARP: return 'down';
    default: return null;
  }
}

/**
 * Convert a game metatile ID (0..1023) to the atlas position used by our
 * pre-rendered metatile atlases. Primary metatiles occupy ids 0..numPrimary-1
 * and sit at atlas positions 0..numPrimary-1. Secondary metatiles live in the
 * game's 512..511+numSecondary id space, and sit in the atlas right after the
 * primary block.
 */
function metatileIdToAtlasPos(gameId: number, info: TilesetPairInfo): number {
  if (gameId < 512) return gameId < info.numPrimaryMetatiles ? gameId : -1;
  const offset = gameId - 512;
  if (offset >= info.numSecondaryMetatiles) return -1;
  return info.numPrimaryMetatiles + offset;
}

/**
 * Build the two Phaser tilemap layers (lower + upper) for the given layout.
 *
 * Preconditions — these assets must have been preloaded in the scene:
 *   - 'metatiles-lower' : atlas image
 *   - 'metatiles-upper' : atlas image
 *   - 'pair-info'       : TilesetPairInfo JSON
 *   - 'map-bin'         : raw map.bin as an ArrayBuffer (use this.load.binary)
 */
/** Cache keys for buildTilemap. All optional, with defaults for
 *  backward-compat. To render several maps at once (seamless world),
 *  pass unique keys per map (e.g. `pair-info-${mapName}`). */
export interface TilemapKeys {
  pairInfo?: string;
  mapBin?: string;
  attrsPrimary?: string;
  attrsSecondary?: string;
  metatilesLower?: string;
  metatilesUpper?: string;
  /** Pixel offset of the layers (used to position adjacent maps in the world). */
  offsetX?: number;
  offsetY?: number;
}

export function buildTilemap(
  scene: Phaser.Scene,
  widthTiles: number,
  heightTiles: number,
  keys: TilemapKeys = {}
): LoadedTilemap {
  const k = {
    pairInfo: keys.pairInfo ?? 'pair-info',
    mapBin: keys.mapBin ?? 'map-bin',
    attrsPrimary: keys.attrsPrimary ?? 'attrs-primary',
    attrsSecondary: keys.attrsSecondary ?? 'attrs-secondary',
    metatilesLower: keys.metatilesLower ?? 'metatiles-lower',
    metatilesUpper: keys.metatilesUpper ?? 'metatiles-upper',
    offsetX: keys.offsetX ?? 0,
    offsetY: keys.offsetY ?? 0,
  };
  const info = scene.cache.json.get(k.pairInfo) as TilesetPairInfo;
  const mapBinRaw = scene.cache.binary.get(k.mapBin) as ArrayBuffer;
  const mapBinView = new DataView(mapBinRaw);

  // Behaviors + layerType per global metatile id (0..1023). Read from the .bin
  // attributes of both tilesets. Format: u16 per metatile, bits 0-11 = behavior,
  // bits 12-15 = layerType (0=NORMAL covers player, 1=COVERED no cover, 2=SPLIT covers).
  // Cf. include/global.fieldmap.h:36-53.
  const behaviorByMetatileId = new Uint8Array(1024);
  const layerTypeByMetatileId = new Uint8Array(1024);
  const readAttrs = (key: string, idStart: number, count: number) => {
    const buf = scene.cache.binary.get(key) as ArrayBuffer | undefined;
    if (!buf) return;
    const v = new DataView(buf);
    for (let i = 0; i < count && i * 2 + 1 < buf.byteLength; i++) {
      const attr = v.getUint16(i * 2, true);
      behaviorByMetatileId[idStart + i] = attr & 0xFF;
      layerTypeByMetatileId[idStart + i] = (attr >> 12) & 0x0F;
    }
  };
  readAttrs(k.attrsPrimary, info.primaryMetatileIdStart, info.numPrimaryMetatiles);
  readAttrs(k.attrsSecondary, info.secondaryMetatileIdStart, info.numSecondaryMetatiles);

  // Build data grids (atlas positions) + collisions + behaviors.
  // 3 grids : lower (always), upperLow (COVERED), upperHigh (NORMAL/SPLIT).
  // Per metatile, the upper sub-tiles go EITHER into upperLow (under the player)
  // OR into upperHigh (covers the player), depending on layerType.
  const dataGrid: number[][] = [];
  const upperLowGrid: number[][] = [];   // COVERED → under the player
  const upperHighGrid: number[][] = [];  // NORMAL/SPLIT → covers the player
  const collisions: number[][] = [];
  const behaviors: number[][] = [];
  for (let y = 0; y < heightTiles; y++) {
    const dataRow: number[] = [];
    const upLowRow: number[] = [];
    const upHighRow: number[] = [];
    const collRow: number[] = [];
    const behRow: number[] = [];
    for (let x = 0; x < widthTiles; x++) {
      const byteIdx = (y * widthTiles + x) * 2;
      if (byteIdx + 1 >= mapBinRaw.byteLength) {
        dataRow.push(-1);
        upLowRow.push(-1);
        upHighRow.push(-1);
        collRow.push(1);
        behRow.push(0);
        continue;
      }
      const entry = mapBinView.getUint16(byteIdx, true);
      const metatileId = entry & 0x03FF;
      const collision = (entry >> 10) & 0x03;
      const atlasPos = metatileIdToAtlasPos(metatileId, info);
      const layerType = layerTypeByMetatileId[metatileId] ?? 0;
      dataRow.push(atlasPos);
      // METATILE_LAYER_TYPE_COVERED (1) → upper sub-tiles LOW depth (under the player).
      // NORMAL (0) / SPLIT (2) → upper sub-tiles HIGH depth (covers the player).
      if (layerType === 1) {
        upLowRow.push(atlasPos);
        upHighRow.push(-1);
      } else {
        upLowRow.push(-1);
        upHighRow.push(atlasPos);
      }
      collRow.push(collision > 0 ? 1 : 0);
      behRow.push(behaviorByMetatileId[metatileId] ?? 0);
    }
    dataGrid.push(dataRow);
    upperLowGrid.push(upLowRow);
    upperHighGrid.push(upHighRow);
    collisions.push(collRow);
    behaviors.push(behRow);
  }

  // Phaser tilemap from data
  const map = scene.make.tilemap({
    data: dataGrid,
    tileWidth: 16,
    tileHeight: 16,
    width: widthTiles,
    height: heightTiles
  });
  // Tileset name must be unique per addTilesetImage (otherwise Phaser rejects it)
  const lowerTS = map.addTilesetImage(k.metatilesLower, k.metatilesLower, 16, 16, 0, 0)!;
  const lowerLayer = map.createLayer(0, lowerTS, k.offsetX, k.offsetY)!;
  lowerLayer.setDepth(0);

  // Upper-LOW : metatiles COVERED (player walks OVER them, ex. small flowers).
  const upperLowMap = scene.make.tilemap({
    data: upperLowGrid, tileWidth: 16, tileHeight: 16, width: widthTiles, height: heightTiles
  });
  const upperLowTS = upperLowMap.addTilesetImage(k.metatilesUpper + '-lo', k.metatilesUpper, 16, 16, 0, 0)!;
  const upperLayer = upperLowMap.createLayer(0, upperLowTS, k.offsetX, k.offsetY)!;
  upperLayer.setDepth(10); // under the player (~120)

  // Upper-HIGH: metatiles NORMAL/SPLIT (cover the player, ex. tree tops).
  const upperHighMap = scene.make.tilemap({
    data: upperHighGrid, tileWidth: 16, tileHeight: 16, width: widthTiles, height: heightTiles
  });
  const upperHighTS = upperHighMap.addTilesetImage(k.metatilesUpper + '-hi', k.metatilesUpper, 16, 16, 0, 0)!;
  const upperCoverLayer = upperHighMap.createLayer(0, upperHighTS, k.offsetX, k.offsetY)!;
  upperCoverLayer.setDepth(100000); // covers the player (cf. GBA behavior)

  return {
    lowerLayer,
    upperLayer,
    upperCoverLayer,
    collisions,
    behaviors,
    widthTiles,
    heightTiles,
    widthPx: widthTiles * 16,
    heightPx: heightTiles * 16
  };
}

/**
 * Builds a 32×32 pattern from border.bin (8 bytes = 2×2 metatiles),
 * and repeats it around the map via a Phaser TileSprite to fill
 * the off-map areas (behaviour faithful to the original game).
 */
export function buildBorderTileSprite(
  scene: Phaser.Scene,
  widthPx: number,
  heightPx: number
): Phaser.GameObjects.TileSprite {
  const info = scene.cache.json.get('pair-info') as TilesetPairInfo;
  const borderRaw = scene.cache.binary.get('border-bin') as ArrayBuffer;
  const view = new DataView(borderRaw);

  // Composes a 32×32 canvas by copying the 4 metatiles from the lower atlas.
  const lowerAtlas = scene.textures.get('metatiles-lower').getSourceImage() as HTMLImageElement;
  const upperAtlas = scene.textures.get('metatiles-upper').getSourceImage() as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;

  for (let i = 0; i < 4; i++) {
    if (i * 2 + 1 >= borderRaw.byteLength) break;
    const entry = view.getUint16(i * 2, true);
    const metatileId = entry & 0x03FF;
    const atlasPos = metatileIdToAtlasPos(metatileId, info);
    if (atlasPos < 0) continue;
    const sx = (atlasPos % info.atlasCols) * 16;
    const sy = Math.floor(atlasPos / info.atlasCols) * 16;
    const dx = (i % 2) * 16;
    const dy = Math.floor(i / 2) * 16;
    ctx.drawImage(lowerAtlas, sx, sy, 16, 16, dx, dy, 16, 16);
    ctx.drawImage(upperAtlas, sx, sy, 16, 16, dx, dy, 16, 16);
  }

  const key = 'border-tile';
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas);

  // TileSprite much larger than the map, centered on it: covers the
  // camera overflow. We place it at depth -1 so that it is under the
  // tilemap layers.
  const extraW = GAME_W * 2;
  const extraH = GAME_H * 2;
  const ts = scene.add.tileSprite(
    -extraW,
    -extraH,
    widthPx + extraW * 2,
    heightPx + extraH * 2,
    key
  );
  ts.setOrigin(0, 0);
  ts.setDepth(-1);
  return ts;
}
