import { isPassPressed, readJoypad } from '../input';
import { getNoTextDelay } from '../text/text_flags';
import type { TextBox } from '../text';
import { MenuInput } from './menu_input';
import { YesNoMenu } from './yes_no_menu';
import { SlotMachineScreen } from './slot_machine';

export type SlotMachineSound = 'press_ab' | 'slots_new_spin' | 'slots_stop_wheel' | 'slots_reward'
  | 'get_key_item' | 'get_item2';

export interface SlotMachinePorts {
  random(carryIn: 0 | 1): number;
  playSfx(name: SlotMachineSound): void;
  soundFinished(): boolean;
  readJoypad(): void;
  coinsChanged(coins: number): void;
  setMuteAudioAndPauseMusic(value: number): void;
}

export type SlotMachineSessionPhase =
  | 'betText' | 'bet' | 'notEnoughText' | 'waitSpinSound' | 'startText' | 'openingSpin'
  | 'spinDelay' | 'spinInputDelay' | 'rerollHalfDelay' | 'rerollAlignedDelay' | 'notThisTimeText'
  | 'yeahText' | 'yeahPause' | 'flash' | 'linedUpText' | 'linedUpWait' | 'payoutSoundWait' | 'payoutDelay'
  | 'outOfCoinsText' | 'outOfCoinsDelay' | 'oneMoreText' | 'oneMoreMenu' | 'done';

/** MainSlotMachineLoop, the match check and its reward/payout routines. */
export class SlotMachineSession {
  phase: SlotMachineSessionPhase = 'betText';
  private frames = 0;
  private openingPasses = 0;
  private betMenu: MenuInput | null = null;
  private readonly moreGo = new YesNoMenu();
  private pendingPayout = 0;
  private pendingFlashCount = 0;
  private flashStepsRemaining = 0;
  private payoutFlashCounter = 5;

  /** MainSlotMachineLoop prints the bet text right after GBPalNormal; PrintText's own
   *  Delay3 (box 'new') is the only wait before it. */
  constructor(readonly screen: SlotMachineScreen, private readonly text: TextBox, private readonly ports: SlotMachinePorts) {
    this.ports.setMuteAudioAndPauseMusic(0);
    this.print('_BetHowManySlotMachineText', 'betText');
  }

  get done(): boolean { return this.phase === 'done'; }
  get betCursor(): number | null { return this.phase === 'bet' ? this.betMenu?.item ?? 0 : null; }
  get moreGoVisible(): boolean { return this.phase === 'oneMoreMenu'; }

  tick(): void {
    if (this.done) return;
    switch (this.phase) {
      case 'betText':
      case 'notEnoughText':
      case 'startText':
      case 'notThisTimeText':
      case 'yeahText':
      case 'yeahPause':
      case 'linedUpText':
      case 'outOfCoinsText':
      case 'oneMoreText':
        this.advanceText();
        return;
      case 'bet':
        this.updateBetMenu();
        return;
      case 'waitSpinSound':
        if (!this.ports.soundFinished()) return;
        this.ports.playSfx('slots_new_spin');
        this.print('_StartSlotMachineText', 'startText');
        return;
      case 'openingSpin':
        this.advanceOpeningSpin();
        return;
      case 'spinDelay':
        if (--this.frames === 0) { this.phase = 'spinInputDelay'; this.frames = 1; }
        return;
      case 'spinInputDelay':
        if (--this.frames > 0) return;
        this.ports.readJoypad(); // DelayFrame, then JoypadLowSensitivity.
        this.applySpinPass(isPassPressed('a'));
        return;
      case 'rerollHalfDelay':
        if (--this.frames === 0) {
          this.screen.animateWheel3();
          this.phase = 'rerollAlignedDelay';
          this.frames = 1;
        }
        return;
      case 'rerollAlignedDelay':
        if (--this.frames === 0) this.checkStoppedWheels();
        return;
      case 'flash':
        this.advanceFlash();
        return;
      case 'linedUpWait':
        this.text.update();
        if (!this.text.isComplete) return;
        this.ports.setMuteAudioAndPauseMusic(1);
        this.phase = 'payoutSoundWait';
        return;
      case 'payoutSoundWait':
        if (this.ports.soundFinished()) this.payNextCoin();
        return;
      case 'payoutDelay':
        if (--this.frames === 0) this.payNextCoin();
        return;
      case 'outOfCoinsDelay':
        if (--this.frames === 0) this.phase = 'done';
        return;
      case 'oneMoreMenu':
        this.updateMoreGo();
        return;
      case 'done':
        return;
    }
  }

