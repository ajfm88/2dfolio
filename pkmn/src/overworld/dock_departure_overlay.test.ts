import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { RasterCanvas } from '../test/raster_canvas';
import { installNodeImageData } from '../rom/node_image_data';
import { initRenderer, setActivePalette } from '../renderer';
import { getCtx } from '../renderer/renderer';
import type { GameMap } from './map';
import {
  DOCK_BG_MAP_SIZE, DOCK_SCREEN_COLUMNS, DOCK_SCREEN_ROWS,
  DockDepartureOverlay,
} from './dock_departure_overlay';
import { renderDockDepartureMap, renderDockDepartureOverlay } from './dock_departure_render';

beforeAll(installNodeImageData);
let output: RasterCanvas;
beforeEach(() => {
  output = new RasterCanvas(); output.width = 160; output.height = 144;
  vi.stubGlobal('document', { createElement: () => new RasterCanvas(), getElementById: () => output });
  vi.stubGlobal('window', { innerWidth: 480, innerHeight: 432, addEventListener: vi.fn() });
  initRenderer(); setActivePalette('VERMILION');
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function fakeMap(tile: (tx: number, ty: number) => number = (tx) => ((tx % 32) + 32) % 32): GameMap {
  return { getTileAt: tile } as unknown as GameMap;
}

function blankSprite(color: readonly [number, number, number, number]): HTMLCanvasElement {
  const sheet = new RasterCanvas(); sheet.width = 16; sheet.height = 16;
  for (let i = 0; i < sheet.pixels.length; i += 4) sheet.pixels.set(color, i);
  return sheet.asCanvas();
}

it('copies the screen and water in six-row thirds into BG map 1', () => {
  const overlay = new DockDepartureOverlay(fakeMap(), 0, 0);
  for (let row = 0; row < DOCK_SCREEN_ROWS; row++) {
    overlay.wTileMap.fill(row + 1, row * DOCK_SCREEN_COLUMNS, (row + 1) * DOCK_SCREEN_COLUMNS);
  }
  overlay.copyScreenThird(1);
  expect([overlay.bg1Tile(3, 5), overlay.bg1Tile(3, 6), overlay.copyRows]).toEqual([6, 3, 6]);
  overlay.copyScreenThird(2);
  overlay.copyScreenThird(3);
  expect([overlay.bg1Tile(19, 17), overlay.copyRows, overlay.hAutoBGTransferDest]).toEqual([18, 18, 0x9c00]);

  overlay.fillWaterScreenRows();
  expect(overlay.wTileMap.slice(10 * 20, 16 * 20).every(tile => tile === 0x14)).toBe(true);
  overlay.transferScreenThird(1); overlay.transferScreenThird(2); overlay.transferScreenThird(3);
  expect([overlay.bg1Tile(19, 9), overlay.bg1Tile(19, 10), overlay.bg1Tile(19, 15), overlay.transferRows])
    .toEqual([10, 0x14, 0x14, 18]);
});

it('keeps the exact band, east-column, smoke, OAM-overflow and erase state', () => {
  const overlay = new DockDepartureOverlay(fakeMap(), 0, 0);
  overlay.fillWaterScreenRows();
  const playerSheet = blankSprite([255, 0, 0, 255]);
  const pikaSheet = blankSprite([0, 255, 0, 255]);
  overlay.freezeActors([
    { sheet: playerSheet, frameX: 0, frameY: 0, destX: 64, destY: 56, flipX: false },
  ], [
    { sheet: pikaSheet, frameX: 0, frameY: 0, destX: 64, destY: 40, flipX: false },
  ]);
  expect([overlay.oam[16], overlay.oam[17], overlay.frozenPikachu[0]?.destX]).toEqual([56, 72, 64]);
  overlay.beginScroll();
  expect([overlay.obp1, overlay.spritesEnabled, overlay.scrollD, overlay.redrawColumns]).toEqual([0, false, 0, [20]]);
  expect([overlay.bg0Tile(20, 0), overlay.bg0Tile(21, 0), overlay.bg0Tile(20, 10), overlay.bg0Tile(21, 10)])
    .toEqual([18, 19, 0x14, 0x14]);
  expect(Array.from(overlay.oam.slice(0, 16))).toEqual([
    72, 72, 0, 0, 72, 80, 0, 0, 80, 72, 0, 0, 80, 80, 0, 0,
  ]);
  const smokeStart = 4 * 4;
  expect(Array.from(overlay.oam.slice(smokeStart, smokeStart + 16))).toEqual([
    100, 74, 0xfc, 0x10, 100, 82, 0xfd, 0x10, 108, 74, 0xfe, 0x10, 108, 82, 0xff, 0x10,
  ]);

  for (let frame = 2; frame <= 1024; frame++) overlay.advanceScrollFrame(frame);
  expect(overlay.redrawColumns).toEqual([20, 22, 24, 26, 28, 30, 0, 2]);
  expect([overlay.bg0Tile(0, 0), overlay.bg0Tile(1, 0), overlay.bg0Tile(2, 0), overlay.bg0Tile(3, 0)])
    .toEqual([18, 19, 18, 19]);
  expect([overlay.scrollD, overlay.driftAmount, overlay.driftCalls]).toEqual([127, 8, 128]);
  expect([overlay.scxForLine(79), overlay.scxForLine(80), overlay.scxForLine(127), overlay.scxForLine(128), overlay.scxForLine(143)])
    .toEqual([0, 127, 127, 0, 0]);
  expect([overlay.wTileMap[1], overlay.wTileMap[18], overlay.tileMapBackup[1], overlay.tileMapBackup[5]])
    .toEqual([193, 18, 32, 32]);
  expect(Array.from(overlay.oam.slice(smokeStart, smokeStart + 16))).toEqual([
    100, 248, 0xfc, 0x10, 100, 0, 0xfd, 0x10, 108, 248, 0xfe, 0x10, 108, 0, 0xff, 0x10,
  ]);

  overlay.finishScroll(); overlay.beginErase();
  expect([overlay.scrollD, overlay.windowY, overlay.hWY, overlay.stage]).toEqual([128, 0, 0, 'erase']);
  overlay.eraseFrame(1); overlay.eraseFrame(2);
  expect(overlay.eraseBytes).toBe(192);
  for (let row = 10; row < 16; row++) {
    for (let col = 0; col < 20; col++) expect(overlay.bg0Tile(col, row)).toBe(0x14);
  }
  expect(overlay.bg0Tile(20, 15)).toBe(0);
  overlay.advanceWindowHold(120);
  expect([overlay.windowY, overlay.windowHoldFrames]).toEqual([0, 120]);
  overlay.finishDeparture();
  expect([overlay.windowY, overlay.hWY, overlay.obp1, overlay.spritesEnabled, overlay.stage])
    .toEqual([0x90, 0x90, 0, true, 'departed']);
});

it('composes the mid-frame scroll and window while OAM remains above the window', () => {
  const overlay = new DockDepartureOverlay(fakeMap(), 0, 0);
  const bandRow = 11 * DOCK_BG_MAP_SIZE;
  for (let col = 0; col < DOCK_BG_MAP_SIZE; col++) overlay.bg0[bandRow + col] = col === 2 ? 2 : 0;
  for (let col = 0; col < DOCK_BG_MAP_SIZE; col++) overlay.bg0[8 * DOCK_BG_MAP_SIZE + col] = 0;
  const playerSheet = blankSprite([255, 255, 255, 255]);
  overlay.freezeActors([
    { sheet: playerSheet, frameX: 0, frameY: 0, destX: 10, destY: 20, flipX: false },
  ], []);
  overlay.beginScroll(); overlay.scrollD = 16;
  const tileset = new RasterCanvas(); tileset.width = 256; tileset.height = 8;
  const colors = [[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255]] as const;
  for (let tile = 0; tile < 32; tile++) {
    const color = colors[tile % colors.length];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++)
      tileset.pixels.set(color, (y * 256 + tile * 8 + x) * 4);
  }
  const smoke = new RasterCanvas(); smoke.width = 8; smoke.height = 8;
  for (let i = 0; i < smoke.pixels.length; i += 4) smoke.pixels.set([255, 255, 255, 255], i);
  output.pixels.fill(0);
  renderDockDepartureOverlay(overlay, tileset.asCanvas(), smoke.asCanvas());
  expect([...output.pixel(0, 70)]).toEqual([255, 0, 0, 255]);
  expect([...output.pixel(0, 90)]).toEqual([0, 0, 255, 255]);
  expect([...output.pixel(0, 130)]).toEqual([255, 0, 0, 255]);

  overlay.windowY = 0;
  overlay.bg1.fill(1);
  output.pixels.fill(0);
  renderDockDepartureOverlay(overlay, tileset.asCanvas(), smoke.asCanvas());
  expect([...output.pixel(0, 30)]).toEqual([0, 255, 0, 255]);
  expect([...output.pixel(10, 20)]).toEqual([255, 255, 255, 255]);
  expect(getCtx()).toBe(output.getContext());
});

function stripedTileset(): RasterCanvas {
  // Tile n is one colour: n % 3 picks red, green, blue.
  const tileset = new RasterCanvas(); tileset.width = 256; tileset.height = 8;
  const colors = [[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255]] as const;
  for (let tile = 0; tile < 32; tile++) {
    const color = colors[tile % colors.length];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++)
      tileset.pixels.set(color, (y * 256 + tile * 8 + x) * 4);
  }
  return tileset;
}

