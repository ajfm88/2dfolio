import type { SlotMachineData } from '../rom/extractors/slot_machine';
import { gbcPaletteFromBytes, getPaletteColors } from '../renderer/palettes';
import { getCtx, loadFont, loadTileset } from '../renderer/renderer';
import { useBorderTiles } from '../text';
import { drawBox, drawText } from './menu_render';

export interface SlotOamEntry { y: number; x: number; tile: number; attributes: number }
export type SlotWheel = 0 | 1 | 2;
export type SlotMatchLine = readonly [number, number, number];

const WIDTH = 160;
const HEIGHT = 144;
const TILE_BYTES = 16;
const TILE_COLUMNS = 20;
const TILE_ROWS = 18;
const SYMBOL_7 = 0x02;
const SYMBOL_BAR = 0x06;
const SYMBOL_CHERRY = 0x0a;
const PALETTE_REGISTER_NORMAL = 0xe4;

/** MainSlotMachineLoop's line order from slot_machine.asm: 370-405. */
export function slotMatchLines(bet: number): readonly SlotMatchLine[] {
  return bet === 3
    ? [[0, 1, 2], [2, 1, 0], [2, 2, 2], [0, 0, 0], [1, 1, 1]]
    : bet === 2 ? [[2, 2, 2], [0, 0, 0], [1, 1, 1]] : [[1, 1, 1]];
}

export interface SlotTextPalette {
  fontCanvas: HTMLCanvasElement;
  borderCanvas: HTMLCanvasElement;
}

let slotBorderTiles: HTMLCanvasElement | null = null;
let slotTextPalette: SlotTextPalette | null = null;
let slotFlashTextPalette: SlotTextPalette | null = null;

