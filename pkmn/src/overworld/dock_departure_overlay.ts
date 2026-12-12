import type { SpriteDraw } from '../renderer/renderer';
import type { GameMap } from './map';

export const DOCK_BG_MAP_SIZE = 32;
export const DOCK_SCREEN_COLUMNS = 20;
export const DOCK_SCREEN_ROWS = 18;
export const DOCK_WATER_TILE = 0x14;
export const DOCK_WATER_BLOCK = 0x0d;
export const DOCK_SCROLL_FIRST_LINE = 80;
export const DOCK_SCROLL_END_LINE = 128;
export const DOCK_SMOKE_TILE_IDS = [0xfc, 0xfd, 0xfe, 0xff] as const;
export const DOCK_SMOKE_OAM_BLOCK = 1;
export const DOCK_SMOKE_PAL1 = 0x10;
export const DOCK_TILEMAP_START = 160;
export const DOCK_TILEMAP_LENGTH = DOCK_SCREEN_COLUMNS * DOCK_SCREEN_ROWS;
export const DOCK_TILEMAP_BACKUP_START = DOCK_TILEMAP_START + DOCK_TILEMAP_LENGTH;

export type DockDepartureStage = 'prepared' | 'scrolling' | 'erase' | 'departed';

/** The visual half of VermilionDockSSAnneLeavesScript; its owner supplies native-wait frames. */
export class DockDepartureOverlay {
  readonly bg0 = new Uint8Array(DOCK_BG_MAP_SIZE * DOCK_BG_MAP_SIZE);
  readonly bg1 = new Uint8Array(DOCK_BG_MAP_SIZE * DOCK_BG_MAP_SIZE);
  readonly videoMemory = new Uint8Array(DOCK_TILEMAP_BACKUP_START + 480);
  readonly oam = this.videoMemory.subarray(0, 160);
  readonly wTileMap = this.videoMemory.subarray(DOCK_TILEMAP_START, DOCK_TILEMAP_BACKUP_START);
  readonly tileMapBackup = this.videoMemory.subarray(DOCK_TILEMAP_BACKUP_START);
  readonly eraseBuffer = new Uint8Array(192);
  readonly originTileX: number;
  readonly originTileY: number;
  readonly pixelOffsetX: number;
  readonly pixelOffsetY: number;
  readonly hAutoBGTransferDest = 0x9c00;
  readonly hSCX = 0;
  stage: DockDepartureStage = 'prepared';
  windowY = 0x90;
  hWY = 0x90;
  obp1 = 0xe0;
  spritesEnabled = true;
  imageIndex = 0;
  scrollD = 0;
  scrollFrames = 0;
  smokeX = 88;
  driftAmount = 0;
  driftCalls = 0;
  mapViewColumn = 2;
  redrawColumns: number[] = [];
  copyRows = 0;
  transferRows = 0;
  eraseBytes = 0;
  windowHoldFrames = 0;
  frozenPlayer: readonly SpriteDraw[] = [];
  frozenPikachu: readonly SpriteDraw[] = [];

  constructor(map: GameMap, cameraX: number, cameraY: number) {
    this.originTileX = Math.floor(cameraX / 8);
    this.originTileY = Math.floor(cameraY / 8);
    this.pixelOffsetX = cameraX - this.originTileX * 8;
    this.pixelOffsetY = cameraY - this.originTileY * 8;

    const screen = new Uint8Array(DOCK_TILEMAP_LENGTH);
    for (let y = 0; y < DOCK_SCREEN_ROWS; y++) {
      for (let x = 0; x < DOCK_SCREEN_COLUMNS; x++) {
        screen[y * DOCK_SCREEN_COLUMNS + x] = map.getTileAt(this.originTileX + x, this.originTileY + y);
      }
    }
    this.videoMemory.set(screen, DOCK_TILEMAP_START);
    this.oam.fill(0);
    for (let i = 0; i < 40; i++) this.oam[i * 4] = 160;

    for (let y = 0; y < DOCK_BG_MAP_SIZE; y++) {
      for (let x = 0; x < DOCK_BG_MAP_SIZE; x++) {
        this.bg0[y * DOCK_BG_MAP_SIZE + x] = map.getTileAt(this.originTileX + x, this.originTileY + y);
      }
    }
    this.bg1.set(this.bg0);
    this.eraseBuffer.fill(0x00); // the final 12 bytes are adjacent WRAM, not visible on screen
    this.eraseBuffer.fill(DOCK_WATER_TILE, 0, 180);
  }

