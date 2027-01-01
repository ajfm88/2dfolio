import type { Direction, MapData, MapConnection, Blockset, CollisionData, HiddenEvent, WarpData } from '../core';
import { TILE_SIZE, BLOCK_SIZE, BLOCK_PX, GB_WIDTH, GB_HEIGHT } from '../core';
import { drawTile, getLoadedRawImageData, getRawImageData, loadTileset, loadTilesetTransparent,
  setAnimatedTilePixels, setSpinnerTilePixels } from '../renderer';
import { loadTileAnimationHeader, resetAnimatedTilePatterns, setFlowerTilePatterns, tileBytesFromGrayscale } from './tile_animation';
import { preloadHealingMachineGraphics } from './healing_machine';
import type { SpinnerData, SpinnerMapData } from '../rom/extractors/spinners';
const TILESET_FILES: Record<string, string> = {
  OVERWORLD: 'overworld', REDS_HOUSE_1: 'reds_house', REDS_HOUSE_2: 'reds_house',
  HOUSE: 'house', LAB: 'lab', MART: 'pokecenter', POKECENTER: 'pokecenter',
  GYM: 'gym', FOREST: 'forest', FOREST_GATE: 'gate', MUSEUM: 'gate',
  UNDERGROUND: 'underground', GATE: 'gate', SHIP: 'ship', SHIP_PORT: 'ship_port',
  CEMETERY: 'cemetery', INTERIOR: 'interior', CAVERN: 'cavern', LOBBY: 'lobby',
  MANSION: 'mansion', CLUB: 'club', FACILITY: 'facility', PLATEAU: 'plateau',
  DOJO: 'gym', BEACH_HOUSE: 'beach_house',
};

const TILESET_BLOCKSET: Record<string, string> = {
  OVERWORLD: 'overworld', REDS_HOUSE_1: 'reds_house', REDS_HOUSE_2: 'reds_house',
  HOUSE: 'house', LAB: 'lab', DOJO: 'gym', GYM: 'gym',
  MART: 'pokecenter', POKECENTER: 'pokecenter',
  FOREST: 'forest', FOREST_GATE: 'gate', MUSEUM: 'gate', GATE: 'gate',
};

// Grass tile IDs per tileset (for wild encounter triggering)
const GRASS_TILES: Record<string, number> = {
  OVERWORLD: 0x52,
  FOREST: 0x20,
  PLATEAU: 0x45,
};

// Door tile IDs per tileset (from data/tilesets/door_tile_ids.asm).
// When the player warps onto one of these tiles, they auto-step one tile down
// (matching assembly PlayerStepOutFromDoor → IsPlayerStandingOnDoorTile).
const DOOR_TILES: Record<string, number[]> = {
  OVERWORLD:    [0x1B, 0x58],
  FOREST:       [0x3A],
  MART:         [0x5E],
  HOUSE:        [0x54],
  FOREST_GATE:  [0x3B],
  MUSEUM:       [0x3B],
  GATE:         [0x3B],
  SHIP:         [0x1E],
  LOBBY:        [0x1C, 0x38, 0x1A],
  MANSION:      [0x1A, 0x1C, 0x53],
  LAB:          [0x34],
  FACILITY:     [0x43, 0x58, 0x1B],
  PLATEAU:      [0x3B, 0x1B],
  INTERIOR:     [0x04, 0x15],
};

// wTilesetTalkingOverTiles: each tileset header's three counter tiles (data/tilesets/tileset_headers.asm).
// A tileset that isn't listed has none.
export const COUNTER_TILES: Record<string, number[]> = {
  MART:         [0x18, 0x19, 0x1E],
  DOJO:         [0x3A],
  POKECENTER:   [0x18, 0x19, 0x1E],
  GYM:          [0x3A],
  FOREST_GATE:  [0x17, 0x32],
  MUSEUM:       [0x17, 0x32],
  GATE:         [0x17, 0x32],
  CEMETERY:     [0x12],
  LOBBY:        [0x15, 0x36],
  CLUB:         [0x07, 0x17],
  FACILITY:     [0x12],
};

// Tiles that trigger an immediate warp when stepped on (no second press needed).
// Union of door_tile_ids.asm + warp_tile_ids.asm per tileset.
// Tiles NOT in this list at warp positions require pressing a direction again to warp
// (matches original CheckWarpsNoCollision → IsPlayerStandingOnDoorTileOrWarpTile logic).
const INSTANT_WARP_TILES: Record<string, number[]> = {
  OVERWORLD:    [0x1B, 0x58],
  REDS_HOUSE_1: [0x1A, 0x1C],
  REDS_HOUSE_2: [0x1A, 0x1C],
  MART:         [0x5E],
  POKECENTER:   [0x5E],
  FOREST:       [0x3A, 0x5A, 0x5C],
  HOUSE:        [0x54, 0x5C, 0x32],
  GYM:          [0x4A],
  DOJO:         [0x4A],
  FOREST_GATE:  [0x3B, 0x1A, 0x1C],
  MUSEUM:       [0x3B, 0x1A, 0x1C],
  GATE:         [0x3B, 0x1A, 0x1C],
  LAB:          [0x34],
  SHIP:         [0x1E, 0x37, 0x39, 0x4A],
  LOBBY:        [0x1A, 0x1C, 0x38],
  MANSION:      [0x1A, 0x1C, 0x53],
  FACILITY:     [0x43, 0x58, 0x1B, 0x20, 0x13],
  CEMETERY:     [0x1B, 0x13],
  UNDERGROUND:  [0x13],
  PLATEAU:      [0x1B, 0x3B],
  INTERIOR:     [0x04, 0x15, 0x55],
  CAVERN:       [0x18, 0x1A, 0x22],
};

