// LoadTownMap_Fly (engine/items/town_map.asm:148-291). The bag's TownMap remains in town_map.ts.
import { TILE_SIZE } from '../core';
import { clear, drawFadeOverlay, fillRect, getCtx, getScale, loadSprite, loadTileset } from '../renderer';
import { playSFX } from '../audio';
import { MenuInput } from './menu_input';
import { drawText } from './menu_render';
import { TOWN_MAPS } from '../overworld/town_visited';

interface TownLocation { x: number; y: number; name: string }
interface TownMapData {
  tilemap: number[];
  width: number;
  height: number;
  entries: Record<string, TownLocation>;
}
export type FlyTownMapResult = { kind: 'open' } | { kind: 'fly'; mapName: string | null } | { kind: 'back' };

const TILESET_COLS = 4;
const SPRITE_SIZE = 16;
// Ticks after the A press, which is tick 0. LoadTownMap: white-out 3, clear 3, SET_PAL_TOWN_MAP (2 held), Delay3,
// then GBPalNormal lights the map. LoadTownMap_Fly loads for 24 more ticks before it writes the list, waits 15,
// and writes the arrows; the first joypad read is on the next tick.
const MAP_LIT = 11;
const LIST_SHOWN = 35;
const ARROWS_SHOWN = 50;
/** .townMapFlyLoop's DelayFrames after each redraw. */
const REDRAW_DELAY = 15;

export class FlyTownMap {
  private data: TownMapData | null = null;
  private tileset: HTMLCanvasElement | null = null;
  private playerSprite: HTMLCanvasElement | null = null;
  private birdSprite: HTMLCanvasElement | null = null;
  private departureBirdSprite: HTMLCanvasElement | null = null;
  private arrowSprite: HTMLCanvasElement | null = null;
  private selectedTownIndexes: number[] = [];
  private selectedRow = 0;
  private currentMapName = '';
  private input: MenuInput | null = null;
  private age = 0;
  private selectionDelay = 0;
  private blankArrow: 'up' | 'down' | null = null;

  /** Bird graphics prepared in the current map's palette for the departure animation. */
  get departureBird(): HTMLCanvasElement | null { return this.departureBirdSprite; }

  async show(currentMapName: string, visitedFlags: number, playerSpritePath: string): Promise<void> {
    this.currentMapName = currentMapName;
    this.selectedTownIndexes = TOWN_MAPS.map((_, index) => index).filter(index => hasTownBeenVisitedFrom(visitedFlags, index));
    this.selectedRow = 0; // BuildFlyLocationsList; the list always starts at Pallet Town.
    this.age = 0;
    this.selectionDelay = 0;
    this.blankArrow = null;
    this.input = null;
    const [data, tileset, playerSprite, birdSprite, arrowSprite, departureBirdSprite] = await Promise.all([
      this.data ? Promise.resolve(this.data)
        : fetch('town_map.json').then(response => response.json()) as Promise<TownMapData>,
      this.tileset ? Promise.resolve(this.tileset) : loadTileset('/gfx/town_map/town_map.png', 'TOWNMAP'),
      loadSprite(playerSpritePath, 'TOWNMAP'),
      this.birdSprite ? Promise.resolve(this.birdSprite) : loadSprite('/gfx/sprites/bird.png', 'TOWNMAP'),
      this.arrowSprite ? Promise.resolve(this.arrowSprite) : loadSprite('/gfx/town_map/up_arrow.png', 'TOWNMAP'),
      loadSprite('/gfx/sprites/bird.png'),
    ]);
    this.data = data; this.tileset = tileset; this.playerSprite = playerSprite;
    this.birdSprite = birdSprite; this.arrowSprite = arrowSprite; this.departureBirdSprite = departureBirdSprite;
    const max = Math.max(0, this.selectedTownIndexes.length - 1);
    this.input = new MenuInput({ watched: ['a', 'b', 'up', 'down'], maxItem: max,
      topX: 0, topY: 0, item: max, repeat: true, watchOutOfBounds: true, cursorDelay: 0 });
  }