  renderMoreGo(): void { if (this.moreGoVisible) this.moreGo.render(); }

  private advanceText(): void {
    if (!this.text.isComplete) this.text.update();
    if (!this.text.isComplete) return;
    switch (this.phase) {
      case 'betText': this.enterBetMenu(); break;
      case 'notEnoughText': this.enterBetMenu(); break;
      case 'startText':
        // SpinWheels' first AnimWheel1/2/3 calls precede the first DelayFrames(2).
        this.screen.animateAllWheels();
        this.openingPasses = 1;
        this.frames = 2;
        this.phase = 'openingSpin';
        break;
      case 'notThisTimeText':
        this.ports.setMuteAudioAndPauseMusic(0);
        this.afterSpin();
        break;
      case 'yeahText':
        this.text.pauseTextCommand();
        this.phase = 'yeahPause';
        break;
      case 'yeahPause': this.finish300Reward(); break;
      case 'linedUpText':
        this.text.waitScrollButton(); // WaitForTextScrollButtonPress has no press sound.
        this.phase = 'linedUpWait';
        break;
      case 'outOfCoinsText': this.frames = 60; this.phase = 'outOfCoinsDelay'; break;
      case 'oneMoreText':
        this.moreGo.show({ actualRead: true, position: 'bottomRight' });
        this.phase = 'oneMoreMenu';
        break;
    }
  }

  private enterBetMenu(): void {
    this.betMenu = new MenuInput({ watched: ['a', 'b'], maxItem: 2, topX: 15, topY: 12, item: 0, rowStep: 2 });
    this.phase = 'bet';
  }

  private updateBetMenu(): void {
    if (!this.betMenu) throw new Error('slot bet menu missing');
    const keys = this.betMenu.update(this.ports.readJoypad, () => this.ports.playSfx('press_ab'));
    if (!keys) return;
    if (keys.includes('b')) {
      this.ports.setMuteAudioAndPauseMusic(0);
      this.phase = 'done'; this.betMenu = null; return;
    }
    if (!keys.includes('a')) return;
    const bet = 3 - this.betMenu.item;
    this.betMenu = null;
    if (bet > this.screen.coins) {
      this.print('_NotEnoughCoinsSlotMachineText', 'notEnoughText');
      return;
    }
    // SlotMachine_SetFlags clears carry with `and a` before its Random call.
    this.screen.placeBet(bet, this.ports.random);
    this.ports.coinsChanged(this.screen.coins);
    this.phase = 'waitSpinSound'; // WaitForSoundToFinish precedes SFX_SLOTS_NEW_SPIN.
  }

  private advanceOpeningSpin(): void {
    if (--this.frames > 0) return;
    if (this.openingPasses < 20) {
      this.screen.animateAllWheels();
      this.openingPasses++;
      this.frames = 2;
      return;
    }
    this.phase = 'spinInputDelay';
    this.frames = 1;
  }

  private applySpinPass(aPressed: boolean): void {
    const result = this.screen.spinPass(aPressed);
    if (result.stopSound) this.ports.playSfx('slots_stop_wheel');
    if (result.done) this.checkStoppedWheels();
    else {
      this.phase = 'spinDelay';
      this.frames = 2; // DelayFrames((wOnSGB xor 1) + 1) is 2 on the CGB path.
    }
  }

  private checkStoppedWheels(): void {
    const result = this.screen.checkForMatches();
    if (result.kind === 'reroll') {
      this.screen.animateWheel3();
      this.phase = 'rerollHalfDelay';
      this.frames = 1;
    } else if (result.kind === 'noMatch') {
      this.print('_NotThisTimeText', 'notThisTimeText');
    } else {
      this.beginReward(result.symbol);
    }
  }