// IsPlayerStandingOnWarpPadOrHole (data/tilesets/warp_pad_hole_tile_ids.asm):
// only the value-1 rows are warp pads. The two hole tiles keep their ordinary path.
const WARP_PAD_TILES: Record<string, number[]> = {
  FACILITY: [0x20],
  INTERIOR: [0x55],
};

// ExtraWarpCheck's function 2 tilesets (home/overworld.asm). The named map exceptions
// also use function 2; keep the list together so later maps do not inherit function 1.
const FUNCTION_2_WARP_TILESETS: ReadonlySet<string> = new Set(['OVERWORLD', 'SHIP', 'SHIP_PORT', 'PLATEAU']);
const FUNCTION_2_WARP_MAPS: ReadonlySet<string> = new Set([
  'RocketHideoutB1F', 'RocketHideoutB2F', 'RocketHideoutB4F', 'RockTunnel1F',
]);

// These maps carry BIT_STANDING_ON_WARP across a map load. Keep separate from the full
// ExtraWarpCheck map set: the bit's behavior is limited to ship maps and SSAnne3F.
const EXTRA_WARP_TILESETS: ReadonlySet<string> = new Set(['SHIP', 'SHIP_PORT']);
const WARP_CARPET_TILES: Record<Direction, readonly number[]> = {
  down: [0x01, 0x12, 0x17, 0x3d, 0x04, 0x18, 0x33],
  up: [0x01, 0x5c],
  left: [0x1a, 0x4b],
  right: [0x0f, 0x4e],
};

// Ledge tiles: [direction, tile_standing_on, ledge_tile_in_front]
// From data/tilesets/ledge_tiles.asm — OVERWORLD tileset only
type LedgeDirection = 'down' | 'left' | 'right';
const LEDGE_TILES: [LedgeDirection, number, number][] = [
  ['down',  0x2C, 0x37],
  ['down',  0x39, 0x36],
  ['down',  0x39, 0x37],
  ['left',  0x2C, 0x27],
  ['left',  0x39, 0x27],
  ['right', 0x2C, 0x0D],
  ['right', 0x2C, 0x1D],
  ['right', 0x39, 0x0D],
];

// BookshelfTileIDs (data/tilesets/bookshelf_tile_ids.asm): tileset, tile, predef label.
const BOOKSHELF_TILES: Record<string, [number, string][]> = {
  PLATEAU:    [[0x30, 'IndigoPlateauStatues']],
  HOUSE:      [[0x3D, 'TownMapText'], [0x1E, 'BookOrSculptureText']],
  MANSION:    [[0x32, 'BookOrSculptureText']],
  REDS_HOUSE_1: [[0x32, 'BookOrSculptureText']],
  LAB:        [[0x28, 'BookOrSculptureText']],
  LOBBY:      [[0x16, 'ElevatorText'], [0x50, 'PokemonStuffText'], [0x52, 'PokemonStuffText']],
  GYM:        [[0x1D, 'BookOrSculptureText']],
  DOJO:       [[0x1D, 'BookOrSculptureText']],
  GATE:       [[0x22, 'BookOrSculptureText']],
  MART:       [[0x54, 'PokemonStuffText'], [0x55, 'PokemonStuffText']],
  POKECENTER: [[0x54, 'PokemonStuffText'], [0x55, 'PokemonStuffText']],
  SHIP:       [[0x36, 'BookOrSculptureText']],
};

const COLLISION_NAMES: Record<string, string> = {
  OVERWORLD: 'Overworld', REDS_HOUSE_1: 'RedsHouse2', REDS_HOUSE_2: 'RedsHouse2',
  HOUSE: 'House', LAB: 'Lab', MART: 'Pokecenter', POKECENTER: 'Pokecenter',
  GYM: 'Gym', FOREST: 'Forest', FOREST_GATE: 'Gate', MUSEUM: 'Gate',
  UNDERGROUND: 'Underground', GATE: 'Gate', SHIP: 'Ship', SHIP_PORT: 'ShipPort',
  CEMETERY: 'Cemetery', INTERIOR: 'Interior', CAVERN: 'Cavern', LOBBY: 'Lobby',
  MANSION: 'Mansion', CLUB: 'Club', FACILITY: 'Facility', PLATEAU: 'Plateau',
  DOJO: 'Gym', BEACH_HOUSE: 'BeachHouse',
};

