import { beforeEach, describe, expect, it, vi } from 'vitest';

const draw = vi.hoisted(() => ({ image: vi.fn(), translate: vi.fn(), scale: vi.fn(), tile: vi.fn() }));
vi.hoisted(() => vi.stubGlobal('Image', class {}));
vi.mock('../renderer', () => ({
  getActivePalette: () => 'ROUTE', getScale: () => 1, obpMapping: (register: number) => [register],
  loadSpriteMapped: vi.fn(async (url: string, mapping: number[]) => ({ width: 128, url, register: mapping[0] })),
  getCtx: () => ({ save() {}, restore() {}, translate: draw.translate, scale: draw.scale, drawImage: draw.image }),
  drawTile: draw.tile, loadTileset: vi.fn(), loadTilesetTransparent: vi.fn(),
}));
import { loadCutPictureAssets, renderCutSprites } from './cut_picture_render';
import { cutSpriteTiles } from './cut_picture';
import { GameMap } from './map';

const offsets = [{ x: 8, y: 36 }, { x: 8, y: 4 }, { x: -8, y: 20 }, { x: 24, y: 20 }];
beforeEach(() => { for (const spy of Object.values(draw)) spy.mockClear(); });

describe('Cut picture drawing', () => {
  it('draws slot 39 first and 36 last, from the palette register each frame uses', async () => {
    await loadCutPictureAssets();
    renderCutSprites(cutSpriteTiles(5, false, 'right', 64, 56, offsets), false);
    expect(draw.image.mock.calls.map(([sheet, x, y]) => [sheet.register, x / 8 + y / 8 * 16]))
      .toEqual([[0xe4, 0x3e], [0xe4, 0x3d], [0xe4, 0x2e], [0xe4, 0x2d]]);
    draw.image.mockClear();
    renderCutSprites(cutSpriteTiles(17, false, 'right', 64, 56, offsets), false);
    expect(draw.image.mock.calls.every(([sheet]) => sheet.register === 0x80)).toBe(true);
    draw.image.mockClear(); draw.translate.mockClear(); draw.scale.mockClear();
    renderCutSprites(cutSpriteTiles(7, true, 'right', 64, 56, offsets), true);
    expect(draw.image.mock.calls.every(([sheet, x, y]) => sheet.register === 0xd0 && x === 48 && y === 0)).toBe(true);
    // Slots 39, 38, 37, 36 at (80,60): Y flip, X flip, Y flip, X flip.
    expect(draw.translate.mock.calls).toEqual([[88, 76], [88, 68], [88, 68], [88, 60]]);
    expect(draw.scale.mock.calls).toEqual([[1, -1], [-1, 1], [1, -1], [-1, 1]]);
  });

  it('draws the old block on its own square', () => {
    const map = new GameMap(), sheet = { width: 128 } as HTMLCanvasElement;
    map.tileset = sheet;
    map.blockset = [[], Array.from({ length: 16 }, (_, i) => i)];
    map.renderBlockSnapshot(8, 12, 2, 3, 1);
    expect(draw.tile).toHaveBeenCalledTimes(16);
    expect(draw.tile).toHaveBeenNthCalledWith(1, sheet, 0, 56, 84);
    expect(draw.tile).toHaveBeenNthCalledWith(16, sheet, 15, 80, 108);
  });
});
