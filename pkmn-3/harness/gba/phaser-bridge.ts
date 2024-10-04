/**
 * Bridge between the Gba engine (internal Canvas 2D) and Phaser.
 *
 * Creation of a Phaser texture from the GBA frame buffer, and update on
 * every frame. Phaser displays this texture as a normal Image.
 *
 * Usage in a scene:
 *   private bridge!: GbaPhaserBridge;
 *
 *   create() {
 *     const gba = new Gba();
 *     // ... setup palette/bg/tilemap ...
 *     this.bridge = new GbaPhaserBridge(this, gba, 'gba-frame');
 *     this.add.image(0, 0, 'gba-frame').setOrigin(0, 0);
 *   }
 *
 *   update() {
 *     this.bridge.tick();  // tick GBA + update texture
 *   }
 */
import Phaser from 'phaser';
import { Gba } from './gba';
import { SCREEN_W, SCREEN_H } from './types';

export class GbaPhaserBridge {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private imageData: ImageData;

  constructor(
    private scene: Phaser.Scene,
    public readonly gba: Gba,
    public readonly textureKey: string,
  ) {
    // Creates a 2D canvas 240×160 in the DOM (off-screen, not attached)
    this.canvas = document.createElement('canvas');
    this.canvas.width = SCREEN_W;
    this.canvas.height = SCREEN_H;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('GbaPhaserBridge: failed to create 2D context');
    this.ctx = ctx;
    this.imageData = this.ctx.createImageData(SCREEN_W, SCREEN_H);

    // Registers it as a Phaser texture. addCanvas creates a CanvasTexture
    // that shares its pixels with our DOM canvas.
    if (this.scene.textures.exists(textureKey)) {
      this.scene.textures.remove(textureKey);
    }
    this.scene.textures.addCanvas(textureKey, this.canvas);
  }

  /** Tick: renders the GBA frame + updates the Phaser texture. */
  tick(): void {
    this.gba.tick();
    // Cave darkness (Flash): rendered 1:1 by the WIN0 window, per scanline, by the
    // compositor (field_screen_effect.ts::InitCurrentFlashLevelScanlineEffect +
    // AnimateFlash → REG_WIN0H per HBlank). The former post-process workaround flash-mask.ts
    // (black circular mask on the frame buffer) was removed.
    const fb = this.gba.getFrameBuffer();
    // Copy frame buffer GBA → ImageData → Canvas
    this.imageData.data.set(fb);
    this.ctx.putImageData(this.imageData, 0, 0);
    // Notify Phaser that the texture changed
    const tex = this.scene.textures.get(this.textureKey);
    if (tex && (tex as Phaser.Textures.CanvasTexture).refresh) {
      (tex as Phaser.Textures.CanvasTexture).refresh();
    }
  }

  /** Cleanup when the scene closes.
   *  ⚠️ DO NOT remove the texture here: if the Phaser frameImg still refers to this texture
   *  on the next render, we get "Cannot read properties of null (reading 'glTexture')".
   *  Phaser cleans up the texture automatically when the scene shuts down.
   *  This method stays for API compatibility — a no-op as a precaution. */
  destroy(): void {
    // Intentional no-op. The texture will be cleaned up by Phaser at scene shutdown.
  }
}
