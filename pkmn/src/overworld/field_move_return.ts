import { CloseSequence } from '../text/close_sequence';
import { textBgTransfer } from '../text/bg_transfer';
import { holdVBlank, isVBlankHeld, takeHeldFrame } from '../core/vblank_hold';
import type { GameMap } from './map';

/** The shared .goBackToMap return used by the START field moves. */
export class FieldMoveReturn {
  age = 0;
  private close: CloseSequence | null = null;
  private finished = false;

  constructor(
    readonly closeFrames: number,
    private readonly map: GameMap,
    private readonly updateSprites: () => void,
  ) {
    if (!Number.isInteger(closeFrames) || closeFrames < 1) throw new Error(`invalid field-move close cost ${closeFrames}`);
  }

  get complete(): boolean { return this.finished; }
  /** The map is white through V+38; V+39 starts the clean map with no sprites. */
  get white(): boolean { return this.age < 37 || this.close === null || this.close.elapsed <= 1; }
  get closeElapsed(): number { return this.close?.elapsed ?? 0; }

  frame(): void {
    if (this.finished) return;
    if (this.age < 37) {
      this.age++;
      if (this.age === 4) {
        textBgTransfer.enabled = false;
        this.map.reloadTilePatterns();
      }
      if (this.age === 29) {
        textBgTransfer.enabled = true;
        holdVBlank();
      }
      if (textBgTransfer.enabled && !isVBlankHeld()) textBgTransfer.tick();
      if (this.age === 30 || this.age === 31) takeHeldFrame();
      if (this.age === 37) this.close = new CloseSequence(this.closeFrames, this.updateSprites);
      return;
    }

    const close = this.close;
    if (!close) throw new Error('field-move close sequence is missing');
    if (close.firstFrame) textBgTransfer.tick();
    close.advance();
    if (close.complete) this.finished = true;
  }
}