async function fetchJson<T>(url: string): Promise<T> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch ${url}: ${resp.status} ${resp.statusText}`);
  return resp.json();
}

// Asset caches
const blocksetCache = new Map<string, Blockset>();
const mapDataCache = new Map<string, MapData>();
let collisionData: CollisionData | null = null;
let tileAnimationAssets: Promise<{ flags: Record<string, number>; flowers: number[][] }> | null = null;
let spinnerAssets: Promise<SpinnerData> | null = null;

function loadTileAnimationAssets(): Promise<{ flags: Record<string, number>; flowers: number[][] }> {
  tileAnimationAssets ??= Promise.all([
    fetchJson<Record<string, number>>('tileset_animations.json'),
    fetchJson<number[][]>('flower_tiles.json'),
  ]).then(([flags, flowers]) => ({ flags, flowers }));
  return tileAnimationAssets;
}

function loadSpinnerAssets(): Promise<SpinnerData> {
  spinnerAssets ??= fetchJson<SpinnerData>('spinner_arrows.json');
  return spinnerAssets;
}

// Loaded connection data for rendering adjacent maps at edges
interface LoadedConnection {
  direction: 'north' | 'south' | 'east' | 'west';
  offset: number;
  mapData: MapData;
  blockset: Blockset;
}

// FIRST_INDOOR_MAP follows the eleven towns and Routes 1–25. Forest maps are
// numerically indoor; TryDoWildEncounter treats the FOREST tileset separately.
const OUTDOOR_MAPS: ReadonlySet<string> = new Set([
  'PalletTown', 'ViridianCity', 'PewterCity', 'CeruleanCity', 'LavenderTown',
  'VermilionCity', 'CeladonCity', 'FuchsiaCity', 'CinnabarIsland', 'IndigoPlateau', 'SaffronCity',
  'Route1', 'Route2', 'Route3', 'Route4', 'Route5', 'Route6', 'Route7', 'Route8',
  'Route9', 'Route10', 'Route11', 'Route12', 'Route13', 'Route14', 'Route15',
  'Route16', 'Route17', 'Route18', 'Route19', 'Route20', 'Route21', 'Route22',
  'Route23', 'Route24', 'Route25',
]);

export class GameMap {
  get isIndoor(): boolean { return this.mapData !== null && !OUTDOOR_MAPS.has(this.mapData.name); }

  mapData: MapData | null = null;
  tileset: HTMLCanvasElement | null = null;
  private tilesetTransparent: HTMLCanvasElement | null = null;
  blockset: Blockset | null = null;
  collisionTiles: Set<number> = new Set();
  private activeWarpCount = 0;
  /** Runtime wWarpEntries overrides. Cached MapData.warps stays immutable across visits. */
  private warpDestinations = new Map<number, Pick<WarpData, 'destMap' | 'destWarpId'>>();
  private connectedMaps: LoadedConnection[] = [];
  private tilePatternUrl = '';
  private spinnerMap: SpinnerMapData | null = null;
  private spinnerTransfers: SpinnerData['facility'] | null = null;
  private spinnerFacingDirections: number[] = [];
  private spinnerAnimationTiles: Uint8Array[] = [];
  private spinnerTilesetTiles = new Map<number, Uint8Array>();
  private tileAnimationFlags = 0;
  get hasTileAnimation(): boolean { return this.tileAnimationFlags !== 0; }
  /** wOverworldMap replacements for this load, including connected-edge coordinates. */
  private replacedBlocks = new Map<string, number>();
  private viewRedraw: { left: number; top: number; cells: number[] } | null = null;

  async load(mapName: string): Promise<void> {
    // Only spinner maps can leave cached arrow overrides behind. Keep this
    // outside the ordinary map path so callers that stub the renderer for
    // unrelated maps do not need spinner-specific exports.
    if (this.spinnerTransfers && this.tilePatternUrl) setSpinnerTilePixels(this.tilePatternUrl, []);
    this.spinnerMap = null;
    this.spinnerTransfers = null;
    this.spinnerFacingDirections = [];
    this.spinnerAnimationTiles = [];
    this.spinnerTilesetTiles.clear();

    // Load collision data (once)
    if (!collisionData) {
      collisionData = await fetchJson<CollisionData>('collision_tiles.json');
    }

    // Load map JSON
    if (!mapDataCache.has(mapName)) {
      mapDataCache.set(mapName, await fetchJson<MapData>(`maps/${mapName}.json`));
    }
    this.mapData = mapDataCache.get(mapName)!;
    this.warpDestinations.clear();
    this.replacedBlocks.clear(); // LoadTileBlockMap installs a fresh wOverworldMap.
    this.endViewRedraw();
    this.activeWarpCount = this.mapData.warps?.length ?? 0;
    // The D4 extraction must leave CeladonCity.json byte-for-byte intact. Its ROM
    // destination $87 was previously emitted as UnknownMap_135; resolve that one
    // front-door warp at load time now that GameCorner is implemented.
    if (mapName === 'CeladonCity') {
      const index = this.mapData.warps?.findIndex(w => w.x === 28 && w.y === 19 && w.destMap === 'UnknownMap_135') ?? -1;
      if (index >= 0) this.setWarpDestination(index, { destMap: 'GameCorner', destWarpId: 0 });
      const prizeRoom = this.mapData.warps?.findIndex(w => w.x === 33 && w.y === 19 && w.destMap === 'UnknownMap_137') ?? -1;
      if (prizeRoom >= 0) this.setWarpDestination(prizeRoom, { destMap: 'GameCornerPrizeRoom', destWarpId: 0 });
    }

    const animationAssets = await loadTileAnimationAssets();
    setFlowerTilePatterns(animationAssets.flowers);

    // Load tileset image (renderer caches by url+palette)
    const tilesetId = this.mapData.tileset;
    const tilesetFile = TILESET_FILES[tilesetId] ?? tilesetId.toLowerCase();
    this.tilePatternUrl = `/gfx/tilesets/${tilesetFile}.png`;
    this.tileAnimationFlags = animationAssets.flags[tilesetId] ?? 0;
    loadTileAnimationHeader(this.tileAnimationFlags);
    this.tileset = await loadTileset(this.tilePatternUrl);
    this.tilesetTransparent = await loadTilesetTransparent(this.tilePatternUrl);
    this.resetTilePatternPixels();
    if (mapName === 'RocketHideoutB2F' || mapName === 'RocketHideoutB3F' || mapName === 'ViridianGym') {
      const data = await loadSpinnerAssets();
      const [animated, tileset] = await Promise.all([
        getRawImageData('/gfx/overworld/spinners.png'),
        getRawImageData(this.tilePatternUrl),
      ]);
      const spinnerMapName = mapName as keyof SpinnerData['maps'];
      const transfers = mapName === 'ViridianGym' ? data.gym : data.facility;
      this.spinnerMap = data.maps[spinnerMapName];
      this.spinnerTransfers = transfers;
      this.spinnerFacingDirections = data.facingDirections;
      this.spinnerAnimationTiles = Array.from({ length: 4 }, (_, tile) => tileBytesFromGrayscale(animated, tile));
      this.spinnerTilesetTiles = new Map(transfers.slice(4).map(transfer =>
        [transfer.destinationTile, tileBytesFromGrayscale(tileset, transfer.destinationTile)]));
    }
    if (tilesetId === 'POKECENTER') await preloadHealingMachineGraphics();

    // Load blockset
    const blocksetFile = TILESET_BLOCKSET[tilesetId] ?? tilesetFile;
    if (!blocksetCache.has(blocksetFile)) {
      blocksetCache.set(blocksetFile, await fetchJson<Blockset>(`blockset_${blocksetFile}.json`));
    }
    this.blockset = blocksetCache.get(blocksetFile)!;

    // Load collision tiles
    const collName = COLLISION_NAMES[tilesetId] ?? 'Overworld';
    this.collisionTiles = new Set(collisionData![collName] ?? []);

    // Load connected maps for edge rendering
    await this.loadConnectedMaps();
  }

  /** LoadTilesetHeader plus LoadTilesetTilePatternData on map entry. */
  loadMapTilePatterns(): void {
    if (!this.mapData || !this.tilePatternUrl) return;
    loadTileAnimationHeader(this.tileAnimationFlags);
    this.resetTilePatternPixels();
  }

  /** ReloadMapData / ReloadTilesetTilePatterns only reload the ROM tile pixels. */
  reloadTilePatterns(): void {
    if (!this.mapData || !this.tilePatternUrl) return;
    this.resetTilePatternPixels();
  }

  private resetTilePatternPixels(): void {
    if (this.spinnerTransfers) setSpinnerTilePixels(this.tilePatternUrl, []);
    const raw = getLoadedRawImageData(this.tilePatternUrl);
    const flower = tileBytesFromGrayscale(raw, 0x03);
    const water = tileBytesFromGrayscale(raw, 0x14);
    resetAnimatedTilePatterns(flower, water);
    setAnimatedTilePixels(flower, water);
  }

  /** Find an arrow row at the player's map-step coordinate (the ASM table stores y,x). */
  getSpinnerMovementAt(x: number, y: number): number[] | null {
    const row = this.spinnerMap?.arrows.find(arrow => arrow.x === x && arrow.y === y);
    if (!row || !this.spinnerMap) return null;
    return this.spinnerMap.movementLists[row.movementPointer.toString(16).toUpperCase().padStart(4, '0')] ?? null;
  }

  getSpinnerFacingDirections(): readonly number[] { return this.spinnerFacingDirections; }

  /** LoadSpinnerArrowTiles: transfer one of the ROM's four-tile facility or Gym tables. */
  loadSpinnerArrowTiles(index: number): void {
    const transfers = this.spinnerTransfers;
    if (!transfers) return;
    const tableStart = index & 1 ? 0 : 4;
    const tiles = transfers.slice(tableStart, tableStart + 4).map(transfer => {
      const bytes = transfer.animatedTile === null
        ? this.spinnerTilesetTiles.get(transfer.destinationTile)
        : this.spinnerAnimationTiles[transfer.animatedTile];
      if (!bytes) throw new Error(`missing spinner tile ${transfer.destinationTile}`);
      return { tileId: transfer.destinationTile, bytes };
    });
    setSpinnerTilePixels(this.tilePatternUrl, tiles);
  }

  /** Load map data for all connections so we can render them at edges. */
  private async loadConnectedMaps(): Promise<void> {
    this.connectedMaps = [];
    if (!this.mapData?.connections) return;

    for (const conn of this.mapData.connections) {
      try {
        if (!mapDataCache.has(conn.mapName)) {
          mapDataCache.set(conn.mapName, await fetchJson<MapData>(`maps/${conn.mapName}.json`));
        }
        const connMapData = mapDataCache.get(conn.mapName)!;

        // Load connected map's blockset
        const connTilesetId = connMapData.tileset;
        const connBlocksetFile = TILESET_BLOCKSET[connTilesetId] ??
          (TILESET_FILES[connTilesetId] ?? connTilesetId.toLowerCase());
        if (!blocksetCache.has(connBlocksetFile)) {
          blocksetCache.set(connBlocksetFile, await fetchJson<Blockset>(`blockset_${connBlocksetFile}.json`));
        }

        this.connectedMaps.push({
          direction: conn.direction,
          offset: conn.offset,
          mapData: connMapData,
          blockset: blocksetCache.get(connBlocksetFile)!,
        });
      } catch {
        // Connected map not available yet — skip silently
      }
    }
  }

  get width(): number { return this.mapData?.width ?? 0; }
  get height(): number { return this.mapData?.height ?? 0; }
  get widthPx(): number { return this.width * BLOCK_PX; }
  get heightPx(): number { return this.height * BLOCK_PX; }

  getBlock(bx: number, by: number): number {
    if (!this.mapData) return 0;
    const replacement = this.replacedBlocks.get(`${bx},${by}`);
    if (replacement !== undefined) return replacement;
    if (bx < 0 || bx >= this.width || by < 0 || by >= this.height) {
      for (const conn of this.connectedMaps) {
        const offset = conn.offset;
        let x = bx, y = by;
        if (conn.direction === 'north' && by < 0) { x -= offset; y += conn.mapData.height; }
        else if (conn.direction === 'south' && by >= this.height) { x -= offset; y -= this.height; }
        else if (conn.direction === 'west' && bx < 0) { x += conn.mapData.width; y -= offset; }
        else if (conn.direction === 'east' && bx >= this.width) { x -= this.width; y -= offset; }
        else continue;
        if (x >= 0 && x < conn.mapData.width && y >= 0 && y < conn.mapData.height)
          return conn.mapData.blocks[y * conn.mapData.width + x];
      }
      return this.mapData.borderBlock ?? 0;
    }
    return this.mapData.blocks[by * this.width + bx];
  }

  /** Replace one block in the loaded map view without changing cached map JSON. Gym door uses this in checkpoint-04. */
  replaceBlock(bx: number, by: number, block: number): void {
    if (!this.mapData) throw new Error('cannot replace a block before map load');
    this.replacedBlocks.set(`${bx},${by}`, block);
  }

  /** EnterMap's LoadTileBlockMap after battle, without an asynchronous map reload. */
  clearReplacedBlocks(): void { this.replacedBlocks.clear(); this.endViewRedraw(); }

  /** Snapshot the visible BG tilemap before a cartridge-style row-by-row redraw. */
  beginViewRedraw(cameraX: number, cameraY: number): void {
    const left = Math.floor(cameraX / TILE_SIZE), top = Math.floor(cameraY / TILE_SIZE);
    this.viewRedraw = { left, top, cells: Array.from({ length: 360 }, (_, i) =>
      this.getTileAt(left + i % 20, top + Math.floor(i / 20))) };
  }

  /** Copy one two-row band from wOverworldMap into the displayed tilemap. */
  copyViewRedrawRows(firstRow: number, rowCount = 2): void {
    const view = this.viewRedraw;
    if (!view) throw new Error('map view redraw is not active');
    for (let row = firstRow; row < Math.min(18, firstRow + rowCount); row++) {
      for (let col = 0; col < 20; col++) view.cells[row * 20 + col] = this.getTileAt(view.left + col, view.top + row);
    }
  }

  endViewRedraw(): void { this.viewRedraw = null; }

  private renderTileAt(tx: number, ty: number): number {
    const view = this.viewRedraw;
    const x = tx - (view?.left ?? 0), y = ty - (view?.top ?? 0);
    if (view && x >= 0 && x < 20 && y >= 0 && y < 18) return view.cells[y * 20 + x];
    return this.getTileAt(tx, ty);
  }

  /** Look up a tile from a specific map's block data + blockset. */
  private static tileFromMap(
    mapData: MapData, blockset: Blockset, tx: number, ty: number,
  ): number | null {
    const w = mapData.width;
    const h = mapData.height;
    const bx = Math.floor(tx / BLOCK_SIZE);
    const by = Math.floor(ty / BLOCK_SIZE);
    if (bx < 0 || bx >= w || by < 0 || by >= h) return null;
    const blockId = mapData.blocks[by * w + bx];
    if (blockId >= blockset.length) return 0;
    const localTx = tx - bx * BLOCK_SIZE;
    const localTy = ty - by * BLOCK_SIZE;
    return blockset[blockId][localTy * BLOCK_SIZE + localTx];
  }

  /** Get tile for out-of-bounds coordinates by checking connected maps. */
  private getConnectedTile(tx: number, ty: number): number | null {
    const curW = this.widthTiles;
    const curH = this.heightTiles;

    for (const conn of this.connectedMaps) {
      let connTx: number, connTy: number;
      const o = conn.offset * BLOCK_SIZE;

      switch (conn.direction) {
        case 'north':
          if (ty >= 0) continue;
          connTx = tx - o;
          connTy = ty + conn.mapData.height * BLOCK_SIZE;
          break;
        case 'south':
          if (ty < curH) continue;
          connTx = tx - o;
          connTy = ty - curH;
          break;
        case 'west':
          if (tx >= 0) continue;
          connTx = tx + conn.mapData.width * BLOCK_SIZE;
          connTy = ty - o;
          break;
        case 'east':
          if (tx < curW) continue;
          connTx = tx - curW;
          connTy = ty - o;
          break;
        default:
          continue;
      }

      const tile = GameMap.tileFromMap(conn.mapData, conn.blockset, connTx, connTy);
      if (tile !== null) return tile;
    }
    return null;
  }

  getTileAt(tx: number, ty: number): number {
    if (!this.blockset) return 0;
    const bx = Math.floor(tx / BLOCK_SIZE);
    const by = Math.floor(ty / BLOCK_SIZE);
    const replacement = this.replacedBlocks.get(`${bx},${by}`);
    if (replacement !== undefined) {
      const tiles = this.blockset[replacement];
      return tiles?.[(ty - by * BLOCK_SIZE) * BLOCK_SIZE + tx - bx * BLOCK_SIZE] ?? 0;
    }

    // In-bounds: use current map directly
    if (bx >= 0 && bx < this.width && by >= 0 && by < this.height) {
      const blockId = this.mapData!.blocks[by * this.width + bx];
      if (blockId >= this.blockset.length) return 0;
      const localTx = tx - bx * BLOCK_SIZE;
      const localTy = ty - by * BLOCK_SIZE;
      return this.blockset[blockId][localTy * BLOCK_SIZE + localTx];
    }

    // Out-of-bounds: try connected maps, fall back to border block
    const connTile = this.getConnectedTile(tx, ty);
    if (connTile !== null) return connTile;

    const blockId = this.getBlock(bx, by);
    if (blockId >= this.blockset.length) return 0;
    const localTx = tx - bx * BLOCK_SIZE;
    const localTy = ty - by * BLOCK_SIZE;
    return this.blockset[blockId][localTy * BLOCK_SIZE + localTx];
  }

  /** Check if the tile at the target position is passable.
   *  Matches the original Game Boy engine: checks a single tile at (tileX, tileY+1)
   *  which is the bottom-left tile of the player's 2x2 sprite area.
   *  Works for both in-bounds and out-of-bounds tiles (via connected maps). */
  isWalkable(tileX: number, tileY: number): boolean {
    if (tileX < 0) {
      if (!this.getConnection('west')) return false;
    }
    if (tileX >= this.widthTiles) {
      if (!this.getConnection('east')) return false;
    }
    if (tileY < 0) {
      if (!this.getConnection('north')) return false;
    }
    if (tileY >= this.heightTiles) {
      if (!this.getConnection('south')) return false;
    }
    return this.collisionTiles.has(this.getTileAt(tileX, tileY + 1));
  }

  /** Render visible tiles given camera pixel position. */
  render(cameraX: number, cameraY: number): void {
    if (!this.tileset || !this.blockset || !this.mapData) return;

    const startTX = Math.floor(cameraX / TILE_SIZE) - 1;
    const startTY = Math.floor(cameraY / TILE_SIZE) - 1;
    const endTX = startTX + Math.ceil(GB_WIDTH / TILE_SIZE) + 2;
    const endTY = startTY + Math.ceil(GB_HEIGHT / TILE_SIZE) + 2;

    for (let ty = startTY; ty <= endTY; ty++) {
      for (let tx = startTX; tx <= endTX; tx++) {
        const screenX = tx * TILE_SIZE - cameraX;
        const screenY = ty * TILE_SIZE - cameraY;
        if (screenX > -TILE_SIZE && screenX < GB_WIDTH &&
            screenY > -TILE_SIZE && screenY < GB_HEIGHT) {
          drawTile(this.tileset, this.renderTileAt(tx, ty), screenX, screenY);
        }
      }
    }
  }

  /** Draw one pre-replacement block into a clipped BG third while Cut's transfer catches up. */
  renderBlockSnapshot(cameraX: number, cameraY: number, bx: number, by: number, id: number): void {
    if (!this.tileset || !this.blockset) return;
    const tiles = this.blockset[id];
    if (!tiles) return;
    for (let y = 0; y < BLOCK_SIZE; y++) for (let x = 0; x < BLOCK_SIZE; x++)
      drawTile(this.tileset, tiles[y * BLOCK_SIZE + x],
        (bx * BLOCK_SIZE + x) * TILE_SIZE - cameraX, (by * BLOCK_SIZE + y) * TILE_SIZE - cameraY);
  }

  /** Find a sign at the given tile position (coords in 16px step units). */
  getSignAt(stepX: number, stepY: number): string | null {
    if (!this.mapData?.signs) return null;
    const sign = this.mapData.signs.find(s => s.x === stepX && s.y === stepY);
    return sign?.text ?? null;
  }

  /** BookshelfTileIDs predef for this tile on the current tileset, or null. */
  getBookshelfPredef(tileX: number, tileY: number): string | null {
    if (!this.mapData) return null;
    const entries = BOOKSHELF_TILES[this.mapData.tileset];
    if (!entries) return null;
    const tile = this.getTileAt(tileX, tileY);
    for (const [tileId, predef] of entries) {
      if (tile === tileId) return predef;
    }
    return null;
  }

  /** CheckForHiddenEvent: the first event whose coordinates are the step in front of the player. The facing
   *  is not part of the match; a routine that tests it does so itself (HiddenEvent.facing). */
  getHiddenEventAt(stepX: number, stepY: number): HiddenEvent | null {
    if (!this.mapData?.hiddenEvents) return null;
    return this.mapData.hiddenEvents.find(e => e.x === stepX && e.y === stepY) ?? null;
  }

  /** Zero-based position in the map's ROM-order hidden-event table, or -1 when absent. */
  getHiddenEventIndexAt(stepX: number, stepY: number): number {
    return this.mapData?.hiddenEvents?.findIndex(e => e.x === stepX && e.y === stepY) ?? -1;
  }

  getWarpAt(tileX: number, tileY: number) {
    if (!this.mapData?.warps) return null;
    const bx = Math.floor(tileX / 2);
    const by = Math.floor(tileY / 2);
    const index = this.mapData.warps.slice(0, this.activeWarpCount).findIndex(w => w.x === bx && w.y === by);
    return index < 0 ? null : this.getWarpByIndex(index);
  }

  /** Zero-based WarpFound2 source index, or -1 when the tile has no active warp. */
  getWarpIndexAt(tileX: number, tileY: number): number {
    if (!this.mapData?.warps) return -1;
    const bx = Math.floor(tileX / 2);
    const by = Math.floor(tileY / 2);
    return this.mapData.warps.slice(0, this.activeWarpCount).findIndex(w => w.x === bx && w.y === by);
  }

  /** Get the warp at the given index. */
  getWarpByIndex(index: number) {
    if (index < 0 || index >= this.activeWarpCount) return null;
    const warp = this.mapData?.warps?.[index];
    if (!warp) return null;
    return { ...warp, ...this.warpDestinations.get(index) };
  }

  /** Set a load-local destination as wWarpEntries does, without editing cached map JSON. */
  setWarpDestination(index: number, destination: Pick<WarpData, 'destMap' | 'destWarpId'>): void {
    if (!Number.isInteger(index) || index < 0 || index >= this.activeWarpCount)
      throw new RangeError(`warp destination index ${index} is outside the active map warps`);
    this.warpDestinations.set(index, { ...destination });
  }

  clearWarpDestinations(): void { this.warpDestinations.clear(); }

  getWarpDestinationOverrides(): ReadonlyMap<number, Pick<WarpData, 'destMap' | 'destWarpId'>> {
    return new Map(this.warpDestinations);
  }

  /** wNumberOfWarps is decremented after the Dock ship is erased. */
  decrementWarpCount(): void { if (this.activeWarpCount > 0) this.activeWarpCount--; }
  get numberOfWarps(): number { return this.activeWarpCount; }

  /** Check if tile coords are within map bounds. */
  isInBounds(tileX: number, tileY: number): boolean {
    const tw = this.width * BLOCK_SIZE;
    const th = this.height * BLOCK_SIZE;
    return tileX >= 0 && tileX < tw && tileY >= 0 && tileY < th;
  }

  /** Get a map connection by direction (north/south/east/west). */
  getConnection(dir: 'north' | 'south' | 'east' | 'west'): MapConnection | null {
    if (!this.mapData?.connections) return null;
    return this.mapData.connections.find(c => c.direction === dir) ?? null;
  }

  /** Check if the given tile position is a grass tile (for encounters).
   *  Checks the bottom-left tile of the player's sprite, same as the original game. */
  isGrassTile(tileX: number, tileY: number): boolean {
    if (!this.mapData) return false;
    const grassTile = GRASS_TILES[this.mapData.tileset];
    if (grassTile === undefined) return false;
    return this.getTileAt(tileX, tileY + 1) === grassTile;
  }

  /** Redraw grass tiles on top of a sprite's bottom half (original GB: OAM priority bit).
   *  Uses a transparent version of the tileset (color 0 = transparent) so the sprite
   *  shows through the gaps in the grass pattern, matching the original hardware behavior. */
  renderGrassOverlay(
    spriteX: number, spriteY: number, cameraX: number, cameraY: number,
    draw: (tileset: HTMLCanvasElement, tileId: number, x: number, y: number) => void = drawTile,
  ): void {
    if (!this.tilesetTransparent || !this.mapData) return;
    const grassTile = GRASS_TILES[this.mapData.tileset];
    if (grassTile === undefined) return;

    const tileX = Math.round(spriteX / TILE_SIZE);
    const tileY = Math.round(spriteY / TILE_SIZE);

    // The sprite is drawn with -4px Y offset, so its bottom half (lower 8px)
    // spans both tile rows tileY and tileY+1. Overlay grass on both rows.
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const tx = tileX + dx;
        const ty = tileY + dy;
        if (this.getTileAt(tx, ty) === grassTile) {
          const screenX = tx * TILE_SIZE - cameraX;
          const screenY = ty * TILE_SIZE - cameraY;
          draw(this.tilesetTransparent, grassTile, screenX, screenY);
        }
      }
    }
  }

  /** Check if the player at (tileX, tileY) facing `dir` is at a ledge hop.
   *  Returns true if the tile standing on + tile in front match a ledge entry.
   *  Ledges only exist on the OVERWORLD tileset. */
  isLedge(tileX: number, tileY: number, dir: 'up' | 'down' | 'left' | 'right'): boolean {
    if (!this.mapData || this.mapData.tileset !== 'OVERWORLD') return false;
    if (dir === 'up') return false; // no upward ledges

    // Tile the player is standing on (bottom-left of 2x2 sprite)
    const standingTile = this.getTileAt(tileX, tileY + 1);

    // Tile in front of the player (1 step = 2 tiles ahead, at foot level)
    let frontTx = tileX, frontTy = tileY + 1;
    if (dir === 'down') frontTy += 2;
    else if (dir === 'left') frontTx -= 2;
    else if (dir === 'right') frontTx += 2;
    const frontTile = this.getTileAt(frontTx, frontTy);

    return LEDGE_TILES.some(([d, stand, ledge]) =>
      d === dir && stand === standingTile && ledge === frontTile
    );
  }

  /** Check if the tile under the player at (tileX, tileY) is a door tile.
   *  Used after warping to determine if the player should auto-step out.
   *  Matches assembly IsPlayerStandingOnDoorTile check. */
  isDoorTile(tileX: number, tileY: number): boolean {
    if (!this.mapData) return false;
    const tiles = DOOR_TILES[this.mapData.tileset];
    if (!tiles) return false;
    const tile = this.getTileAt(tileX, tileY + 1);
    return tiles.includes(tile);
  }

  /** Whether the step at (tileX, tileY) is a counter that can be talked over (IsSpriteOrSignInFrontOfPlayer). */
  isCounterTile(tileX: number, tileY: number): boolean {
    return !!this.mapData && !!COUNTER_TILES[this.mapData.tileset]?.includes(this.getTileAt(tileX, tileY + 1));
  }

  /** Check if the tile under the player at (tileX, tileY) is an instant-warp tile
   *  (door/staircase tiles that trigger warps immediately when stepped on).
   *  Matches assembly IsPlayerStandingOnDoorTileOrWarpTile — checks the bottom-left
   *  tile of the player's sprite area (tileY + 1). */
  isInstantWarpTile(tileX: number, tileY: number): boolean {
    if (!this.mapData) return false;
    const tiles = INSTANT_WARP_TILES[this.mapData.tileset];
    if (!tiles) return false;
    const tile = this.getTileAt(tileX, tileY + 1);
    return tiles.includes(tile);
  }

  /** Whether the lower-left tile of the player's square is a warp pad. */
  isWarpPad(tileX: number, tileY: number): boolean {
    if (!this.mapData) return false;
    const tiles = WARP_PAD_TILES[this.mapData.tileset];
    if (!tiles) return false;
    return tiles.includes(this.getTileAt(tileX, tileY + 1));
  }

  /** Whether this map uses the existing ship-specific warpStandingBit path. Keep separate from function 1 selection. */
  usesExtraWarpCheck(): boolean {
    return !!this.mapData && (this.mapData.name === 'SSAnne3F' || EXTRA_WARP_TILESETS.has(this.mapData.tileset));
  }

  /** Whether ExtraWarpCheck uses function 1 (the player faces outward from a map edge). */
  usesFunction1WarpCheck(): boolean {
    if (!this.mapData) return false;
    return this.mapData.name === 'SSAnne3F'
      || (!FUNCTION_2_WARP_TILESETS.has(this.mapData.tileset) && !FUNCTION_2_WARP_MAPS.has(this.mapData.name));
  }

  /** Whether ExtraWarpCheck uses its function-2 tile predicate on this map. */
  usesFunction2CarpetCheck(): boolean {
    return !!this.mapData && (FUNCTION_2_WARP_TILESETS.has(this.mapData.tileset)
      || FUNCTION_2_WARP_MAPS.has(this.mapData.name));
  }

  /** IsPlayerFacingEdgeOfMap; player coordinates are the sprite's top-left 8 px tile. */
  isFacingOutOfMap(tileX: number, tileY: number, direction: Direction): boolean {
    if (!this.mapData) return false;
    // Map script coordinates advance once per 16 px step. The player's tile coordinates
    // advance twice per step, while map dimensions are 32 px blocks (four 8 px tiles).
    switch (direction) {
      case 'down': return tileY === this.height * 4 - 2;
      case 'up': return tileY === 0;
      case 'left': return tileX === 0;
      case 'right': return tileX === this.width * 4 - 2;
    }
  }

  /** ExtraWarpCheck tile/facing predicate; player coordinates are the sprite's top-left tile. */
  isExtraWarpTileInFrontOfPlayer(tileX: number, tileY: number, direction: Direction): boolean {
    if (!this.usesFunction2CarpetCheck()) return false;
    // SSAnne3F is the assembly's only SHIP function-1 exception. It warps at the edge
    // only when facing out of the map (IsPlayerFacingEdgeOfMap).
    if (this.mapData?.name === 'SSAnne3F') {
      return this.isFacingOutOfMap(tileX, tileY, direction);
    }
    const tiles = WARP_CARPET_TILES[direction];
    const [frontX, frontY] = direction === 'down' ? [tileX, tileY + 3]
      : direction === 'up' ? [tileX, tileY - 1]
      : direction === 'left' ? [tileX - 2, tileY + 1]
      : [tileX + 2, tileY + 1];
    const frontTile = this.getTileAt(frontX, frontY);
    return this.mapData?.name === 'SSAnneBow' ? frontTile === 0x15 : tiles.includes(frontTile);
  }

  /** Map dimensions in tiles. */
  get widthTiles(): number { return this.width * BLOCK_SIZE; }
  get heightTiles(): number { return this.height * BLOCK_SIZE; }
}