function flashedTextCanvas(source: HTMLCanvasElement, color3: readonly number[], color2: readonly number[], font: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Slot Machine text palette canvas has no 2D context');
  context.drawImage(source, 0, 0);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let at = 0; at < image.data.length; at += 4) {
    if (image.data[at + 3] === 0) continue;
    const matchesSlotShade3 = image.data[at] === color3[0] && image.data[at + 1] === color3[1]
      && image.data[at + 2] === color3[2];
    const isFontInk = font && image.data[at] === 24 && image.data[at + 1] === 24 && image.data[at + 2] === 24;
    if (!matchesSlotShade3 && !isFontInk) continue;
    image.data[at] = color2[0]; image.data[at + 1] = color2[1]; image.data[at + 2] = color2[2];
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** Prepare the font border remapped by SetPal_Slots' palette 0. */
export async function loadSlotMachinePaletteAssets(): Promise<void> {
  const [font, border] = await Promise.all([
    loadFont('/gfx/font/font.png'), loadTileset('/gfx/font/font_extra.png', 'SLOTS1'),
  ]);
  slotBorderTiles = border;
  const palette = getPaletteColors('SLOTS1');
  slotTextPalette = { fontCanvas: font, borderCanvas: border };
  slotFlashTextPalette = {
    fontCanvas: flashedTextCanvas(font, palette[3], palette[2], true),
    borderCanvas: flashedTextCanvas(border, palette[3], palette[2], false),
  };
}

export function useSlotMachinePaletteAssets(): void {
  if (!slotBorderTiles) throw new Error('Slot Machine font palette has not been loaded');
  useBorderTiles(slotBorderTiles);
}

export function getSlotMachineTextPalette(flashed: boolean): SlotTextPalette | null {
  const palette = flashed ? slotFlashTextPalette : slotTextPalette;
  return palette;
}

/** The cartridge's copied screen tiles, three byte-indexed reels and Shadow OAM. */
export class SlotMachineScreen {
  readonly tilemap: number[] = Array(TILE_COLUMNS * TILE_ROWS).fill(0);
  readonly offsets: [number, number, number] = [0x1c, 0x1c, 0x1c];
  readonly oam: SlotOamEntry[] = Array.from({ length: 36 }, () => ({ y: 0, x: 0, tile: 0, attributes: 0 }));
  /** wSlotMachineWheel1SlipCounter and wSlotMachineWheel2SlipCounter; wheel 3 has none. */
  readonly slipCounters: [number, number] = [0, 0];
  /** GetWheel*Tiles writes only when an early-stop routine asks for that wheel. */
  readonly wheelSymbols: [[number, number, number], [number, number, number], [number, number, number]] = [
    [0, 0, 0], [0, 0, 0], [0, 0, 0],
  ];
  coins: number;
  payout = 0;
  flags = 0;
  allowMatchesCounter = 0;
  rerollCounter = 0;
  bet = 0;
  stoppingWhichWheel = 0;
  winningSymbol: number | null = null;
  winningSymbolVisible = false;
  bgpRegister = PALETTE_REGISTER_NORMAL;
  obp0Register = PALETTE_REGISTER_NORMAL;
  private _lastRandom: number | null = null;

  constructor(readonly data: SlotMachineData, coins: number, readonly modeChance: number) {
    this.coins = coins;
    this.tilemap.splice(0, data.tilemap.length, ...data.tilemap);
    // LoadSlotMachineTiles initializes $1c and immediately animates each reel. Its
    // caller's 20-byte FillMemory then clears the WRAM block without changing OAM.
    for (const wheel of [0, 1, 2] as const) this.animateWheel(wheel);
    this.offsets[0] = this.offsets[1] = this.offsets[2] = 0;
    this.payout = 0;
    this.flags = 0;
    this.slipCounters[0] = this.slipCounters[1] = 0;
    this.rerollCounter = 0;
    this.stoppingWhichWheel = 0;
  }

  get lastRandom(): number | null { return this._lastRandom; }

  tileAt(x: number, y: number): number { return this.tilemap[y * TILE_COLUMNS + x] ?? 0; }

  /** SlotMachine_SetFlags; returns the result of the one Random call, if any. */
  setFlags(randomInput: number | ((carryIn: 0 | 1) => number)): number | null {
    if (this.flags & 0x80) return null;
    if (this.allowMatchesCounter !== 0) {
      this.flags |= 0x40;
      return null;
    }
    this._lastRandom = (typeof randomInput === 'function' ? randomInput(0) : randomInput) & 0xff;
    if (this._lastRandom === 0) {
      this.allowMatchesCounter = 60;
      return this._lastRandom;
    }
    if (this._lastRandom > this.modeChance) this.flags |= 0x80;
    else if (this._lastRandom > 210) this.flags |= 0x40;
    else this.flags = 0;
    return this._lastRandom;
  }

  /** SubBCD, light balls, flags, then $04 into both slip counters and the reroll counter. */
  placeBet(bet: number, random: number | ((carryIn: 0 | 1) => number)): void {
    if (![1, 2, 3].includes(bet)) throw new RangeError(`invalid slot bet ${bet}`);
    if (bet > this.coins) throw new RangeError(`slot bet ${bet} exceeds ${this.coins} coins`);
    this.bet = bet;
    this.coins -= bet;
    this.payout = 0;
    this.lightBalls(bet);
    this.setFlags(random);
    this.slipCounters[0] = this.slipCounters[1] = 4;
    this.rerollCounter = 4;
    this.stoppingWhichWheel = 0;
  }

  putOutLitBalls(): void { this.writeBallRows(0x23, [2, 4, 6, 8, 10]); }

  lightBalls(bet: number): void {
    const rows = bet === 1 ? [6] : bet === 2 ? [4, 8, 6] : [2, 10, 4, 8, 6];
    this.writeBallRows(0x23, [2, 4, 6, 8, 10]);
    this.writeBallRows(0x14, rows);
  }

  /** One of SlotMachine_SpinWheels' first twenty calls; the delay is owned by its caller. */
  animateAllWheels(): void {
    this.animateWheel(0); this.animateWheel(1); this.animateWheel(2);
  }

  /** One post-opening pass: accepts a fresh A if allowed, then stop-or-animates 1, 2, 3.
   *  HandleInputWhileWheelsSpin gates A only while wheel 1 or 2 is slipping; any other
   *  value (0, or 3 and up once wheel 3 is armed) increments and plays the stop sound. */
  spinPass(aPressed: boolean): { done: boolean; stopSound: boolean; acceptedA: boolean } {
    let acceptedA = false;
    if (aPressed) {
      const stopping = this.stoppingWhichWheel;
      const slipping = stopping === 1 ? this.slipCounters[0] : stopping === 2 ? this.slipCounters[1] : 0;
      if (slipping === 0) {
        this.stoppingWhichWheel = (stopping + 1) & 0xff;
        acceptedA = true;
      }
    }

    this.stopOrAnimateWheel(0);
    this.stopOrAnimateWheel(1);
    const wheel3Stopped = this.stopOrAnimateWheel(2);
    return { done: wheel3Stopped, stopSound: acceptedA, acceptedA };
  }

  /** SlotMachine_GetWheel3Tiles falls through both other readers before each check. */
  checkForMatches(): { kind: 'reroll' } | { kind: 'noMatch' } | { kind: 'win'; symbol: number } {
    for (const wheel of [2, 1, 0] as const) {
      this.wheelSymbols[wheel].splice(0, 3, ...this.threeSymbols(wheel, this.offsets[wheel]));
    }
    const allowed = this.flags & 0xc0;
    for (const [row1, row2, row3] of slotMatchLines(this.bet)) {
      const symbol = this.wheelSymbols[0][row1]!;
      if (this.wheelSymbols[1][row2] !== symbol || this.wheelSymbols[2][row3] !== symbol) continue;
      if (allowed === 0 || (!(this.flags & 0x80) && symbol < SYMBOL_BAR + 1)) return { kind: 'reroll' };
      this.winningSymbol = (symbol - 2) & 0xff;
      return { kind: 'win', symbol };
    }
    if (allowed === 0) return { kind: 'noMatch' };
    this.rerollCounter = (this.rerollCounter - 1) & 0xff;
    return this.rerollCounter === 0 ? { kind: 'noMatch' } : { kind: 'reroll' };
  }

  animateWheel3(): void { this.animateWheel(2); }

  toggleBGP(): void { this.bgpRegister ^= 0x40; }
  toggleOBP0(): void { this.obp0Register ^= 0x40; }
  restoreOBP0(): void { this.obp0Register = PALETTE_REGISTER_NORMAL; }

  textPalette(): SlotTextPalette | null { return getSlotMachineTextPalette(this.bgpRegister !== PALETTE_REGISTER_NORMAL); }

  /** The text_asm winning symbol: raw SlotMachineTiles2 bytes in SLOTS1, not copied art. */
  winningSymbolPixels(): Uint8ClampedArray | null {
    if (this.winningSymbol === null) return null;
    const tiles = [this.winningSymbol + 0x27, this.winningSymbol + 0x28,
      this.winningSymbol + 0x25, this.winningSymbol + 0x26];
    const pixels = new Uint8ClampedArray(16 * 16 * 4);
    const palette = gbcPaletteFromBytes(this.data.palettes[0]!);
    for (let tileRow = 0; tileRow < 2; tileRow++) for (let tileColumn = 0; tileColumn < 2; tileColumn++) {
      const tile = tiles[tileRow * 2 + tileColumn]!;
      for (let py = 0; py < 8; py++) {
        const source = tile * TILE_BYTES + py * 2;
        const low = this.data.bgTiles[source] ?? 0;
        const high = this.data.bgTiles[source + 1] ?? 0;
        for (let px = 0; px < 8; px++) {
          const bit = 7 - px;
          const shade = ((low >>> bit) & 1) | (((high >>> bit) & 1) << 1);
          const color = (this.bgpRegister >>> (shade * 2)) & 3;
          const rgb = palette[color]!;
          const x = tileColumn * 8 + px, y = tileRow * 8 + py;
          const at = (y * 16 + x) * 4;
          pixels[at] = rgb[0]; pixels[at + 1] = rgb[1]; pixels[at + 2] = rgb[2]; pixels[at + 3] = 255;
        }
      }
    }
    return pixels;
  }

  drawWinningSymbol(): void {
    if (!this.winningSymbolVisible) return;
    const pixels = this.winningSymbolPixels();
    if (!pixels) return;
    // PrintWinningSymbol: +$27/+$28 at (2,13)-(3,13) on top, +$25/+$26 at (2,14)-(3,14) below.
    getCtx().putImageData(new ImageData(pixels as ImageDataArray, 16, 16), 2 * 8, 13 * 8);
  }

  /** Cartridge byte offset of each reel; only odd offsets are eligible to stop. */
  stopEligible(wheel: SlotWheel): boolean { return (this.offsets[wheel] & 1) === 1; }

  /** Six visible OAM rows from offset..offset+5, paired tiles, behind the BG. */
  private animateWheel(wheel: SlotWheel): void {
    const baseX = [0x30, 0x50, 0x70][wheel]!;
    const offset = this.offsets[wheel];
    for (let row = 0; row < 6; row++) {
      const tile = this.data.wheels[wheel]?.[offset + row];
      if (tile === undefined) throw new RangeError(`slot wheel ${wheel + 1} offset ${offset} row ${row} exceeds its 36-byte table`);
      const index = wheel * 12 + row * 2;
      const y = 0x58 - row * 8;
      this.oam[index] = { y, x: baseX, tile, attributes: 0x80 };
      this.oam[index + 1] = { y, x: baseX + 8, tile: (tile + 1) & 0xff, attributes: 0x80 };
    }
    this.offsets[wheel] = offset + 1 === 30 ? 0 : offset + 1;
  }

  private stopOrAnimateWheel(wheel: SlotWheel): boolean {
    const requested = this.stoppingWhichWheel >= wheel + 1;
    if (!requested) { this.animateWheel(wheel as SlotWheel); return false; }
    const offset = this.offsets[wheel]!;
    if ((offset & 1) === 0) { this.animateWheel(wheel as SlotWheel); return false; }
    if (wheel === 2) return true;

    const slipWheel = wheel as 0 | 1;
    const slip = this.slipCounters[slipWheel];
    if (slip === 0) return false;
    this.slipCounters[slipWheel] = slip - 1;
    const stopEarly = wheel === 0 ? this.stopWheel1Early(offset) : this.stopWheel2Early(offset);
    if (stopEarly) this.slipCounters[slipWheel] = 0;
    else this.animateWheel(wheel as SlotWheel);
    return false;
  }

  private threeSymbols(wheel: number, offset: number): [number, number, number] {
    const bytes = this.data.wheels[wheel]!;
    return [bytes[offset]!, bytes[offset + 2]!, bytes[offset + 4]!];
  }

  /** Wheel 1's bit-7 comparison deliberately cannot take its `jr c`. */
  private stopWheel1Early(offset: number): boolean {
    const symbols = this.wheelSymbols[0];
    symbols.splice(0, 3, ...this.threeSymbols(0, offset));
    if (this.flags & 0x80) return symbols.some(tile => tile < SYMBOL_7);
    return symbols[1] !== SYMBOL_CHERRY;
  }

  /** Five comparisons and the returned DE slot match SlotMachine_FindWheel1Wheel2Matches. */
  private stopWheel2Early(offset: number): boolean {
    const [bottom1, middle1, top1] = this.wheelSymbols[0];
    const symbols2 = this.wheelSymbols[1];
    symbols2.splice(0, 3, ...this.threeSymbols(1, offset));
    const [bottom2, middle2, top2] = symbols2;
    const pairs: readonly (readonly [number, number])[] = [
      [bottom1, bottom2], [bottom1, middle2], [middle1, middle2], [top1, middle2], [top1, top2],
    ];
    const wheel2Compared: readonly number[] = [bottom2, middle2, middle2, middle2, top2];
    const matchedIndex = pairs.findIndex(([left, right]) => left === right);
    if (this.flags & 0x80) {
      const compareValue = matchedIndex >= 0 ? wheel2Compared[matchedIndex]! : bottom2;
      return compareValue < SYMBOL_BAR + 1;
    }
    // Z from FindWheel1Wheel2Matches (a line found) falls into .stopWheel; NZ animates.
    return matchedIndex >= 0;
  }

  private writeBallRows(tile: number, rows: readonly number[]): void {
    for (const y of rows) {
      for (const x of [3, 16]) {
        this.tilemap[y * TILE_COLUMNS + x] = tile;
        this.tilemap[(y + 1) * TILE_COLUMNS + x] = tile + 1;
      }
    }
  }

  /** Render the cartridge's 20×12 BG tilemap and reels; text and menus are layered by the host. */
  renderPixels(): Uint8ClampedArray {
    const rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
    const bgIndexes = new Uint8Array(WIDTH * HEIGHT);
    const bgColors = this.data.palettes.map(gbcPaletteFromBytes);
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const tileX = x >> 3, tileY = y >> 3;
        const tile = this.tileAt(tileX, tileY);
        const tileOffset = tile * TILE_BYTES + (y & 7) * 2;
        const low = tileY < 12 ? this.data.bgTiles[tileOffset] ?? 0 : 0;
        const high = tileY < 12 ? this.data.bgTiles[tileOffset + 1] ?? 0 : 0;
        const bit = 7 - (x & 7);
        const color = ((low >>> bit) & 1) | (((high >>> bit) & 1) << 1);
        bgIndexes[y * WIDTH + x] = color;
        const palette = this.backgroundPalette(tileX, tileY);
        const mappedColor = (this.bgpRegister >>> (color * 2)) & 3;
        const rgb = bgColors[palette]![mappedColor]!;
        const at = (y * WIDTH + x) * 4;
        rgba[at] = rgb[0]; rgba[at + 1] = rgb[1]; rgba[at + 2] = rgb[2]; rgba[at + 3] = 255;
      }
    }

    const objColors = bgColors[0]!;
    for (const sprite of this.oam) {
      const left = sprite.x - 8, top = sprite.y - 16;
      const tileOffset = sprite.tile * TILE_BYTES;
      for (let py = 0; py < 8; py++) {
        const y = top + py;
        if (y < 0 || y >= HEIGHT) continue;
        const low = this.data.objTiles[tileOffset + py * 2] ?? 0;
        const high = this.data.objTiles[tileOffset + py * 2 + 1] ?? 0;
        for (let px = 0; px < 8; px++) {
          const x = left + px;
          if (x < 0 || x >= WIDTH) continue;
          const bit = 7 - px;
          const color = ((low >>> bit) & 1) | (((high >>> bit) & 1) << 1);
          if (color === 0) continue;
          const pixel = y * WIDTH + x;
          // OAM attribute $80: a nonzero BG colour hides the reel pixel.
          if ((sprite.attributes & 0x80) && bgIndexes[pixel] !== 0) continue;
          const mappedColor = (this.obp0Register >>> (color * 2)) & 3;
          const rgb = objColors[mappedColor]!;
          const at = pixel * 4;
          rgba[at] = rgb[0]; rgba[at + 1] = rgb[1]; rgba[at + 2] = rgb[2]; rgba[at + 3] = 255;
        }
      }
    }
    return rgba;
  }

  private backgroundPalette(x: number, y: number): number {
    if (y >= 12) return 0;
    let palette = 1;
    if (y >= 4 && y <= 9) palette = 2;
    if (y >= 6 && y <= 7) palette = 3;
    if (x >= 4 && x <= 15 && y >= 4 && y <= 9) palette = 0;
    return palette;
  }
}

/** MainSlotMachineLoop's map and labels, drawn after the message-box text. */
export function drawSlotMachineUi(screen: SlotMachineScreen, betCursor: number | null): void {
  const palette = screen.textPalette() ?? undefined;
  drawText(String(screen.coins).padStart(4, '0'), 5 * 8, 8, palette);
  drawText(String(screen.payout).padStart(4, '0'), 11 * 8, 8, palette);
  if (betCursor === null) return;
  drawBox(14 * 8, 11 * 8, 6 * 8, 7 * 8);
  drawText('×3', 16 * 8, 12 * 8, palette);
  drawText('×2', 16 * 8, 14 * 8, palette);
  drawText('×1', 16 * 8, 16 * 8, palette);
  drawText('▶', 15 * 8, (12 + betCursor * 2) * 8, palette);
}
