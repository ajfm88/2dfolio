import type { Direction } from '../core';

type Phase = 'prelude' | 'music' | 'exitSpin' | 'rise' | 'extra' | 'fadeOut' | 'load'
  | 'entryDelay' | 'fadeIn' | 'fall' | 'entrySpin' | 'done';
export type EscapeRopeSound = 'teleport_exit1' | 'teleport_exit2' | 'teleport_enter1' | 'teleport_enter2';
export type EscapeRopeDeparture = 'ordinary' | 'pad-item' | 'warp-pad';
export interface EscapeRopeWhiteFade { direction: 'out' | 'in'; elapsed: number }

/** The ordinary-tile, CGB path through _LeaveMapAnim and EnterMapAnim.
 * A tick is one serviced frame. The owner supplies StopMusic(4) and the async map load. */
export class EscapeRopeAnimation {
  phase: Phase = 'prelude';
  direction: Direction;
  offsetY = 0;
  white = 0;
  private readonly departure: Direction;
  private readonly departureKind: EscapeRopeDeparture;
  private facing = 0;
  private departureSpritesHidden = 0;
  private delay = 16;
  private hold = 0;
  private row = 0;
  private frames = 5;
  private sound: EscapeRopeSound | null = null;
  private startMusic = false;
  private whiteFadeDirection: 'out' | 'in' | null = null;
  private whiteFadeElapsed = 0;
  private landingOnWarpPad = false;

  constructor(facing: Direction, hideDepartureSprites = false, departure: EscapeRopeDeparture = 'ordinary') {
    this.departure = facing;
    this.departureKind = departure;
    this.direction = facing;
    if (departure === 'warp-pad') this.phase = 'rise';
    if (hideDepartureSprites) this.departureSpritesHidden = 2;
  }

  get departureDirection(): Direction { return this.departure; }
  get hideDepartureSprites(): boolean { return this.departureSpritesHidden > 0; }
  get whiteFade(): EscapeRopeWhiteFade | null {
    if (this.whiteFadeDirection === null) return null;
    const active = this.phase === 'fadeOut' || (this.phase === 'fadeIn' && this.whiteFadeElapsed > 0)
      || (this.phase === 'fall' && this.whiteFadeDirection === 'in' && this.whiteFadeElapsed === 24 && this.row === 0);
    return active ? { direction: this.whiteFadeDirection, elapsed: this.whiteFadeElapsed } : null;
  }
  get landsOnWarpPad(): boolean { return this.landingOnWarpPad; }
  get standingDownPicture(): boolean {
    return this.phase === 'rise' || this.phase === 'fall' || (this.phase === 'extra' && this.offsetY === -80);
  }

  takeSound(): EscapeRopeSound | null {
    const result = this.sound;
    this.sound = null;
    return result;
  }

  takeStartMusic(): boolean {
    const result = this.startMusic;
    this.startMusic = false;
    return result;
  }

  get loading(): boolean { return this.phase === 'load'; }
  get complete(): boolean { return this.phase === 'done'; }

  /** Called once the destination is loaded, while the screen is white. */
  loaded(landsOnWarpPad = false): void {
    if (this.phase !== 'load') throw new Error('Escape Rope load out of order');
    this.phase = 'entryDelay';
    this.frames = this.departureKind === 'warp-pad' ? 12 : 32;
    // Ordinary special warps spend 20 frames in SpecialEnterMap. Warp pads call EnterMap directly.
    this.offsetY = -80; // $ec to $3c in five 16-pixel steps
    this.white = 1;
    this.row = 0;
    this.direction = 'down'; // SpecialEnterMap calls ResetPlayerSpriteData before EnterMapAnim.
    this.facing = 0; // InitFacingDirectionList starts the entry spin at DOWN.
    this.landingOnWarpPad = landsOnWarpPad;
    this.whiteFadeDirection = null;
    this.whiteFadeElapsed = 0;
  }

  tick(audioFading = false): void {
    if (this.departureSpritesHidden > 0) this.departureSpritesHidden--;
    switch (this.phase) {
      case 'prelude':
        if (--this.frames === 0) {
          if (this.departureKind === 'ordinary') { this.phase = 'music'; this.startMusic = true; }
          else { this.phase = 'rise'; this.row = 0; this.tick(); }
        }
        break;
      case 'music':
        if (!audioFading) { this.phase = 'exitSpin'; this.tick(false); }
        break;
      case 'exitSpin':
        if (this.hold > 0) { this.hold--; break; }
        this.rotate();
        if (this.delay % 4 === 0) this.sound = 'teleport_exit2';
        this.delay--;
        if (this.delay === 0) { this.phase = 'rise'; this.row = 0; }
        else this.hold = this.delay - 1;
        break;
      case 'rise':
        if (this.hold > 0) { this.hold--; break; }
        if (this.row === 0) this.sound = 'teleport_exit1';
        this.direction = 'down'; // The assembly passes the delay byte as the facing-list pointer.
        this.offsetY -= 16;
        this.row++;
        if (this.row === 5) {
          if (this.departureKind === 'ordinary') { this.phase = 'extra'; this.frames = 10; }
          else {
            this.phase = 'fadeOut'; this.frames = 0;
            this.whiteFadeDirection = 'out'; this.whiteFadeElapsed = 0;
            this.tick();
          }
        }
        else this.hold = 1; // GetPlayerTeleportAnimFrameDelay is 3 on DMG and 2 on SGB/CGB.
        break;
      case 'extra':
        if (--this.frames === 0) {
          this.phase = 'fadeOut'; this.frames = 0;
          this.whiteFadeDirection = 'out'; this.whiteFadeElapsed = 0;
          this.tick();
        }
        break;
      case 'fadeOut':
        // FadePal6, FadePal7, FadePal8: each palette holds for DelayFrames(8).
        this.whiteFadeElapsed = ++this.frames;
        this.white = Math.ceil(this.frames / 8) / 3;
        if (this.frames === 24) this.phase = 'load';
        break;
      case 'load': break;
      case 'entryDelay':
        if (--this.frames === 0) {
          this.phase = 'fadeIn'; this.frames = 0;
          this.whiteFadeDirection = 'in'; this.whiteFadeElapsed = 0;
        }
        break;
      case 'fadeIn':
        this.whiteFadeElapsed = ++this.frames;
        this.white = 1 - Math.ceil(this.frames / 8) / 3;
        if (this.frames === 24) {
          this.phase = 'fall';
        }
        break;
      case 'fall':
        if (this.hold > 0) { this.hold--; break; }
        if (this.row === 0) this.sound = 'teleport_enter1';
        this.direction = 'down'; // Same pointer bug as the rise.
        this.offsetY += 16;
        this.row++;
        if (this.row === 5) {
          this.sound = 'teleport_enter2';
          if (this.landingOnWarpPad) {
            this.direction = this.departure;
            this.phase = 'done';
          } else {
            this.phase = 'entrySpin';
            this.delay = 0;
            this.tick(); // PlaySound is followed by PlayerSpinInPlace in the same frame
          }
        } else this.hold = 1;
        break;
      case 'entrySpin':
        if (this.hold > 0) { this.hold--; break; }
        this.rotate();
        this.delay++;
        if (this.delay === 8) { this.direction = 'down'; this.phase = 'done'; }
        else this.hold = this.delay - 1;
        break;
      case 'done': break;
    }
  }

  private rotate(): void {
    this.direction = (['down', 'left', 'up', 'right'] as const)[this.facing];
    this.facing = (this.facing + 1) & 3;
  }
}
