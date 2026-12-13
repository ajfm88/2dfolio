import { getActivePalette, getCtx, getScale, loadSpriteMapped, obpMapping } from '../renderer';
import { CGB_PALETTES } from '../renderer/palettes';
import type { CutSpriteTile } from './cut_picture';

type CutAtlases = { treeStill: HTMLCanvasElement; treeFlash: HTMLCanvasElement; grass: HTMLCanvasElement };
const atlases = new Map<string, CutAtlases>();

async function loadWithRetry(url: string, palette: string, register: number): Promise<HTMLCanvasElement> {
  let failure: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try { return await loadSpriteMapped(url, obpMapping(register), palette); }
    catch (error) { failure = error; }
  }
  throw failure;
}

/** These committed PNGs are fetched before play; Cut never starts an image load in a frame. */
export async function loadCutPictureAssets(): Promise<void> {
  if (typeof Image === 'undefined') return; // Node test hosts do not render pixels.
  for (const palette of Object.keys(CGB_PALETTES)) {
    const treeStill = await loadWithRetry('/gfx/tilesets/overworld.png', palette, 0xe4);
    const treeFlash = await loadWithRetry('/gfx/tilesets/overworld.png', palette, 0x80);
    const grass = await loadWithRetry('/gfx/battle/move_anim_1.png', palette, 0xd0);
    atlases.set(palette, { treeStill, treeFlash, grass });
  }
}

/** Draw high OAM slots first. Lower slots and then field actors win overlaps. */
export function renderCutSprites(tiles: readonly CutSpriteTile[], isGrass: boolean): void {
  const atlas = atlases.get(getActivePalette()) ?? atlases.get('ROUTE');
  if (!atlas) return;
  const ctx = getCtx(), scale = getScale();
  for (let i = tiles.length - 1; i >= 0; i--) {
    const tile = tiles[i];
    const sheet = isGrass ? atlas.grass : tile.palette === 0x80 ? atlas.treeFlash : atlas.treeStill;
    const columns = Math.floor(sheet.width / 8);
    const sourceX = tile.tile % columns * 8, sourceY = Math.floor(tile.tile / columns) * 8;
    ctx.save();
    ctx.translate((tile.x + (tile.flipX ? 8 : 0)) * scale, (tile.y + (tile.flipY ? 8 : 0)) * scale);
    ctx.scale(tile.flipX ? -1 : 1, tile.flipY ? -1 : 1);
    ctx.drawImage(sheet, sourceX, sourceY, 8, 8, 0, 0, 8 * scale, 8 * scale);
    ctx.restore();
  }
}