  /** CopyScreenTileBufferToVRAM: one 120-byte (six-row) third per VBlank. */
  copyScreenThird(elapsed: number): void {
    const startRow = (elapsed - 1) * 6;
    if (elapsed < 1 || elapsed > 3) return;
    for (let y = startRow; y < startRow + 6; y++) {
      for (let x = 0; x < DOCK_SCREEN_COLUMNS; x++) {
        this.bg1[y * DOCK_BG_MAP_SIZE + x] = this.wTileMap[y * DOCK_SCREEN_COLUMNS + x];
      }
    }
    this.copyRows = Math.min(18, startRow + 6);
  }

  /** FillMemory wTileMap, 0, SCREEN_WIDTH*6, $14. */
  fillWaterScreenRows(): void {
    for (let y = 10; y < 16; y++) this.wTileMap.fill(DOCK_WATER_TILE, y * DOCK_SCREEN_COLUMNS, (y + 1) * DOCK_SCREEN_COLUMNS);
  }

  /** AutoBgMapTransfer: one six-row third per VBlank. */
  transferScreenThird(elapsed: number): void {
    const startRow = (elapsed - 1) * 6;
    if (elapsed < 1 || elapsed > 3) return;
    for (let y = startRow; y < startRow + 6; y++) {
      for (let x = 0; x < DOCK_SCREEN_COLUMNS; x++) {
        this.bg1[y * DOCK_BG_MAP_SIZE + x] = this.wTileMap[y * DOCK_SCREEN_COLUMNS + x];
      }
    }
    this.transferRows = Math.min(18, startRow + 6);
  }

  /** Freeze the actual player/Pikachu image frames at the first horn seam. */
  freezeActors(player: readonly SpriteDraw[], pikachu: readonly SpriteDraw[]): void {
    this.frozenPlayer = player;
    this.frozenPikachu = pikachu;
    if (player[0]) this.writeActorBlock(0, player[0]);
    if (pikachu[0]) this.writeActorBlock(1, pikachu[0]);
  }

