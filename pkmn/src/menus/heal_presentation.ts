// The party-screen heal presentation that field medicine (the bag's POTION path) and SOFTBOILED (START's party)
// share: the frozen row, the bar's override while UpdateHPBar2 runs, and ItemUseMedicine's
// .showHealingItemMessage (item_effects.asm:1342-1361): the redraw, the PrintText, 50 frames and the button wait.
// Frame counts are the ones field_medicine.ts measured; they live here once.

import type { BattlePokemon } from '../battle';
import type { StatusCondition } from '../battle/types';
import type { BgTransfer } from '../text/bg_transfer';
import type { TextBox } from '../text/textbox';
import { holdVBlank } from '../core/vblank_hold';
import { isPassPressed } from '../input';
import { HpBarAnimation, staticHpBarPixels, type HpBarFrame } from './hp_bar';
import type { PartyRowOverride } from './party_menu';

/** The target row as the screen last drew it, before the heal writes the party data. */
export interface FrozenRow { pixels: number; shownHp: number; status: StatusCondition }

export function freezeRow(mon: BattlePokemon): FrozenRow {
  return { pixels: staticHpBarPixels(mon.currentHp, mon.maxHp), shownHp: mon.currentHp, status: mon.status };
}

/** One UpdateHPBar2 frame: the bar and the number move; the bar color and the status stay as they were drawn. */
export function barRowOverride(frame: HpBarFrame, frozen: FrozenRow | null): PartyRowOverride {
  return {
    pixels: frame.pixels, shownHp: frame.shownHp,
    colorPixels: frozen?.pixels ?? frame.pixels, status: frozen?.status ?? null,
  };
}

/** One frame of a row's bar run, drawn over its frozen picture. Returns true on the run's last frame. */
export function tickHealBar(anim: HpBarAnimation, frozen: FrozenRow | null, setRow: (override: PartyRowOverride) => void): boolean {
  const frame = anim.tick();
  setRow(barRowOverride(frame, frozen));
  return frame.done;
}

export interface HealMessageHost {
  readonly textBox: TextBox;
  readonly transfer: BgTransfer;
  readonly partyMenu: { promptVisible: boolean };
}

type HealMessagePhase = 'clear' | 'palette' | 'text' | 'show' | 'hold' | 'wait';

/**
 * .showHealingItemMessage, one frame at a time. `printText` runs once, after the palette command;
 * `showRedraw` runs when the redraw is visible (the new rows, no cursor). frame() is true after A or B.
 */
export class HealMessage {
  private phase: HealMessagePhase = 'clear';
  private wait = 0;

  constructor(
    private readonly host: HealMessageHost,
    private readonly printText: () => void,
    private readonly showRedraw: () => void,
  ) {}

  /** The transfer is off while ClearScreen and the redraw run (3 frames before the palette command). */
  begin(): void {
    this.host.transfer.enabled = false;
    this.phase = 'clear';
    this.wait = 3;
  }

  /** `readJoypad` is the button wait's read; a caller that already read this frame passes nothing. */
  frame(readJoypad: () => void = () => {}): boolean {
    if (this.phase === 'wait') return this.waitPress(readJoypad);
    if (this.phase === 'hold') {
      this.wait -= 1;
      if (this.wait > 0) return false;
      this.phase = 'wait';
      return this.waitPress(readJoypad);
    }
    this.wait -= 1;
    if (this.wait > 0) return false;
    if (this.phase === 'clear') {
      this.phase = 'palette';
      // SET_PAL_PARTY_MENU: 2 held frames E+4..E+5, then CGB Delay3 E+6..E+8, before PrintText (#73).
      holdVBlank();
      this.wait = 5;
    } else if (this.phase === 'palette') {
      this.phase = 'text';
      this.wait = 3;
      // RedrawPartyMenu's PrintText: its box replaces the prompt.
      this.host.partyMenu.promptVisible = false;
      this.printText();
    } else if (this.phase === 'text') {
      this.phase = 'show';
      this.wait = 3;
      this.host.transfer.enabled = true;
      this.showRedraw();
    } else {
      this.phase = 'hold';
      this.wait = 50;
    }
    return false;
  }

  /** WaitForTextScrollButtonPress: one read per frame until A or B. */
  private waitPress(readJoypad: () => void): boolean {
    readJoypad();
    return isPassPressed('a') || isPassPressed('b');
  }
}
