// VermilionGymSetDoorTile / ReplaceTileBlock / RedrawMapView (scripts/VermilionGym.asm, engine/overworld/update_map.asm).
import { playSFX } from '../audio';
import { holdVBlank } from '../core/vblank_hold';
import { setActivePalette, getMapPalette } from '../renderer';
import { textBgTransfer } from '../text/bg_transfer';
import { suspendTileAnimations } from './tile_animation';
import type { GameMap } from './map';
import type { Player } from './player';

export const VERMILION_GYM_DOOR = { x: 2, y: 2, closedBlock: 0x24, openBlock: 0x05 } as const;
const PALETTE_COMMAND_FRAMES = 5; // two held frames, then Delay3
const SCREEN_TILE_ROWS = 18;

/** One map-script callback. Visible blocks run the palette command and nine two-row copies. */
export class VermilionGymDoorRedraw {
  private elapsed = 0;
  private nextRow = 0;
  private completed: boolean;
  private restoreAnimations: (() => void) | null = null;
  private readonly previousBgTransfer: boolean;

  constructor(private readonly map: GameMap, player: Player, open: boolean) {
    this.previousBgTransfer = textBgTransfer.enabled;
    if (open) void playSFX('go_inside'); // PlaySound SFX_GO_INSIDE; it does not wait here.
    if (player.mapStepY > 9) {
      map.replaceBlock(VERMILION_GYM_DOOR.x, VERMILION_GYM_DOOR.y, open ? VERMILION_GYM_DOOR.openBlock : VERMILION_GYM_DOOR.closedBlock);
      this.completed = true;
      return; // ReplaceTileBlock's visible-view pointer check returns before RedrawMapView.
    }

    map.beginViewRedraw(player.getCameraX(), player.getCameraY());
    map.replaceBlock(VERMILION_GYM_DOOR.x, VERMILION_GYM_DOOR.y, open ? VERMILION_GYM_DOOR.openBlock : VERMILION_GYM_DOOR.closedBlock);
    this.restoreAnimations = suspendTileAnimations();
    textBgTransfer.enabled = false; // hAutoBGTransferEnabled = 0 in RedrawMapView.
    setActivePalette(getMapPalette('VermilionGym'));
    holdVBlank(); // RunDefaultPaletteCommand's two frames without VBlank.
    this.completed = false;
  }

  get framesElapsed(): number { return this.elapsed; }
  get copiedRows(): number { return this.nextRow; }
  get done(): boolean { return this.completed; }

  /** Advance one DelayFrame. The final copied band returns to the caller in that same tick. */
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

  cancel(): void { this.finish(); }

  private finish(): void {
    if (this.completed) return;
    this.map.endViewRedraw();
    textBgTransfer.enabled = this.previousBgTransfer;
    this.restoreAnimations?.();
    this.restoreAnimations = null;
    this.completed = true;
  }
}

/** The off-screen ReplaceTileBlock path still updates wOverworldMap but has no delay. */
export function replaceVermilionGymDoorBlock(map: GameMap, open: boolean): void {
  if (open) void playSFX('go_inside');
  map.replaceBlock(VERMILION_GYM_DOOR.x, VERMILION_GYM_DOOR.y, open ? VERMILION_GYM_DOOR.openBlock : VERMILION_GYM_DOOR.closedBlock);
}
