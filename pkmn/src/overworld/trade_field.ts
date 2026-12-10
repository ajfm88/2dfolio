import type { BattleCell } from '../battle/battle_screen';
import { battleGlyphTile } from '../battle/battle_screen';
import { reloadCurrentWildData } from '../battle/encounter';
import type { TradeReturnScreenPort } from '../battle/trade_return';
import { drawTile, fillRect, getCtx, getMapPalette, getScale, setActivePalette } from '../renderer';
import { textBgTransfer } from '../text/bg_transfer';
import { getBorderCanvas, getFontCanvas, type TextBox, type TextBoxScreen } from '../text/textbox';
import { textBoxBorder } from '../menus/tile_surface';
import type { GameMap } from './map';
import type { Player } from './player';
import { suspendTileAnimations } from './tile_animation';

export interface TradeFieldSnapshot {
  readonly cells: readonly BattleCell[];
  readonly text: TextBoxScreen;
  readonly cameraRemainderY: number;
}

function mapView(map: GameMap, player: Player): BattleCell[] {
  const left = Math.floor(player.getCameraX() / 8), top = Math.floor(player.getCameraY() / 8);
  return Array.from({ length: 360 }, (_, i) => map.getTileAt(left + i % 20, top + Math.floor(i / 20)));
}

/** DoInGameTradeDialogue saves the CPU map after DisplayTextIDInit drew its empty border. */
export function captureTradeField(map: GameMap, player: Player, box: TextBox): TradeFieldSnapshot {
  const cells = mapView(map, player), text = box.saveScreen();
  if (text.border) {
    textBoxBorder({ at: (x, y) => cells[y * 20 + x], put: (x, y, value) => { cells[y * 20 + x] = value ?? ' '; } },
      0, 12, 4, 18);
    for (let y = 1; y <= 4; y++) for (let x = 1; x <= 18; x++) cells[(y + 12) * 20 + x] = text.buffer[y * 20 + x];
  }
  return { cells, text, cameraRemainderY: ((player.getCameraY() % 8) + 8) % 8 };
}

type Pattern = { sheet: HTMLCanvasElement; tile: number };

/** The retained window (automatic BG thirds), map view (two-row VRAM writes), and restored field OBJ. */
export class TradeFieldDisplay implements TradeReturnScreenPort {
  private cpu: BattleCell[] = Array(360).fill(' ');
  private shown: BattleCell[] = Array(360).fill(' ');
  private readonly patterns: Pattern[] = [];
  private sprites: HTMLCanvasElement | null = null;
  private spriteUpdates = false;
  private white = false;
  private movieVisible = false;
  private evolutionClear: HTMLCanvasElement | null = null;
  private clearedThirds = [false, false, false];
  private windowShown: BattleCell[] | null = null;

  constructor(private readonly map: GameMap, private readonly player: Player, private readonly box: TextBox,
    private readonly saved: TradeFieldSnapshot,
    private readonly reloadActors: (playerSheet: HTMLCanvasElement) => HTMLCanvasElement,
    private readonly movie?: { clearCpu(): void; clearSprites(): void; vblank(): void; render(): void }) {}

  frame(): void {
    if (this.movieVisible) { this.movie!.vblank(); return; }
    if (this.evolutionClear) {
      if (textBgTransfer.enabled) {
        this.clearedThirds[textBgTransfer.nextPortion] = true;
        textBgTransfer.tick();
      }
      return;
    }
    if (textBgTransfer.enabled) {
      const start = textBgTransfer.nextPortion * 120;
      this.shown.splice(start, 120, ...this.cpu.slice(start, start + 120));
    }
    const before = textBgTransfer.nextPortion;
    this.box.updateDisplay();
    if (textBgTransfer.enabled && textBgTransfer.nextPortion === before) textBgTransfer.tick();
  }

  setEvolutionClear(image: HTMLCanvasElement): void {
    this.evolutionClear = image;
    this.clearedThirds = [false, false, false];
  }
  clearScreen(): void { this.cpu.fill(' '); if (!this.evolutionClear) { this.movie?.clearCpu(); this.movieVisible = !!this.movie; } }
  setPalette(mode: 'white' | 'normal'): void { this.white = mode === 'white'; this.movieVisible = false; this.evolutionClear = null; }
  clearOam(): void { this.sprites = null; this.movie?.clearSprites(); }
  setSpriteUpdatesEnabled(enabled: boolean): void { this.spriteUpdates = enabled; }
  runDefaultPaletteCommand(): void { setActivePalette(getMapPalette(this.map.mapData!.name)); }

  private *copyVideoData(count: number, copy: (tile: number) => void): Generator<void> {
    const enabled = textBgTransfer.enabled;
    textBgTransfer.enabled = false;
    for (let first = 0; first <= count; first += 8) {
      for (let i = first; i < Math.min(first + 8, count); i++) copy(i);
      yield; // includes the terminal zero-sized copy for exact multiples of eight
    }
    textBgTransfer.enabled = enabled;
  }

