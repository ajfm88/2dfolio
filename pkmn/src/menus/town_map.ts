// Town Map — fullscreen Kanto region overview with blinking cursor + player sprite
// Matches assembly: engine/items/town_map.asm

import { TILE_SIZE } from '../core';
import { getCtx, getScale, loadTileset, loadSprite, fillRect } from '../renderer';
import { isPressed } from '../input';
import { drawText } from './menu_render';
import { playSFX } from '../audio';

interface TownMapLocation {
  x: number;
  y: number;
  name: string;
}

interface TownMapData {
  tilemap: number[];
  width: number;
  height: number;
  entries: Record<string, TownMapLocation>;
  order: TownMapLocation[];
}

type TownMapResult = 'open' | 'closed';

// Tileset layout: 32×32 PNG = 4 tiles wide × 4 tiles tall = 16 tiles
const TILESET_COLS = 4;

// Cursor blink: 25 frames visible, 25 frames hidden (town_map.asm:606)
const BLINK_PERIOD = 50;
const BLINK_ON = 25;

// Sprite sizes
const SPRITE_SIZE = 16;
const CURSOR_SIZE = 16;

export class TownMap {
  private data: TownMapData | null = null;
  private tileset: HTMLCanvasElement | null = null;
  private playerSprite: HTMLCanvasElement | null = null;
  private cursorSprite: HTMLCanvasElement | null = null;
  private loaded = false;
  private cursorIndex = 0;
  private cursorLocation: TownMapLocation | null = null;
  private playerLocationKey = '';
  private blinkTimer = 0;

  async show(currentMapName: string): Promise<void> {
    if (!this.loaded) {
      const [data, tileset, sprite, cursor] = await Promise.all([
        fetch('town_map.json').then(r => r.json()) as Promise<TownMapData>,
        loadTileset('/gfx/town_map/town_map.png', 'TOWNMAP'),
        loadSprite('/gfx/sprites/red.png', 'TOWNMAP'),
        loadSprite('/gfx/town_map/town_map_cursor.png', 'TOWNMAP'),
      ]);
      this.data = data;
      this.tileset = tileset;
      this.playerSprite = sprite;
      this.cursorSprite = cursor;
      this.loaded = true;
    }

    this.playerLocationKey = currentMapName;
    this.cursorLocation = this.data!.entries[currentMapName] ?? null;
    // The cartridge shows the current map's own entry first, but browsing starts at TownMapOrder row 0.
    this.cursorIndex = 0;
    this.blinkTimer = 0;
  }

  update(): TownMapResult {
    if (!this.data) return 'open'; // still loading

    this.blinkTimer = (this.blinkTimer + 1) % BLINK_PERIOD;

    // DisplayTownMap's .inputLoop (town_map.asm:70–90): A, B, Up or Down plays SFX_TINK; Up, then Down,
    // are tested before the exit, so only A or B alone closes the map.
    const up = isPressed('up'), down = isPressed('down');
    if (!up && !down && !isPressed('a') && !isPressed('b')) return 'open';
    playSFX('tink');
    const len = this.data.order.length;
    if (up) {
      this.cursorIndex = (this.cursorIndex + 1) % len;
      this.cursorLocation = this.data.order[this.cursorIndex];
    } else if (down) {
      this.cursorIndex = (this.cursorIndex - 1 + len) % len;
      this.cursorLocation = this.data.order[this.cursorIndex];
    } else {
      return 'closed';
    }

    return 'open';
  }

  render(): void {
    if (!this.data || !this.tileset) return;

    const ctx = getCtx();
    const s = getScale();
    const { tilemap, width, height, entries } = this.data;

    // Draw the tilemap (full screen 20×18 tiles)
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const tileIdx = tilemap[row * width + col];
        const srcX = (tileIdx % TILESET_COLS) * TILE_SIZE;
        const srcY = Math.floor(tileIdx / TILESET_COLS) * TILE_SIZE;
        ctx.drawImage(
          this.tileset,
          srcX, srcY, TILE_SIZE, TILE_SIZE,
          col * TILE_SIZE * s, row * TILE_SIZE * s, TILE_SIZE * s, TILE_SIZE * s,
        );
      }
    }

    // Current cursor location
    const cursorLoc = this.cursorLocation;
    if (!cursorLoc) return;

    // Draw location name at top-left (inside border, starting at tile 1)
    const name = cursorLoc.name;
    fillRect(TILE_SIZE, 0, name.length * TILE_SIZE, TILE_SIZE, 0);
    drawText(name, TILE_SIZE, 0);

    // Sprite screen position from OAM coordinates (town_map.asm:433-468):
    // WriteTownMapSpriteOAM subtracts 4 from both bytes with X carry into Y, then OAM→screen is (-8,-16).
    // Final player/cursor top-left: screen_x = x*8+12, screen_y = y*8+5.

    // 1. Draw Red's sprite at player's current location (always visible)
    const playerLoc = entries[this.playerLocationKey];
    if (playerLoc && this.playerSprite) {
      const px = playerLoc.x * 8 + 12;
      const py = playerLoc.y * 8 + 5;
      ctx.drawImage(
        this.playerSprite,
        0, 0, SPRITE_SIZE, SPRITE_SIZE,
        px * s, py * s, SPRITE_SIZE * s, SPRITE_SIZE * s,
      );
    }

    // 2. Draw blinking cursor at the selected/browsed location
    if (this.blinkTimer < BLINK_ON && this.cursorSprite) {
      const cx = cursorLoc.x * 8 + 12;
      const cy = cursorLoc.y * 8 + 5;
      ctx.drawImage(
        this.cursorSprite,
        0, 0, CURSOR_SIZE, CURSOR_SIZE,
        cx * s, cy * s, CURSOR_SIZE * s, CURSOR_SIZE * s,
      );
    }
  }
}
