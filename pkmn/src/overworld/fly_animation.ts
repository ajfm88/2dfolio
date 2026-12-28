import type { Direction } from '../core';

export const FLY_PATH_1 = [
  [0x3c, 0x48], [0x3c, 0x50], [0x3b, 0x58], [0x3a, 0x60], [0x39, 0x68], [0x37, 0x70],
  [0x37, 0x78], [0x33, 0x80], [0x30, 0x88], [0x2d, 0x90], [0x2a, 0x98], [0x27, 0xa0],
] as const;
export const FLY_PATH_2 = [
  [0x1a, 0x90], [0x19, 0x80], [0x17, 0x70], [0x15, 0x60], [0x12, 0x50], [0x0f, 0x40],
  [0x0c, 0x30], [0x09, 0x20], [0x05, 0x10], [0x00, 0x00], [0xf0, 0x00],
] as const;
export const FLY_PATH_ARRIVAL = [
  [0x05, 0x98], [0x0f, 0x90], [0x18, 0x88], [0x20, 0x80], [0x27, 0x78], [0x2d, 0x70],
  [0x32, 0x68], [0x36, 0x60], [0x39, 0x58], [0x3b, 0x50], [0x3c, 0x48], [0x3c, 0x40],
] as const;

type Phase = 'prelude' | 'music' | 'spriteCopy' | 'flap' | 'path1' | 'wait40' | 'path2' | 'fadeOut'
  | 'load' | 'entryDelay' | 'fadeIn' | 'arrivalPath' | 'playerCopy' | 'soundWait' | 'done';

/** _LeaveMapAnim / EnterMapAnim's FLY branch and DoFlyAnimation (player_animations.asm). */
export class FlyAnimation {
  phase: Phase = 'prelude';
  direction: Direction;
  white = 0;
  offsetX = 0;
  offsetY = 0;
  private readonly departureDirection: Direction;
  private frame = 5;
  private copyFrames = 0;
  private stepIndex = 0;
  private stepFrame = 0;
  private pictureWalking = false;
  private pendingOffset: { x: number; y: number } | null = null;
  private sound: 'fly' | null = null;
  private stopMusic = false;
  private arriving = false;

  constructor(facing: Direction) {
    this.departureDirection = facing;
    this.direction = facing;
  }

  get birdVisible(): boolean {
    return this.phase === 'spriteCopy' || this.phase === 'flap' || this.phase === 'path1'
      || this.phase === 'wait40' || this.phase === 'path2' || this.phase === 'arrivalPath';
  }
  /** Tall grass covers the standing bird until it moves, as it covered the player. */
  get grassOverBird(): boolean { return this.phase === 'flap' || (this.phase === 'spriteCopy' && !this.arriving); }
  get walkingPicture(): boolean { return this.pictureWalking; }
  takeStopMusic(): boolean { const value = this.stopMusic; this.stopMusic = false; return value; }
  takeSound(): 'fly' | null { const value = this.sound; this.sound = null; return value; }
  get loading(): boolean { return this.phase === 'load'; }
  get complete(): boolean { return this.phase === 'done'; }

  loaded(): void {
    if (this.phase !== 'load') throw new Error('FLY destination load out of order');
    this.arriving = true;
    this.phase = 'entryDelay';
    this.frame = 32; // SpecialEnterMap 20 + LoadMapData 5 + player graphics 4 + EnterMapAnim Delay3.
    this.offsetX = 0;
    this.offsetY = 0xec - 0x3c;
    this.white = 1;
    this.direction = 'down';
    this.stepIndex = 0;
    this.stepFrame = 0;
    this.pendingOffset = null;
  }

  tick(audioFading = false, soundFinished = false): void {
    if (this.pendingOffset) {
      this.offsetX = this.pendingOffset.x;
      this.offsetY = this.pendingOffset.y;
      this.pendingOffset = null;
    }
    switch (this.phase) {
      case 'prelude':
        if (--this.frame === 0) { this.phase = 'music'; this.stopMusic = true; }
        break;
      case 'music':
        if (!audioFading) { this.phase = 'spriteCopy'; this.copyFrames = 4; this.direction = this.departureDirection; this.tickCopy(); }
        break;
      case 'spriteCopy': this.tickCopy(); break;
      case 'flap':
        if (this.stepIndex === 0 && this.stepFrame === 0) this.direction = 'right';
        if (this.tickRepeatedPicture(8)) {
          this.phase = 'path1'; this.direction = 'right'; this.stepIndex = 0; this.stepFrame = 0; this.sound = 'fly';
        }
        break;
      case 'path1':
        if (this.tickPath(FLY_PATH_1)) { this.phase = 'wait40'; this.frame = 40; }
        break;
      case 'wait40':
        if (--this.frame === 0) { this.phase = 'path2'; this.direction = 'left'; this.stepIndex = 0; this.stepFrame = 0; }
        break;
      case 'path2':
        if (this.tickPath(FLY_PATH_2)) { this.phase = 'fadeOut'; this.frame = 0; }
        break;
      case 'fadeOut':
        this.white = Math.ceil(++this.frame / 8) / 3;
        if (this.frame === 24) this.phase = 'load';
        break;
      case 'load': break;
      case 'entryDelay':
        if (--this.frame === 0) { this.phase = 'fadeIn'; this.frame = 0; }
        break;
      case 'fadeIn':
        this.white = 1 - Math.ceil(++this.frame / 8) / 3;
        if (this.frame === 24) {
          this.phase = 'spriteCopy'; this.copyFrames = 4; this.direction = 'left';
        }
        break;
      case 'arrivalPath':
        if (this.tickPath(FLY_PATH_ARRIVAL)) { this.phase = 'playerCopy'; this.frame = 4; }
        break;
      case 'playerCopy':
        if (--this.frame === 0) this.phase = 'soundWait';
        break;
      case 'soundWait':
        if (soundFinished) { this.direction = 'down'; this.phase = 'done'; }
        break;
      case 'done': break;
    }
  }

  private tickCopy(): void {
    if (--this.copyFrames !== 0) return;
    if (this.arriving) {
      this.direction = 'left'; this.phase = 'arrivalPath'; this.stepIndex = 0; this.stepFrame = 0;
      this.sound = 'fly';
    } else {
      this.phase = 'flap'; this.stepIndex = 0; this.stepFrame = 0;
    }
  }

  private tickRepeatedPicture(count: number): boolean {
    if (this.stepFrame === 0) this.pictureWalking = this.stepIndex % 2 === 0;
    if (++this.stepFrame < 3) return false;
    this.stepFrame = 0;
    this.stepIndex++;
    return this.stepIndex === count;
  }

  private tickPath(path: readonly (readonly [number, number])[]): boolean {
    if (this.stepFrame === 0) this.pictureWalking = this.stepIndex % 2 === 0;
    if (++this.stepFrame < 3) return false;
    const [y, x] = path[this.stepIndex];
    this.pendingOffset = { x: x - 0x40, y: y - 0x3c };
    this.stepFrame = 0;
    this.stepIndex++;
    return this.stepIndex === path.length;
  }
}
