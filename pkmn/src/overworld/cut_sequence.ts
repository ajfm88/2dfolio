import { TextBox } from '../text/textbox';
import { textBgTransfer } from '../text/bg_transfer';
import { CloseSequence } from '../text/close_sequence';
import { holdVBlank, isVBlankHeld, takeHeldFrame } from '../core/vblank_hold';
import { suspendTileAnimations } from './tile_animation';
import { getCutData, replaceFacedCutBlock } from './cut';
import type { GameMap } from './map';
import type { CutData } from '../rom/extractors/cut_tree_blocks';

export type CutPhase = 'white' | 'map' | 'text' | 'copy' | 'redraw' | 'animation' | 'return' | 'close' | 'done';

/** UsedCut from the accepted party choice through the first overworld return. 02b owns the picture details. */
export class CutSequence {
  readonly text = new TextBox();
  phase: CutPhase = 'white';
  age = 0;
  postAge = -1;
  readonly copyFrames: number;
  readonly animationFrames: number;
  private restoreAnimations: (() => void) | null = null;
  private close: CloseSequence | null = null;
  private boxThirdSeen = false;
  private oldThirds = 0b111;
  readonly beforeBlock: { bx: number; by: number; id: number };

  constructor(
    private readonly map: GameMap,
    private readonly facedTx: number,
    private readonly facedTy: number,
    private readonly nickname: string,
    grass: boolean,
    private readonly playCutSound: () => void,
    private readonly closeFrames: () => number,
    private readonly updateSprites: () => void,
    private readonly data: CutData = getCutData(),
  ) {
    this.copyFrames = grass ? 4 : 2;
    this.animationFrames = grass ? 32 : 8;
    const bx = Math.floor(facedTx / 4), by = Math.floor(facedTy / 4);
    this.beforeBlock = { bx, by, id: map.getBlock(bx, by) };
  }

  get white(): boolean { return this.phase === 'white'; }
  get complete(): boolean { return this.phase === 'done'; }
  get endPostAge(): number { return this.copyFrames + 14 + this.animationFrames; }
  get showBox(): boolean { return this.phase === 'text' || this.phase === 'copy' || this.phase === 'redraw'; }
  /** VRAM still has the box's bottom third until that third transfers. */
  get visibleBox(): boolean { return this.boxThirdSeen && (this.oldThirds & 0b100) !== 0; }
  get oldThirdMask(): number { return this.oldThirds; }

  private transfer(): void {
    if (!textBgTransfer.enabled || isVBlankHeld()) return;
    const portion = textBgTransfer.nextPortion;
    textBgTransfer.tick();
    if (this.postAge >= 0 && this.postAge + 1 >= this.copyFrames + 15) this.oldThirds &= ~(1 << portion);
  }

  /** One field frame. TextBox owns the only joypad reads, during its text program. */
  frame(): void {
    if (this.complete) return;
    if (this.postAge >= 0) { this.transfer(); this.postFrame(); return; }
    this.age++;
    if (this.age === 4) textBgTransfer.enabled = false;
    if (this.age === 4) this.map.reloadTilePatterns();
    if (this.age === 29) { textBgTransfer.enabled = true; holdVBlank(); }
    if (this.age !== 44 && this.phase !== 'text') this.transfer();
    if (this.age === 30 || this.age === 31) takeHeldFrame();
    if (this.age === 41) this.phase = 'map';
    if (this.age === 44) {
      this.phase = 'text';
      this.text.printStandalone({ program: 'UsedCutText' }, { noDelay: true, bindings: { nameBuffer: this.nickname } });
      // PrintText writes before this frame's VBlank. Its bottom third arrives when the counter selects it.
      if (textBgTransfer.enabled && !isVBlankHeld()) {
        const portion = textBgTransfer.nextPortion;
        this.text.updateDisplay();
        if (portion === 2) this.boxThirdSeen = true;
      }
    } else if (this.phase === 'text') {
      const portion = textBgTransfer.nextPortion;
      this.text.update();
      if (textBgTransfer.enabled && portion === 2) this.boxThirdSeen = true;
      if (this.text.isComplete) { this.postAge = 0; this.phase = 'copy'; textBgTransfer.enabled = false; }
    }
  }

  private postFrame(): void {
    this.postAge++;
    const p = this.postAge, c = this.copyFrames, e = c + 14 + this.animationFrames;
    if (p === c) { // The last copy returns: ReplaceTreeTileBlock, then RedrawMapView, before the next VBlank.
      replaceFacedCutBlock(this.map, this.facedTx, this.facedTy, this.data);
      this.restoreAnimations = suspendTileAnimations(); holdVBlank();
    }
    if (p === c + 1 || p === c + 2) takeHeldFrame();
    if (p === c + 14) { this.restoreAnimations?.(); this.restoreAnimations = null; textBgTransfer.enabled = true; }
    if (p === c + 15) { this.phase = 'animation'; this.text.dismiss(); } // 02b: box and old tree leave by thirds.
    if (p === e) { this.playCutSound(); this.phase = 'return'; this.restoreAnimations = suspendTileAnimations(); textBgTransfer.enabled = false; holdVBlank(); }
    if (p === e + 1 || p === e + 2) takeHeldFrame();
    if (p === e + 14) {
      this.restoreAnimations?.(); this.restoreAnimations = null; textBgTransfer.enabled = true;
      this.close = new CloseSequence(this.closeFrames(), this.updateSprites);
      this.phase = 'close';
    }
    if (this.phase === 'close' && p > e + 14) {
      this.close!.advance();
      if (this.close!.complete) this.phase = 'done';
    }
    if (p < c + 15) this.phase = p <= c ? 'copy' : 'redraw';
  }
}
