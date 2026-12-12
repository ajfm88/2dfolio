import { GB_HEIGHT, GB_WIDTH, TILE_SIZE } from '../core';
import { drawSprite, drawTile, getCtx } from '../renderer/renderer';
import type { GameMap } from './map';
import {
  DOCK_BG_MAP_SIZE, DOCK_SCREEN_COLUMNS, DOCK_SCREEN_ROWS, DOCK_SCROLL_END_LINE, DOCK_SCROLL_FIRST_LINE,
  DOCK_SMOKE_PAL1, DockDepartureOverlay,
} from './dock_departure_overlay';

function drawBgMap(
  tileset: HTMLCanvasElement,
  tilemap: Uint8Array,
  offsetX: number,
  offsetY: number,
  scx: number,
  top: number,
  bottom: number,
): void {
  const ctx = getCtx();
  const tilesPerRow = Math.floor(tileset.width / TILE_SIZE);
  for (let row = 0; row < DOCK_BG_MAP_SIZE; row++) {
    const y = row * TILE_SIZE - offsetY;
    for (let col = 0; col < DOCK_BG_MAP_SIZE; col++) {
      const x = col * TILE_SIZE - offsetX - scx;
      const tileId = tilemap[row * DOCK_BG_MAP_SIZE + col];
      for (const wrap of [-DOCK_BG_MAP_SIZE * TILE_SIZE, 0, DOCK_BG_MAP_SIZE * TILE_SIZE]) {
        const destX = x + wrap;
        const left = Math.max(0, -destX), right = Math.min(TILE_SIZE, GB_WIDTH - destX);
        const upper = Math.max(0, top - y), lower = Math.min(TILE_SIZE, bottom - y);
        if (left >= right || upper >= lower) continue;
        const srcX = (tileId % tilesPerRow) * TILE_SIZE + left;
        const srcY = Math.floor(tileId / tilesPerRow) * TILE_SIZE + upper;
        ctx.drawImage(tileset, srcX, srcY, right - left, lower - upper,
          destX + left, y + upper, right - left, lower - upper);
      }
    }
  }
}

/**
 * The port draws the whole overworld `pixelOffsetY` (4) px above Yellow (notes/57 F-1): Game Boy
 * line L is canvas line L - pixelOffsetY. Every Game Boy line below (the SCX band, WY, OAM Y) is
 * moved by that shift, so the band, the window and the smoke line up with the BG and the sprites
 * exactly as they do on the cartridge, and nothing jumps at the hand-over (note 251 §32).
 */
function drawWindow(tileset: HTMLCanvasElement, overlay: DockDepartureOverlay): void {
  if (overlay.windowY >= GB_HEIGHT) return;
  const shift = overlay.pixelOffsetY;
  // One extra row covers the bottom `shift` canvas lines, which show map row 18 in the port.
  for (let row = 0; row <= DOCK_SCREEN_ROWS; row++) {
    const y = row * TILE_SIZE - shift;
    const windowTop = overlay.windowY - shift;
    if (y + TILE_SIZE <= windowTop || y >= GB_HEIGHT) continue;
    for (let col = 0; col < DOCK_SCREEN_COLUMNS; col++) {
      const tileId = overlay.bg1[row * DOCK_BG_MAP_SIZE + col];
      const top = Math.max(0, windowTop - y);
      const tilesPerRow = Math.floor(tileset.width / TILE_SIZE);
      const srcX = (tileId % tilesPerRow) * TILE_SIZE;
      const srcY = Math.floor(tileId / tilesPerRow) * TILE_SIZE + top;
      getCtx().drawImage(tileset, srcX, srcY, TILE_SIZE, TILE_SIZE - top,
        col * TILE_SIZE, y + top, TILE_SIZE, TILE_SIZE - top);
    }
  }
}