// A standing player's camera Y is 16n - 60, 4 px off a tile (the port's F-1 shift, notes/57):
// Game Boy line L is canvas line L - 4. BG rows 10-15 must lie wholly inside the band, the
// window must sit on the BG it replaces, and the smoke must sit where OAM Y puts it (§32).
it('keeps the band, window and smoke on the BG at a standing camera (4 px shift)', () => {
  const overlay = new DockDepartureOverlay(fakeMap(() => 0), 0, 16 * 5 - 60);
  expect(overlay.pixelOffsetY).toBe(4);
  for (let col = 0; col < DOCK_BG_MAP_SIZE; col++) overlay.bg0[10 * DOCK_BG_MAP_SIZE + col] = col === 2 ? 2 : 0;
  overlay.beginScroll(); overlay.scrollD = 16;
  const tileset = stripedTileset();
  const smoke = new RasterCanvas(); smoke.width = 8; smoke.height = 8;
  for (let i = 0; i < smoke.pixels.length; i += 4) smoke.pixels.set([255, 255, 255, 255], i);
  output.pixels.fill(0);
  renderDockDepartureOverlay(overlay, tileset.asCanvas(), smoke.asCanvas());
  // BG row 10 is canvas lines 76-83, all inside the band: column 0 shows BG column 2 (blue).
  expect([...output.pixel(0, 75)]).toEqual([255, 0, 0, 255]);
  expect([...output.pixel(0, 76)]).toEqual([0, 0, 255, 255]);
  expect([...output.pixel(0, 83)]).toEqual([0, 0, 255, 255]);
  // The first puff after its first drift: OAM Y 100, X 74 -> canvas (66, 80).
  expect([...output.pixel(66, 80)]).toEqual([255, 255, 255, 255]);
  expect([...output.pixel(66, 79)]).not.toEqual([255, 255, 255, 255]);

  overlay.scrollD = 0;
  overlay.windowY = 0;
  overlay.bg1.fill(0);
  for (let col = 0; col < DOCK_BG_MAP_SIZE; col++) overlay.bg1[10 * DOCK_BG_MAP_SIZE + col] = 1;
  overlay.bg1.fill(1, 18 * DOCK_BG_MAP_SIZE, 19 * DOCK_BG_MAP_SIZE);
  overlay.oam.fill(0);
  output.pixels.fill(0);
  renderDockDepartureOverlay(overlay, tileset.asCanvas(), smoke.asCanvas());
  // Window row 10 lands on canvas 76-83, where BG row 10 was; row 18 covers the last 4 lines.
  expect([...output.pixel(5, 75)]).toEqual([255, 0, 0, 255]);
  expect([...output.pixel(5, 76)]).toEqual([0, 255, 0, 255]);
  expect([...output.pixel(5, 83)]).toEqual([0, 255, 0, 255]);
  expect([...output.pixel(5, 84)]).toEqual([255, 0, 0, 255]);
  expect([...output.pixel(5, 140)]).toEqual([0, 255, 0, 255]);
});

it('shows the wrapped BG columns 0-3 after the window until the Dock is left', () => {
  const tileset = stripedTileset();
  const map = { getTileAt: () => 0, tileset: tileset.asCanvas(), mapData: [], blockset: [] } as unknown as GameMap;
  const overlay = new DockDepartureOverlay(map, 0, 16 * 5 - 60);
  overlay.bg0[3 * DOCK_BG_MAP_SIZE + 1] = 1; // a wrapped redraw tile at BG (1, 3)
  output.pixels.fill(0);
  renderDockDepartureMap(map, 0, 16 * 5 - 60, overlay);
  expect([...output.pixel(8, 3 * 8 - 4)]).toEqual([0, 255, 0, 255]);
  expect([...output.pixel(16, 3 * 8 - 4)]).toEqual([255, 0, 0, 255]);
  output.pixels.fill(0);
  renderDockDepartureMap(map, 0, 16 * 5 - 60);
  expect([...output.pixel(8, 3 * 8 - 4)]).toEqual([255, 0, 0, 255]);
});
