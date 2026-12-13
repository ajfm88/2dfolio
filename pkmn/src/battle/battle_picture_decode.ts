// Browser-only PNG decode adapter. The box builder and shared RGBA conversion stay in battle_pictures.ts.
import type { PictureDecoder } from './battle_pictures';

export interface BrowserPictureIO {
  image(file: string): Promise<CanvasImageSource & { width: number; height: number }>;
  canvas(): HTMLCanvasElement;
  delay?(ms: number): Promise<void>;
}
/** home/pics.asm:44-193 consumes decoded pixels; this adapter only replaces the development PNG decoder. */
export function browserPictureDecoder(io: BrowserPictureIO = {
  image: async file => { const image = new Image(); image.src = file; await image.decode(); return image; },
  canvas: () => document.createElement('canvas'),
  delay: ms => new Promise(resolve => setTimeout(resolve, ms)),
}): PictureDecoder {
  let active = 0;
  const waiting: Array<() => void> = [];
  const enter = (): Promise<void> => new Promise(resolve => {
    waiting.push(resolve);
    pump();
  });
  const pump = (): void => {
    while (active < 8 && waiting.length) {
      active++;
      waiting.shift()!();
    }
  };
  return async file => {
    await enter();
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt) await (io.delay ?? (ms => new Promise<void>(resolve => setTimeout(resolve, ms))))(attempt === 1 ? 250 : 1000);
        const url = attempt ? `${file}?retry=${attempt}` : file;
        try {
          const image = await io.image(url), canvas = io.canvas();
          canvas.width = image.width; canvas.height = image.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error(`Could not load ${file}: picture canvas context`);
          try {
            ctx.drawImage(image, 0, 0);
            return ctx.getImageData(0, 0, canvas.width, canvas.height);
          } finally {
            canvas.width = canvas.height = 0;
          }
        } catch (error) {
          if (error instanceof Error && error.message === `Could not load ${file}: picture canvas context`) throw error;
          if (attempt === 2) throw new Error(`Could not load ${file}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      throw new Error(`Could not load ${file}`);
    } finally {
      active--;
      pump();
    }
  };
}