  private beginReward(symbol: number): void {
    const winning = this.screen.winningSymbol;
    if (winning === null) throw new Error('slot win has no winning symbol');
    if (winning === 0) {
      this.pendingPayout = 300; this.pendingFlashCount = 0x14;
      this.print('_YeahText', 'yeahText');
      return;
    }
    if (winning === 4) {
      this.ports.playSfx('get_key_item');
      this.screen.flags = 0;
      this.pendingPayout = 100; this.pendingFlashCount = 8;
    } else if (winning === 8) {
      this.decrementAllowMatchesCounter();
      this.pendingPayout = 8; this.pendingFlashCount = 2;
    } else if (winning === 12 || winning === 16 || winning === 20) {
      this.decrementAllowMatchesCounter();
      this.pendingPayout = 15; this.pendingFlashCount = 4;
    } else {
      throw new RangeError(`unsupported slot symbol ${symbol.toString(16)}`);
    }
    this.beginFlash();
  }

  private finish300Reward(): void {
    this.ports.playSfx('get_item2');
    // PlaySound preserves the carry saved by its `xor a` immediately before
    // DetermineAudioFunction; Audio 3 dispatch restores that zero after SFX $89.
    const random = this.ports.random(0) & 0xff;
    if (random >= 0x80) this.screen.flags = 0;
    this.screen.allowMatchesCounter = 0;
    this.pendingPayout = 300;
    this.pendingFlashCount = 0x14;
    this.beginFlash();
  }

  private decrementAllowMatchesCounter(): void {
    if (this.screen.allowMatchesCounter !== 0)
      this.screen.allowMatchesCounter = (this.screen.allowMatchesCounter - 1) & 0xff;
  }

  private beginFlash(): void {
    this.flashStepsRemaining = this.pendingFlashCount;
    this.screen.toggleBGP();
    this.frames = 5;
    this.phase = 'flash';
  }

  private advanceFlash(): void {
    if (--this.frames > 0) return;
    if (--this.flashStepsRemaining > 0) {
      this.screen.toggleBGP();
      this.frames = 5;
      return;
    }
    this.screen.payout = this.pendingPayout;
    this.print('_LinedUpText', 'linedUpText', {
      bindings: { stringBuffer: String(this.pendingPayout) },
      asmEntry: { label: 'SymbolLinedUpSlotMachineText', next: '_LinedUpText' },
      asm: {
        SymbolLinedUpSlotMachineText: () => {
          this.screen.winningSymbolVisible = true;
          this.text.writeAt(18, 16, '▼');
          this.text.setCursor(5, 14);
          return '_LinedUpText';
        },
      },
    });
  }

  private payNextCoin(): void {
    if (this.screen.payout === 0) {
      this.screen.restoreOBP0();
      this.ports.setMuteAudioAndPauseMusic(0);
      this.afterSpin();
      return;
    }
    this.screen.payout--;
    // AddBCD fills a carry with $99, so the balance stays at 9999 while payout falls.
    this.screen.coins = Math.min(9999, this.screen.coins + 1);
    this.ports.coinsChanged(this.screen.coins);
    this.ports.playSfx('slots_reward');
    if (--this.payoutFlashCounter === 0) {
      this.screen.toggleOBP0();
      this.payoutFlashCounter = 5;
    }
    this.frames = this.screen.winningSymbol !== null && this.screen.winningSymbol < 7 ? 4 : 8;
    this.phase = 'payoutDelay';
  }

  private afterSpin(): void {
    this.screen.winningSymbolVisible = false;
    if (this.screen.coins === 0) this.print('_OutOfCoinsSlotMachineText', 'outOfCoinsText');
    else this.print('_OneMoreGoSlotMachineText', 'oneMoreText');
  }

  private updateMoreGo(): void {
    const answer = this.moreGo.update(this.ports.readJoypad);
    if (!answer) return;
    if (answer === 'no') {
      this.phase = 'done';
      return;
    }
    this.screen.putOutLitBalls();
    this.screen.payout = 0;
    this.print('_BetHowManySlotMachineText', 'betText');
    // DisplayTwoOptionMenu cleared BIT_NO_TEXT_DELAY; do not set it on the new round.
  }

  private print(program: string, phase: SlotMachineSessionPhase,
    options: { bindings?: { stringBuffer?: string }; asmEntry?: { label: string; next: string };
      asm?: Record<string, (state: { label: string; column: number; row: number }) => string | void> } = {}): void {
    this.text.print({ program }, { box: 'new', noDelay: getNoTextDelay(), ...options });
    this.phase = phase;
  }
}

/** Main uses the session's same joypad port as text and menu code. */
export const slotMachineReadJoypad = readJoypad;
