// The FLY map's picture, tick by tick (LoadTownMap_Fly, engine/items/town_map.asm:148-291).
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { GameButton } from '../core';

const drawn = vi.hoisted(() => {
  vi.stubGlobal('window', { addEventListener() {} });
  return { texts: [] as string[], images: [] as string[], white: false };
});
vi.mock('../audio', () => ({ playSFX: vi.fn() }));
vi.mock('./menu_render', () => ({
  drawText: (text: string, x: number, y: number) => { drawn.texts.push(`${text}@${x / 8},${y / 8}`); },
}));
vi.mock('../renderer', () => ({
  clear: vi.fn(), fillRect: vi.fn(), getScale: () => 1,
  drawFadeOverlay: (alpha: number) => { drawn.white = alpha === 1; },
  loadTileset: async () => 'tileset', loadSprite: async (url: string) => url.replace(/^.*\/(.*)\.png$/, '$1'),
  getCtx: () => ({ save() {}, restore() {}, translate() {}, scale() {},
    drawImage: (sheet: string, ...args: number[]) => { if (sheet !== 'tileset') drawn.images.push(`${sheet}@${args[4]},${args[5]}`); else if (args[4] === 0 && args[5] === 8) drawn.images.push('map'); } }),
}));
import { playSFX } from '../audio';
import { readJoypad, setKey, updateInput, syncJoypadRead } from '../input';
import { FlyTownMap } from './fly_town_map';

const KEYS = ['a', 'b', 'up', 'down', 'left', 'right', 'start', 'select'] as const;
const realFetch = globalThis.fetch;
beforeAll(() => {
  globalThis.fetch = vi.fn(async () => ({ json: async () => JSON.parse(readFileSync('data/town_map.json', 'utf8')) })) as never;
});
afterAll(() => { globalThis.fetch = realFetch; });
beforeEach(() => { vi.mocked(playSFX).mockClear(); for (const key of KEYS) setKey(key, false); updateInput(); syncJoypadRead(); });

interface Picture { white: boolean; texts: string[]; images: string[] }
/** Opened in Cerulean with Pallet, Viridian, Cerulean and Fuchsia visited. */
async function open(): Promise<{ picture(): Picture; tick(...held: GameButton[]): ReturnType<FlyTownMap['frame']>; read: ReturnType<typeof vi.fn> }> {
  const map = new FlyTownMap();
  await map.show('CeruleanCity', 0b1000_1011, '/gfx/sprites/red.png');
  const read = vi.fn(() => readJoypad());
  return {
    read,
    picture() {
      drawn.texts.length = 0; drawn.images.length = 0; drawn.white = false;
      map.render();
      return { white: drawn.white, texts: [...drawn.texts], images: [...drawn.images] };
    },
    tick(...held) {
      for (const key of KEYS) setKey(key, held.includes(key));
      updateInput();
      return map.frame(read);
    },
  };
}
const PALLET = 'bird@28,93', RED = 'red@92,21'; // town_map.json's squares at (x*8+12, y*8+5)
const UP = 'up_arrow@144,0', DOWN = 'up_arrow@0,0'; // the second is drawn flipped, from a translated origin

it('is white for 11 ticks, shows the bare map for 24 and the list for 15, then the arrows and the first read', async () => {
  const entries = JSON.parse(readFileSync('data/town_map.json', 'utf8')).entries as Record<string, { x: number; y: number }>;
  const at = (sheet: string, name: string) => `${sheet}@${entries[name].x * 8 + 12},${entries[name].y * 8 + 5}`;
  expect([at('bird', 'PalletTown'), at('red', 'CeruleanCity')]).toEqual([PALLET, RED]);
  const map = await open();
  const seen: Picture[] = [map.picture()];
  for (let tick = 1; tick <= 50; tick++) { map.tick(); seen.push(map.picture()); }
  expect(map.read).not.toHaveBeenCalled();
  const list = { white: false, texts: ['To@0,0', 'PALLET TOWN@3,0'] };
  expect(seen).toEqual([
    ...Array(11).fill({ white: true, texts: [], images: [] }),
    ...Array(24).fill({ white: false, texts: [], images: ['map'] }),
    ...Array(15).fill({ ...list, images: ['map', RED, PALLET] }),
    { ...list, images: ['map', RED, PALLET, UP, DOWN] },
  ]);
  map.tick(); expect(map.read).toHaveBeenCalledOnce();
  for (let tick = 0; tick < 60; tick++) { map.tick(); expect(map.picture()).toEqual(seen[50]); } // nothing blinks
});

it.each([['up', 'VIRIDIAN CITY', DOWN], ['down', 'FUCHSIA CITY', UP]] as const)(
  '%s shows the new name and moves the bird at once; only its own arrow is blank, for 15 ticks', async (key, name, otherArrow) => {
    const map = await open(); for (let tick = 0; tick < 50; tick++) map.tick();
    map.tick(key);
    expect(playSFX).toHaveBeenCalledWith('tink');
    for (let tick = 0; tick < 15; tick++) {
      const { texts, images } = map.picture();
      expect(texts).toEqual(['To@0,0', `${name}@3,0`]);
      expect(images.filter(image => image.startsWith('up_arrow'))).toEqual([otherArrow]);
      expect(images).not.toContain(PALLET);
      map.tick();
    }
    expect(map.picture().images.filter(image => image.startsWith('up_arrow'))).toEqual([UP, DOWN]);
    expect(map.read).toHaveBeenCalledOnce(); // no read during the redraw
    map.tick(); expect(map.read).toHaveBeenCalledTimes(2);
  });

it.each(['left', 'right', 'start', 'select'] as const)('%s does nothing, and the next tick still reads', async key => {
  const map = await open(); for (let tick = 0; tick < 50; tick++) map.tick();
  const before = map.picture();
  expect(map.tick(key)).toEqual({ kind: 'open' });
  expect(playSFX).not.toHaveBeenCalled(); expect(map.picture()).toEqual(before);
  expect(map.tick('b')).toEqual({ kind: 'back' });
  expect(map.read).toHaveBeenCalledTimes(2);
});

it('reads no joypad while it loads, so a B held since then closes the map at the first read', async () => {
  const map = await open();
  for (let tick = 0; tick < 20; tick++) map.tick();
  for (let tick = 20; tick < 50; tick++) expect(map.tick('b')).toEqual({ kind: 'open' });
  expect(map.tick('b')).toEqual({ kind: 'back' });
});