  frame(readPad: () => void = () => {}): FlyTownMapResult {
    if (!this.data || !this.input) return { kind: 'open' };
    if (this.age < ARROWS_SHOWN) { this.age++; return { kind: 'open' }; } // no joypad read while it loads
    if (this.selectionDelay > 0) {
      this.input.elapse();
      this.selectionDelay--;
      if (this.selectionDelay === 0) this.blankArrow = null;
      return { kind: 'open' };
    }
    const keys = this.input.update(readPad, () => {});
    if (!keys) return { kind: 'open' };
    if (keys.includes('a')) {
      playSFX('heal_ailment');
      const townIndex = this.selectedTownIndexes[this.selectedRow];
      return { kind: 'fly', mapName: townIndex === undefined ? null : TOWN_MAPS[townIndex].mapName };
    }
    playSFX('tink');
    if (keys.includes('up')) {
      this.selectedRow = this.selectedTownIndexes.length ? (this.selectedRow + 1) % this.selectedTownIndexes.length : 0;
      this.input.item = Math.max(0, this.selectedTownIndexes.length - 1 - this.selectedRow);
      this.blankArrow = 'up'; this.selectionDelay = REDRAW_DELAY;
    } else if (keys.includes('down')) {
      this.selectedRow = this.selectedTownIndexes.length
        ? (this.selectedRow - 1 + this.selectedTownIndexes.length) % this.selectedTownIndexes.length : 0;
      this.input.item = Math.max(0, this.selectedTownIndexes.length - 1 - this.selectedRow);
      this.blankArrow = 'down'; this.selectionDelay = REDRAW_DELAY;
    } else if (keys.includes('b')) return { kind: 'back' };
    return { kind: 'open' };
  }

  render(): void {
    clear();
    if (!this.data || !this.tileset || !this.playerSprite || !this.birdSprite || !this.arrowSprite || this.age < MAP_LIT) {
      drawFadeOverlay(1);
      return;
    }
    const ctx = getCtx();
    const scale = getScale();
    for (let row = 0; row < this.data.height; row++) for (let col = 0; col < this.data.width; col++) {
      const tile = this.data.tilemap[row * this.data.width + col];
      ctx.drawImage(this.tileset, (tile % TILESET_COLS) * TILE_SIZE, Math.floor(tile / TILESET_COLS) * TILE_SIZE,
        TILE_SIZE, TILE_SIZE, col * TILE_SIZE * scale, row * TILE_SIZE * scale, TILE_SIZE * scale, TILE_SIZE * scale);
    }
    if (this.age < LIST_SHOWN) return; // the bird, arrow and font tiles are still loading
    drawText('To', 0, 0);
    const selectedTown = TOWN_MAPS[this.selectedTownIndexes[this.selectedRow] ?? 0];
    const current = this.data.entries[this.currentMapName];
    if (current) this.drawMapSprite(this.playerSprite, current, scale);
    const destination = selectedTown ? this.data.entries[selectedTown.mapName] : null;
    if (destination) this.drawMapSprite(this.birdSprite, destination, scale);
    fillRect(3 * TILE_SIZE, 0, 15 * TILE_SIZE, TILE_SIZE, 0);
    // The name area is cleared and the new name placed before the 15-frame wait: only the arrow stays blank.
    if (selectedTown) drawText(selectedTown.label, 3 * TILE_SIZE, 0);
    if (this.age >= ARROWS_SHOWN) {
      if (this.blankArrow !== 'up') this.drawArrow(ctx, scale, 18 * TILE_SIZE, false);
      if (this.blankArrow !== 'down') this.drawArrow(ctx, scale, 19 * TILE_SIZE, true);
    }
  }

  private drawMapSprite(sprite: HTMLCanvasElement, location: TownLocation, scale: number): void {
    const ctx = getCtx();
    ctx.drawImage(sprite, 0, 0, SPRITE_SIZE, SPRITE_SIZE,
      (location.x * 8 + 12) * scale, (location.y * 8 + 5) * scale, SPRITE_SIZE * scale, SPRITE_SIZE * scale);
  }

  private drawArrow(ctx: CanvasRenderingContext2D, scale: number, x: number, flip: boolean): void {
    ctx.save();
    if (flip) {
      ctx.translate(x * scale, TILE_SIZE * scale);
      ctx.scale(1, -1);
      ctx.drawImage(this.arrowSprite!, 0, 0, 8, 8, 0, 0, 8 * scale, TILE_SIZE * scale);
    } else {
      ctx.drawImage(this.arrowSprite!, 0, 0, 8, 8, x * scale, 0, 8 * scale, TILE_SIZE * scale);
    }
    ctx.restore();
  }
}

function hasTownBeenVisitedFrom(flags: number, index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < TOWN_MAPS.length && (flags & (1 << index)) !== 0;
}