  *reloadMapSpriteTilePatterns(): Generator<void> {
    const source = this.player.spriteSheet, font = getFontCanvas();
    if (!source || !font) throw new Error('trade field player/font graphics missing');
    const playerSheet = document.createElement('canvas');
    playerSheet.width = source.width; playerSheet.height = source.height;
    const ctx = playerSheet.getContext('2d')!;
    // InitMapSprites uses the resident map object sheets with LCD off. The player loads two 12-tile halves with LCD on.
    for (const base of [0, 12]) yield* this.copyVideoData(12, tile => {
      const x = ((base + tile) % 2) * 8, y = Math.floor((base + tile) / 2) * 8;
      ctx.drawImage(source, x, y, 8, 8, x, y, 8, 8);
    });
    yield* this.copyVideoData(font.width * font.height / 64, tile => { this.patterns[0x80 + tile] = { sheet: font, tile }; });
    if (this.spriteUpdates) this.sprites = this.reloadActors(playerSheet);
  }

  *loadTextBoxTilePatterns(): Generator<void> {
    const sheet = getBorderCanvas();
    if (!sheet) throw new Error('trade field textbox graphics missing');
    yield* this.copyVideoData(sheet.width * sheet.height / 64, tile => { this.patterns[0x60 + tile] = { sheet, tile }; });
  }

  *loadHpBarAndStatusTilePatterns(sheet: HTMLCanvasElement): Generator<void> {
    yield* this.copyVideoData(sheet.width * sheet.height / 64, tile => { this.patterns[0x62 + tile] = { sheet, tile }; });
  }

  reloadTilesetTilePatterns(): void {
    const sheet = this.map.tileset;
    if (!sheet) throw new Error('trade field map tileset missing');
    this.map.reloadTilePatterns(); // InGameTrade_RestoreScreen calls ReloadTilesetTilePatterns.
    // LoadTilesetTilePatternData copies 0x60 tiles; the font and border stay resident.
    for (let tile = 0; tile < 0x60; tile++) this.patterns[tile] = { sheet, tile };
  }

  loadScreenTilesFromBuffer2(snapshot: readonly BattleCell[]): void {
    this.cpu = Array.from(snapshot);
    this.box.restoreScreen(this.saved.text);
    textBgTransfer.enabled = true;
  }
  loadWildData(): void { reloadCurrentWildData(this.map.mapData!.name); }

  *redrawMapView(): Generator<void> {
    const restoreTileAnimations = suspendTileAnimations();
    const enabled = textBgTransfer.enabled;
    textBgTransfer.enabled = false;
    try {
      this.cpu = mapView(this.map, this.player);
      // RedrawMapView writes BG0 while the saved dialogue remains visible on BG1's window.
      this.windowShown = this.shown.slice(12 * 20);
      this.runDefaultPaletteCommand();
      for (let first = 0; first < 360; first += 40) {
        this.shown.splice(first, 40, ...this.cpu.slice(first, first + 40));
        yield;
      }
    } finally {
      textBgTransfer.enabled = enabled;
      restoreTileAnimations();
    }
  }

  render(): void {
    if (this.movieVisible) { this.movie!.render(); return; }
    if (this.evolutionClear) {
      getCtx().drawImage(this.evolutionClear, 0, 0, 160 * getScale(), 144 * getScale());
      for (let third = 0; third < 3; third++) if (this.clearedThirds[third]) fillRect(0, third * 48, 160, 48, 0);
      return;
    }
    fillRect(0, 0, 160, 144, 0);
    if (this.white) return;
    if (this.saved.text.border && this.saved.cameraRemainderY) {
      // The map's next tile row is visible for four pixels above WIN at y=96.
      const left = Math.floor(this.player.getCameraX() / 8), top = Math.floor(this.player.getCameraY() / 8);
      const sheet = this.map.tileset;
      if (sheet) for (let x = 0; x < 20; x++) drawTile(sheet, this.map.getTileAt(left + x, top + 12),
        x * 8, 96 - this.saved.cameraRemainderY);
    }
    for (let i = 0; i < this.shown.length; i++) {
      const cell = this.shown[i];
      if (cell === ' ') continue;
      const pattern = this.patterns[typeof cell === 'number' ? cell : battleGlyphTile(cell)];
      if (pattern) drawTile(pattern.sheet, pattern.tile, i % 20 * 8,
        Math.floor(i / 20) * 8 - (i >= 240 && this.saved.text.border ? 0 : this.saved.cameraRemainderY));
    }
    if (this.windowShown) {
      fillRect(0, 96, 160, 48, 0);
      for (let i = 0; i < this.windowShown.length; i++) {
      const cell = this.windowShown[i];
      if (cell === ' ') continue;
      const pattern = this.patterns[typeof cell === 'number' ? cell : battleGlyphTile(cell)];
      if (pattern) drawTile(pattern.sheet, pattern.tile, i % 20 * 8, 96 + Math.floor(i / 20) * 8);
      }
    }
    // The CPU buffer has 18 rows; the fractional map camera reveals four pixels of row 19.
    if (this.saved.cameraRemainderY && !this.saved.text.border) {
      const left = Math.floor(this.player.getCameraX() / 8), top = Math.floor(this.player.getCameraY() / 8);
      const sheet = this.map.tileset;
      if (sheet) for (let x = 0; x < 20; x++) drawTile(sheet, this.map.getTileAt(left + x, top + 18),
        x * 8, 144 - this.saved.cameraRemainderY);
    }
    if (this.sprites) getCtx().drawImage(this.sprites, 0, 0, 160 * getScale(), 144 * getScale());
  }
}
