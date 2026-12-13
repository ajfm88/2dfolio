import { describe, expect, it } from 'vitest';
import { browserPictureDecoder, type BrowserPictureIO } from './battle_picture_decode';

const picture = { width: 2, height: 3 } as CanvasImageSource & { width: number; height: number };
function rig(image: BrowserPictureIO['image'], context = true) {
  const canvases: { width: number; height: number }[] = [];
  const delays: number[] = [];
  const io: BrowserPictureIO = {
    image,
    canvas: () => {
      const canvas = { width: 0, height: 0, getContext: () => context ? {
        drawImage() {}, getImageData: () => ({ width: 2, height: 3, data: new Uint8ClampedArray(24) }),
      } : null };
      canvases.push(canvas);
      return canvas as unknown as HTMLCanvasElement;
    },
    delay: async ms => { delays.push(ms); },
  };
  return { decode: browserPictureDecoder(io), canvases, delays };
}

describe('browser picture decoder queue and retries', () => {
  it('starts 40 pictures in call order with no more than eight in flight', async () => {
    const starts: string[] = [], finish: Array<() => void> = [];
    let active = 0, peak = 0;
    const { decode } = rig(file => new Promise(resolve => {
      starts.push(file); active++; peak = Math.max(peak, active);
      finish.push(() => { active--; resolve(picture); });
    }));
    const all = Promise.all(Array.from({ length: 40 }, (_, i) => decode(`picture${i}.png`)));
    await Promise.resolve();
    expect(starts).toEqual(Array.from({ length: 8 }, (_, i) => `picture${i}.png`));
    for (let i = 0; i < 40; i++) { finish[i](); await new Promise(resolve => setTimeout(resolve, 0)); }
    expect(await all).toHaveLength(40);
    expect(starts).toEqual(Array.from({ length: 40 }, (_, i) => `picture${i}.png`));
    expect(peak).toBe(8);
  });

  it.each([1, 2])('recovers after %i failures with fresh URLs and exact delays', async failures => {
    const urls: string[] = [];
    const { decode, delays, canvases } = rig(async url => {
      urls.push(url);
      if (urls.length <= failures) throw new Error('The source image cannot be decoded.');
      return picture;
    });
    await expect(decode('gfx/sprites/front/25.png')).resolves.toMatchObject({ width: 2, height: 3 });
    expect(urls).toEqual(['gfx/sprites/front/25.png', ...Array.from({ length: failures }, (_, i) => `gfx/sprites/front/25.png?retry=${i + 1}`)]);
    expect(delays).toEqual([250, 1000].slice(0, failures));
    expect(canvases).toHaveLength(1);
    expect(canvases[0]).toMatchObject({ width: 0, height: 0 });
  });

  it('names the file and browser message after three failures while other pictures finish', async () => {
    const { decode, delays } = rig(async file => {
      if (file.startsWith('bad.png')) throw new Error('The source image cannot be decoded.');
      return picture;
    });
    const [bad, good] = await Promise.allSettled([decode('bad.png'), decode('good.png')]);
    expect(bad).toMatchObject({ status: 'rejected', reason: { message: 'Could not load bad.png: The source image cannot be decoded.' } });
    expect(good.status).toBe('fulfilled');
    expect(delays).toEqual([250, 1000]);
  });

  it('frees all eight slots after failures', async () => {
    const urls: string[] = [];
    const { decode } = rig(async file => {
      urls.push(file);
      if (file.startsWith('bad')) throw new Error('broken');
      return picture;
    });
    const results = await Promise.allSettled([...Array.from({ length: 8 }, (_, i) => decode(`bad${i}.png`)), decode('good.png')]);
    expect(results.slice(0, 8).every(result => result.status === 'rejected')).toBe(true);
    expect(results[8].status).toBe('fulfilled');
    expect(urls).toContain('good.png');
  });

  it('rejects a missing context immediately with its file and no retry', async () => {
    const urls: string[] = [];
    const { decode, delays } = rig(async file => { urls.push(file); return picture; }, false);
    await expect(decode('missing.png')).rejects.toThrow('Could not load missing.png: picture canvas context');
    expect(urls).toEqual(['missing.png']);
    expect(delays).toEqual([]);
  });
});
