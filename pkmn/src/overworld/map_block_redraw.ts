// ReplaceTileBlock / RedrawMapView (engine/overworld/update_map.asm).
import { playSFX } from '../audio';
import { holdVBlank } from '../core/vblank_hold';
import { getMapPalette, setActivePalette } from '../renderer';
import { textBgTransfer } from '../text/bg_transfer';
import { suspendTileAnimations } from './tile_animation';
import type { GameMap } from './map';
import type { Player } from './player';

const PALETTE_COMMAND_FRAMES = 5; // RunDefaultPaletteCommand: two held frames, then Delay3.
const SCREEN_TILE_ROWS = 18;

/** ReplaceTileBlock compares linear map-block addresses against the current view pointer. */
export function isReplaceTileBlockInRedrawRange(
  stepX: number, stepY: number, mapWidth: number, blockX: number, blockY: number,
): boolean {
  const row = mapWidth + 6;
  const viewX = (stepX >> 1) - 2;
  const viewY = (stepY >> 1) - 2;
  const addressDelta = (blockY - viewY) * row + blockX - viewX;
  return addressDelta >= 0 && addressDelta <= 4 * row + 6;
}

export interface MapBlock {
  x: number;
  y: number;
  block: number;
}

export interface MapBlockRedrawOptions extends MapBlock {
  /** PlaySound before ReplaceTileBlock; it does not wait for the SFX. */
  sound?: string;
  /** PlaySound after the final RedrawMapView frame, or immediately after an off-view replacement. */
  soundAfter?: string;
}

/**
 * Several ReplaceTileBlock-like writes and then one RedrawMapView, in view or not: CinnabarGym_ReplaceTileBlock writes
 * the six gates without the range test (engine/events/hidden_events/cinnabar_gym_quiz.asm).
 */
export interface MapBlocksRedrawOptions {
  blocks: readonly MapBlock[];
}

/** An in-range block change copies the map view in nine two-row VBlank updates. */
export class MapBlockRedraw {
  private elapsed = 0;
  private nextRow = 0;
  private completed: boolean;
  private restoreAnimations: (() => void) | null = null;
  private readonly previousBgTransfer: boolean;
  private readonly soundAfter: string | undefined;

  constructor(private readonly map: GameMap, player: Player, options: MapBlockRedrawOptions | MapBlocksRedrawOptions) {
    const list = 'blocks' in options;
    this.soundAfter = list ? undefined : options.soundAfter;
    if (!list && options.sound) void playSFX(options.sound);
    this.previousBgTransfer = textBgTransfer.enabled;
    const cameraX = player.getCameraX(), cameraY = player.getCameraY();
    if (!list && !isReplaceTileBlockInRedrawRange(player.mapStepX, player.mapStepY, map.width, options.x, options.y)) {
      map.replaceBlock(options.x, options.y, options.block);
      this.completed = true;
      if (this.soundAfter) void playSFX(this.soundAfter);
      return; // ReplaceTileBlock returns without RedrawMapView when the address is outside its window.
    }

    map.beginViewRedraw(cameraX, cameraY);
    for (const write of list ? options.blocks : [options]) map.replaceBlock(write.x, write.y, write.block);
    this.restoreAnimations = suspendTileAnimations();
    textBgTransfer.enabled = false; // hAutoBGTransferEnabled = 0 in RedrawMapView.
    setActivePalette(getMapPalette(map.mapData!.name));
    holdVBlank();
    this.completed = false;
  }

  get framesElapsed(): number { return this.elapsed; }
  get copiedRows(): number { return this.nextRow; }
  get done(): boolean { return this.completed; }

  tick(): boolean {
    if (this.completed) return true;
    this.elapsed++;
    if (this.elapsed <= PALETTE_COMMAND_FRAMES) return false;
    this.map.copyViewRedrawRows(this.nextRow, 2);
    this.nextRow += 2;
    if (this.nextRow < SCREEN_TILE_ROWS) return false;
    this.finish();
    return true;
  }

  cancel(): void { this.finish(false); }

  private finish(playAfter = true): void {
    if (this.completed) return;
    this.map.endViewRedraw();
    textBgTransfer.enabled = this.previousBgTransfer;
    this.restoreAnimations?.();
    this.restoreAnimations = null;
    this.completed = true;
    if (playAfter && this.soundAfter) void playSFX(this.soundAfter);
  }
}
