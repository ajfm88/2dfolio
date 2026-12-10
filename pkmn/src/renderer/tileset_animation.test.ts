import { afterEach, describe, expect, it, vi } from 'vitest';
import { installNodeImageData } from '../rom/node_image_data';
import { getPaletteColors } from './palettes';
import { injectRawImage, loadTileset, loadTilesetTransparent, setAnimatedTilePixels } from './renderer';

type Write = { image: ImageData; x: number; y: number };
type FakeCanvas = HTMLCanvasElement & { writes: Write[] };

afterEach(() => vi.unstubAllGlobals());

describe('animated tileset overlays', () => {
  it('updates tile $03 and $14 in opaque, transparent, and newly colorized palette variants', async () => {
    installNodeImageData();
    const canvases: FakeCanvas[] = [];
    vi.stubGlobal('document', { createElement: () => {
      const canvas = { width: 0, height: 0, writes: [] as Write[], getContext: () => ({
        putImageData: (image: ImageData, x = 0, y = 0) => canvas.writes.push({ image, x, y }),
      }) } as unknown as FakeCanvas;
      canvases.push(canvas);
      return canvas;
    } });

    const url = '/gfx/tilesets/tile-animation-test.png';
    injectRawImage(url, new ImageData(new Uint8ClampedArray(128 * 32 * 4).fill(255), 128, 32));
    const flower = new Uint8Array(16).fill(0x00); // shade 0
    const water = new Uint8Array(16);
    for (let row = 0; row < 8; row++) water[row * 2] = 0xff; // shade 1
    setAnimatedTilePixels(flower, water);

    const opaque = await loadTileset(url, 'ROUTE') as FakeCanvas;
    const transparent = await loadTilesetTransparent(url, 'ROUTE') as FakeCanvas;
    const newPalette = await loadTileset(url, 'PALLET') as FakeCanvas;
    setAnimatedTilePixels(flower, water);

    const lastTileWrites = (canvas: FakeCanvas): Write[] => canvas.writes.slice(-2);
    for (const canvas of [opaque, transparent, newPalette]) {
      expect(lastTileWrites(canvas).map(({ x, y }) => [x, y])).toEqual([[24, 0], [32, 8]]);
    }
    expect(lastTileWrites(opaque)[0].image.data.slice(0, 4)).toEqual(new Uint8ClampedArray([
      ...getPaletteColors('ROUTE')[0], 255,
    ]));
    expect(lastTileWrites(transparent)[0].image.data.slice(0, 4)).toEqual(new Uint8ClampedArray([0, 0, 0, 0]));
    expect(lastTileWrites(transparent)[1].image.data.slice(0, 4)).toEqual(new Uint8ClampedArray([
      ...getPaletteColors('ROUTE')[1], 255,
    ]));
    expect(lastTileWrites(newPalette)[0].image.data.slice(0, 4)).toEqual(new Uint8ClampedArray([
      ...getPaletteColors('PALLET')[0], 255,
    ]));
    expect(canvases).toContain(opaque);
  });

  it('repaints already-loaded canvases when the tile bytes change after load', async () => {
    installNodeImageData();
    vi.stubGlobal('document', { createElement: () => {
      const canvas = { width: 0, height: 0, writes: [] as Write[], getContext: () => ({
        putImageData: (image: ImageData, x = 0, y = 0) => canvas.writes.push({ image, x, y }),
      }) } as unknown as FakeCanvas;
      return canvas;
    } });

    const url = '/gfx/tilesets/tile-animation-repaint-test.png';
    injectRawImage(url, new ImageData(new Uint8ClampedArray(128 * 32 * 4).fill(255), 128, 32));
    setAnimatedTilePixels(new Uint8Array(16), new Uint8Array(16)); // both tiles shade 0
    const opaque = await loadTileset(url, 'ROUTE') as FakeCanvas;
    const transparent = await loadTilesetTransparent(url, 'ROUTE') as FakeCanvas;
    const before = [opaque.writes.length, transparent.writes.length];

    // A later VBlank changes the bytes: both tiles become shade 3 (both bitplanes set).
    setAnimatedTilePixels(new Uint8Array(16).fill(0xff), new Uint8Array(16).fill(0xff));

    const shade3 = new Uint8ClampedArray([...getPaletteColors('ROUTE')[3], 255]);
    for (const [canvas, count] of [[opaque, before[0]], [transparent, before[1]]] as const) {
      const writes = canvas.writes.slice(count);
      expect(writes.map(({ x, y }) => [x, y])).toEqual([[24, 0], [32, 8]]);
      for (const { image } of writes) expect(image.data.slice(0, 4)).toEqual(shade3);
    }
  });
});