function drawSmoke(overlay: DockDepartureOverlay, smoke: HTMLCanvasElement): void {
  for (let entry = 4; entry < 8; entry++) {
    const address = entry * 4;
    if (overlay.oam[address + 3] !== DOCK_SMOKE_PAL1) continue;
    const x = overlay.oam[address + 1] - 8;
    const y = overlay.oam[address] - 16 - overlay.pixelOffsetY;
    const tile = overlay.oam[address + 2];
    // LoadSmokeTileFourTimes puts the same 8x8 pattern in $FC–$FF.
    drawTile(smoke, tile >= 0xfc ? 0 : tile, x, y);
  }
}

/** Render the Dock's BG0 scanout, optional window and frozen raw OAM in hardware order. */
export function renderDockDepartureOverlay(
  overlay: DockDepartureOverlay,
  tileset: HTMLCanvasElement,
  smoke: HTMLCanvasElement,
): void {
  const shift = overlay.pixelOffsetY;
  const bandTop = DOCK_SCROLL_FIRST_LINE - shift, bandEnd = DOCK_SCROLL_END_LINE - shift;
  drawBgMap(tileset, overlay.bg0, overlay.pixelOffsetX, shift, overlay.scxForLine(0), 0, bandTop);
  drawBgMap(tileset, overlay.bg0, overlay.pixelOffsetX, shift,
    overlay.scxForLine(DOCK_SCROLL_END_LINE), bandEnd, GB_HEIGHT);
  drawBgMap(tileset, overlay.bg0, overlay.pixelOffsetX, shift,
    overlay.scxForLine(DOCK_SCROLL_FIRST_LINE), bandTop, bandEnd);
  drawWindow(tileset, overlay);

  // OAM is drawn after the window. Entries 4–7 are the smoke block and replace Dock Pikachu.
  drawSmoke(overlay, smoke);
  for (const sprite of overlay.frozenPlayer) {
    drawSprite(sprite.sheet, sprite.frameX, sprite.frameY, sprite.destX, sprite.destY, sprite.flipX);
  }
}

/**
 * VermilionDock_EraseSSAnne's four $0D blocks, retained after the overlay ends. While the
 * departure's `model` is still live (the walk-out, until the Dock is left), the screen it covered
 * shows its BG0 as VRAM holds it: the last two east redraws wrapped onto BG columns 0-3 with
 * wTileMap columns 18-19, and nothing redraws them before the warp (note 251 §32). Rows the
 * walk-out scrolls in above that screen are redrawn from the map, as RedrawRowOrColumn does.
 */
export function renderDockDepartureMap(
  map: GameMap, cameraX: number, cameraY: number, model?: DockDepartureOverlay,
): void {
  if (!map.tileset || !map.mapData || !map.blockset) return;
  const startTX = Math.floor(cameraX / TILE_SIZE) - 1;
  const startTY = Math.floor(cameraY / TILE_SIZE) - 1;
  const endTX = startTX + Math.ceil(GB_WIDTH / TILE_SIZE) + 2;
  const endTY = startTY + Math.ceil(GB_HEIGHT / TILE_SIZE) + 2;
  for (let ty = startTY; ty <= endTY; ty++) {
    for (let tx = startTX; tx <= endTX; tx++) {
      const x = tx * TILE_SIZE - cameraX;
      const y = ty * TILE_SIZE - cameraY;
      if (x <= -TILE_SIZE || x >= GB_WIDTH || y <= -TILE_SIZE || y >= GB_HEIGHT) continue;
      const sx = model ? tx - model.originTileX : -1, sy = model ? ty - model.originTileY : -1;
      const inVram = model !== undefined && sx >= 0 && sx < DOCK_SCREEN_COLUMNS && sy >= 0 && sy < DOCK_SCREEN_ROWS;
      const inErasedShip = tx >= 20 && tx < 36 && ty >= 8 && ty < 12;
      const block = inErasedShip ? map.blockset[0x0d] : null;
      const tile = inVram ? model.bg0Tile(sx, sy) : block ? block[(ty & 3) * 4 + (tx & 3)] : map.getTileAt(tx, ty);
      drawTile(map.tileset, tile, x, y);
    }
  }
}