  private writeActorBlock(block: number, sprite: SpriteDraw): void {
    const x = (Math.round(sprite.destX) + 8) & 0xff;
    const y = (Math.round(sprite.destY) + 16) & 0xff;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const entry = block * 4 + row * 2 + col;
        const address = entry * 4;
        this.oam[address] = (y + row * 8) & 0xff;
        this.oam[address + 1] = (x + col * 8) & 0xff;
      }
    }
  }

  private redrawEastColumnPair(): void {
    const destination = (this.mapViewColumn + 18) & 31;
    this.redrawColumns.push(destination);
    for (let y = 0; y < DOCK_SCREEN_ROWS; y++) {
      for (let dx = 0; dx < 2; dx++) {
        this.bg0[y * DOCK_BG_MAP_SIZE + ((destination + dx) & 31)] = this.wTileMap[y * DOCK_SCREEN_COLUMNS + 18 + dx];
      }
    }
    this.mapViewColumn = (this.mapViewColumn + 2) & 31;
  }

  private emitSmokePuff(): void {
    this.smokeX = (this.smokeX - 16) & 0xff;
    this.driftAmount++;
    const x = this.smokeX;
    const y = 100;
    const firstEntry = DOCK_SMOKE_OAM_BLOCK * 4;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const entry = firstEntry + row * 2 + col;
        const address = entry * 4;
        this.oam[address] = y + row * 8;
        this.oam[address + 1] = (x + col * 8) & 0xff;
        this.oam[address + 2] = DOCK_SMOKE_TILE_IDS[row * 2 + col];
        this.oam[address + 3] = DOCK_SMOKE_PAL1;
      }
    }
  }

  private driftRight(): void {
    const count = 16 * this.driftAmount;
    for (let i = 0; i < count; i++) {
      const xAddress = 17 + i * 4;
      this.videoMemory[xAddress] = (this.videoMemory[xAddress] + 2) & 0xff;
    }
    this.driftCalls++;
  }

  /** Called by the 1,024-frame native wait; each call is one VBlank frame. */
  advanceScrollFrame(elapsed: number): void {
    this.stage = 'scrolling';
    this.scrollFrames = elapsed;
    if (elapsed === 1) return; // the first puff/drift was emitted when the loop began
    if ((elapsed - 1) % 8 !== 0) return;

    this.scrollD = Math.min(127, this.scrollD + 1);
    const completedDrifts = (elapsed - 1) / 8;
    if (completedDrifts % 16 === 0) {
      this.redrawEastColumnPair();
      this.emitSmokePuff();
    }
    this.driftRight();
  }

  beginScroll(): void {
    this.stage = 'scrolling';
    this.obp1 = 0x00;
    this.spritesEnabled = false;
    this.scrollD = 0;
    this.scrollFrames = 0;
    this.driftAmount = 0;
    this.driftCalls = 0;
    this.redrawEastColumnPair();
    this.emitSmokePuff();
    this.driftRight();
  }

  finishScroll(): void {
    this.scrollD = 128;
  }

  beginErase(): void {
    this.windowY = 0;
    this.hWY = 0;
    this.stage = 'erase';
    this.eraseBytes = 0;
  }

  /** CopyVideoData of eight 16-byte tiles, then four; 12 tail bytes are adjacent WRAM. */
  eraseFrame(elapsed: number): void {
    const start = elapsed === 1 ? 0 : 128;
    const count = elapsed === 1 ? 128 : elapsed === 2 ? 64 : 0;
    for (let i = 0; i < count; i++) this.bg0[10 * DOCK_BG_MAP_SIZE + start + i] = this.eraseBuffer[start + i];
    this.eraseBytes = Math.max(this.eraseBytes, start + count);
  }

  advanceWindowHold(elapsed: number): void { this.windowHoldFrames = elapsed; }

  finishDeparture(): void {
    this.windowY = 0x90;
    this.hWY = 0x90;
    this.spritesEnabled = true;
    this.stage = 'departed';
  }

  /** Register value used on each scanline; hSCX is zero on Dock arrival. */
  scxForLine(line: number): number {
    return line >= DOCK_SCROLL_FIRST_LINE && line < DOCK_SCROLL_END_LINE ? this.scrollD : this.hSCX;
  }

  bg0Tile(x: number, y: number): number { return this.bg0[((y & 31) * 32) + (x & 31)]; }
  bg1Tile(x: number, y: number): number { return this.bg1[((y & 31) * 32) + (x & 31)]; }
}

export interface DockDepartureVisual {
  model: DockDepartureOverlay;
  cameraX: number;
  cameraY: number;
}

let activeDockDeparture: DockDepartureVisual | null = null;

export function beginDockDeparture(map: GameMap, cameraX: number, cameraY: number): DockDepartureOverlay {
  const model = new DockDepartureOverlay(map, cameraX, cameraY);
  activeDockDeparture = { model, cameraX, cameraY };
  return model;
}

export function getDockDepartureVisual(): DockDepartureVisual | null { return activeDockDeparture; }

export function clearDockDepartureVisual(): void { activeDockDeparture = null; }
