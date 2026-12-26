import { getCtx, getScale, loadSprite } from '../renderer';
import type { Player } from './player';
import { fishingRodOam, type FishingAnimationView } from './field_fishing';

interface FishingVisualAssets {
  front: HTMLCanvasElement;
  back: HTMLCanvasElement;
  side: HTMLCanvasElement;
  rod: HTMLCanvasElement;
}

let assets: FishingVisualAssets | null = null;

/** Colours the tiles in the palette active now. Player.loadSprite calls it with Red's own sheets on every map load,
 *  so the pasted lower half always matches the upper half (loadSprite caches each palette's colouring). */
export async function loadFishingVisualAssets(): Promise<void> {
  const [front, back, side, rod] = await Promise.all([
    loadSprite('/gfx/overworld/fishing_front.png'),
    loadSprite('/gfx/overworld/fishing_back.png'),
    loadSprite('/gfx/overworld/fishing_side.png'),
    loadSprite('/gfx/overworld/fishing_rod.png'),
  ]);
  assets = { front, back, side, rod };
}

function getAssets(): FishingVisualAssets {
  if (!assets) throw new Error('fishing graphics have not been loaded');
  return assets;
}

/** LoadAnimSpriteGfx overwrites the lower two tiles of Red's three standing images. */
export function createFishingPlayerSheet(walkingSheet: HTMLCanvasElement): HTMLCanvasElement {
  const gfx = getAssets();
  const result = document.createElement('canvas');
  result.width = walkingSheet.width;
  result.height = walkingSheet.height;
  const ctx = result.getContext('2d');
  if (!ctx) throw new Error('fishing player canvas has no 2D context');
  ctx.drawImage(walkingSheet, 0, 0);
  ctx.drawImage(gfx.front, 0, 0, 16, 8, 0, 8, 16, 8); // tile $02
  ctx.drawImage(gfx.back, 0, 0, 16, 8, 0, 24, 16, 8); // tile $06
  ctx.drawImage(gfx.side, 0, 0, 16, 8, 0, 40, 16, 8); // tile $0a
  return result;
}

/** Render OAM entry 39 (the one-tile fishing rod), including the up-facing hide. */
export function drawFishingRod(view: FishingAnimationView): void {
  if (view.rodY - 16 >= 144) return; // the up-facing hide writes SCREEN_HEIGHT_PX + OAM_Y_OFS
  const { rod } = getAssets();
  const oam = fishingRodOam(view.facing);
  const scale = getScale(), ctx = getCtx();
  // Hardware subtracts the OAM offsets (+8, +16); the field is drawn 4 px above the cartridge's (player.ts render).
  const x = oam.x - 8, y = view.rodY - 16 - 4;
  ctx.save();
  if (oam.flipX) {
    ctx.translate((x + 8) * scale, y * scale);
    ctx.scale(-1, 1);
    ctx.drawImage(rod, (oam.tile - 0xfd) * 8, 0, 8, 8, 0, 0, 8 * scale, 8 * scale);
  } else {
    ctx.drawImage(rod, (oam.tile - 0xfd) * 8, 0, 8, 8, x * scale, y * scale, 8 * scale, 8 * scale);
  }
  ctx.restore();
}

/** Copy the fishing sprite Y bit to the renderer's player object for the 10 shakes. */
export function applyFishingPlayerOffset(player: Player, view: FishingAnimationView | null): void {
  player.setFishingYOffset(view?.playerYOffset ?? 0);
}
