// A4 checkpoint-05c3: InternalClockTradeFuncSequence from pret engine/movie/trade.asm.
// This unused, frame-driven presentation returns control to 05d without owning a trade.
import { ID_GLYPH, NUMBER_GLYPH, DOT_GLYPH } from '../menus/menu_glyph_ids';
import { tokenizeGlyphs } from '../text/charmap';
import { setNoTextDelay } from '../text/text_flags';
import { TextScreen, type PrinterPorts } from '../text/text_printer';
import { TextProgramRunner } from '../text/text_runner';
import type { TextPrograms } from '../rom/extractors/text_programs';
import { POKEDEX_ORDER, type BattleState } from './battle_state';
import { battleGlyphTile } from './battle_screen';
import { playAnimation, type SubanimationHost } from './battle_subanimation';
import type { Program } from './battle_menu_context';
import { TradeMovieSurface } from './trade_movie_surface';

const FRAME = Symbol('trade movie serviced frame');
const SOUND_OPTIONS_MASK = 0x30; // constants/ram_constants.asm: SOUND_MASK
const TRADE_ANIMATION = { DROP: 0xaa, SHAKE: 0xab, TILT: 0xac, POOF: 0xad } as const;
// data/icon_pointers.asm: 30 headers. BALL headers 1 and 16 copy exactly eight
// tiles, so CopyVideoData takes one write VBlank plus its terminal zero-size VBlank.
const PARTY_ICON_GFX_HEADERS = 30;

export const TRADE_MOVIE_FUNCTIONS = [
  'LoadTradingGFXAndMonNames',
  'Trade_ShowPlayerMon',
  'Trade_DrawOpenEndOfLinkCable',
  'Trade_AnimateBallEnteringLinkCable',
  'Trade_AnimLeftToRight',
  'Trade_Delay100',
  'Trade_ShowClearedWindow',
  'PrintTradeWentToText',
  'PrintTradeForSendsText',
  'PrintTradeFarewellText',
  'Trade_AnimRightToLeft',
  'Trade_ShowClearedWindow',
  'Trade_DrawOpenEndOfLinkCable',
  'Trade_ShowEnemyMon',
  'Trade_Delay100',
  'Trade_Cleanup',
] as const;

export type TradeMovieFunction = typeof TRADE_MOVIE_FUNCTIONS[number];
export type TradeMovieAnimationId = typeof TRADE_ANIMATION[keyof typeof TRADE_ANIMATION];
export type TradeMovieSound = 'SFX_HEAL_HP' | 'SFX_TINK';
export type TradeMovieTextProgram = 'TradeWentToText' | 'TradeForText' | 'TradeSendsText'
  | 'TradeWavesFarewellText' | 'TradeTransferredText' | 'TradeTakeCareText';

export interface TradeMovieMon {
  /** Internal Yellow species id, as wTradedPlayerMonSpecies / wTradedEnemyMonSpecies. */
  species: number;
  /** GetMonName result, not the party nickname. */
  name: string;
  /** Raw OT name from the traded mon. */
  otName: string;
  /** Raw 16-bit OT id. */
  otId: number;
}

export interface TradeMovieInput {
  playerMon: TradeMovieMon;
  enemyMon: TradeMovieMon;
  playerTrainerName: string;
  enemyTrainerName: string;
  /** Original wOptions byte; only SOUND_MASK is kept until common cleanup. */
  options: number;
}

export interface TradeMovieTextRequest {
  program: TradeMovieTextProgram;
  /** TextCommandProcessor RAM inputs set by LoadTradingGFXAndMonNames. */
  bindings: Readonly<{
    stringBuffer: string;
    nameBuffer: string;
    linkEnemyTrainerName: string;
  }>;
  playerName: string;
  noDelay: true;
}

export interface TradeMoviePorts {
  /** Service one Game Boy VBlank/clock frame. The normal surface port is surface.vblank(). */
  frame(): void;
  /** TradeAnimCommon's writes to the original wOptions byte. */
  setOptions(value: number): void;
  /** Run the table-backed MoveAnimation program for a trade animation id. */
  animation(id: TradeMovieAnimationId, options: number): Iterable<unknown>;
  /** PlayCry with an internal species id; each yielded item is one serviced frame. */
  cry(species: number, options: number): Iterable<unknown>;
  /** PlaySound is immediate and adds no wait. */
  sound(id: TradeMovieSound, options: number): void;
  /** Run the extracted TextProgram through the existing text printer. */
  text(request: TradeMovieTextRequest, options: number): Iterable<unknown>;
  /** The extracted command streams used by the text port, including FAR children. */
  textPrograms: TextPrograms;
}

export interface TradeMovieDone {
  completed: true;
  /** 05d resumes the pending trade transaction exactly once after this result. */
  action: 'resumePendingTrade';
}

export type TradeMovieProgress =
  | { kind: 'frame'; frame: number; functionIndex: number; functionName: TradeMovieFunction;
      enteredFunctions: readonly TradeMovieFunction[] }
  | { kind: 'done'; result: TradeMovieDone }
  | { kind: 'idle' };

function checkByte(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0 || value > 0xff) throw new RangeError('trade movie ' + name);
}

function checkName(value: string, name: string, maxGlyphs: number): void {
  if (typeof value !== 'string') throw new TypeError('trade movie ' + name);
  const body = value.split('@', 1)[0] ?? '';
  const glyphs = tokenizeGlyphs(body);
  if (glyphs.length > maxGlyphs) throw new RangeError('trade movie ' + name + ': ' + glyphs.length + ' glyphs');
  for (const glyph of glyphs) {
    if (glyph === ID_GLYPH || glyph === NUMBER_GLYPH) continue;
    try { battleGlyphTile(glyph); }
    catch { throw new Error('trade movie ' + name + ': unsupported glyph ' + JSON.stringify(glyph)); }
  }
}

function validateInput(surface: TradeMovieSurface, input: TradeMovieInput): void {
  if (!input || !input.playerMon || !input.enemyMon) throw new Error('trade movie missing mon input');
  checkByte(input.options, 'options');
  surface.validateSpecies(input.playerMon.species);
  surface.validateSpecies(input.enemyMon.species);
  for (const [mon, side] of [[input.playerMon, 'player'], [input.enemyMon, 'enemy']] as const) {
    checkName(mon.name, side + ' species name', 10);
    checkName(mon.otName, side + ' OT name', 7);
    if (!Number.isInteger(mon.otId) || mon.otId < 0 || mon.otId > 0xffff)
      throw new RangeError('trade movie ' + side + ' OT id');
  }
  checkName(input.playerTrainerName, 'player trainer name', 7);
  checkName(input.enemyTrainerName, 'enemy trainer name', 7);
}

function requirePorts(ports: TradeMoviePorts): void {
  for (const key of ['frame', 'setOptions', 'animation', 'cry', 'sound', 'text'] as const)
    if (typeof ports?.[key] !== 'function') throw new Error('trade movie missing ' + key + ' port');
  if (!ports.textPrograms || typeof ports.textPrograms !== 'object')
    throw new Error('trade movie missing committed text programs');
  const check = (label: string, visiting = new Set<string>()): void => {
    const ops = ports.textPrograms[label];
    if (!Array.isArray(ops) || ops.length === 0) throw new Error('trade movie missing text program ' + label);
    if (visiting.has(label)) return;
    visiting.add(label);
    for (const op of ops) {
      if (op.op === 'far') check(op.program, visiting);
      else if (!['text', 'ram', 'low', 'scroll', 'waitButton', 'promptButton', 'pause'].includes(op.op))
        throw new Error('trade movie unsupported text op in ' + label + ': ' + op.op);
    }
  };
  for (const label of ['TradeWentToText', 'TradeForText', 'TradeSendsText',
    'TradeWavesFarewellText', 'TradeTransferredText', 'TradeTakeCareText']) check(label);
}

function* frames(count: number): Generator<typeof FRAME> {
  for (let i = 0; i < count; i++) yield FRAME;
}

function* service(program: Iterable<unknown>): Generator<typeof FRAME> {
  if (program === null || program === undefined || typeof program[Symbol.iterator] !== 'function')
    throw new Error('trade movie port did not return a frame program');
  for (const _ of program) { void _; yield FRAME; }
}

/** Bind 05c1 PlayAnimation to this movie's actual screen and OBJ atlas. */
export function tradeMovieAnimationPort(
  surface: TradeMovieSurface,
  state: BattleState,
  host: SubanimationHost,
): TradeMoviePorts['animation'] {
  if (host.screen !== surface.screen || host.renderTiles !== surface.renderTiles)
    throw new Error('trade movie animation port must use the surface screen and sprite atlas');
  for (const id of Object.values(TRADE_ANIMATION))
    if (!host.animations.animations.some(row => row.id === id))
      throw new Error('trade movie missing animation $' + id.toString(16));
  return function animation(id, options): Program {
    state.wAnimationID = id;
    state.wAnimationType = 0; // Trade_ShowAnimation: animation type zero.
    state.wOptions = options;
    return playAnimation(state, host);
  };
}

/** PrintText's retained box, Delay3 and committed TextCommandProcessor on the movie CPU map. */
export function tradeMovieTextPort(surface: TradeMovieSurface, programs: TextPrograms,
  printer: PrinterPorts & { playSound(name: string): void }): TradeMoviePorts['text'] {
  return function* text(request): Generator<'serviced'> {
    // Bind wPlayerName without changing process-global field state. All text remains
    // the extracted command stream; only the source's name token is supplied here.
    const boundPrograms: TextPrograms = {};
    for (const [label, ops] of Object.entries(programs)) boundPrograms[label] = ops.map(op =>
      op.op === 'text' ? { ...op, text: op.text.replace(/<PLAYER>/g, request.playerName) } : op);
    const screen = new TextScreen(printer, printer.buttons());
    for (let row = 12; row < 18; row++) for (let col = 0; col < 20; col++)
      surface.putCpu(col, row, row === 12
        ? col === 0 ? '┌' : col === 19 ? '┐' : '─'
        : row === 17 ? col === 0 ? '└' : col === 19 ? '┘' : '─'
          : col === 0 || col === 19 ? '│' : ' ');
    for (let i = 0; i < 3; i++) yield 'serviced';
    const runner = new TextProgramRunner(screen, boundPrograms, printer);
    const sync = () => {
      for (let row = 1; row <= 4; row++) for (let col = 1; col <= 18; col++)
        surface.putCpu(col, row + 12, screen.buffer[row * 20 + col]);
    };
    const run = runner.run(request.program, request.bindings, request.noDelay);
    while (true) {
      const next = run.next();
      sync();
      if (next.done) {
        if (next.value !== 'returned') throw new Error('trade movie text did not return');
        return;
      }
      yield 'serviced';
    }
  };
}

/** Source-ordered frame program for pret's 16 InternalClockTradeFuncSequence entries. */
export class TradeMovieProgram {
  private readonly saved: { scx: number; scy: number; options: number };
  private readonly entered: TradeMovieFunction[] = [];
  private readonly enteredSinceAdvance: TradeMovieFunction[] = [];
  private readonly frameCounts = Array<number>(TRADE_MOVIE_FUNCTIONS.length).fill(0);
  private readonly program: Generator<typeof FRAME, TradeMovieDone>;
  private currentIndex = -1;
  private sourceFrames = 0;
  private currentOptions: number;
  private doneResult: TradeMovieDone | null = null;

  constructor(
    readonly surface: TradeMovieSurface,
    readonly input: TradeMovieInput,
    private readonly ports: TradeMoviePorts,
  ) {
    requirePorts(ports);
    validateInput(surface, input);
    this.saved = { scx: surface.hSCX, scy: surface.hSCY, options: input.options };
    this.currentOptions = input.options & SOUND_OPTIONS_MASK;
    // TradeAnimCommon runs before the first table entry.
    ports.setOptions(this.currentOptions);
    surface.hSCY = 0;
    surface.hSCX = 0;
    this.program = this.run();
  }

  get functionIndex(): number { return this.currentIndex; }
  get functionName(): TradeMovieFunction | null { return TRADE_MOVIE_FUNCTIONS[this.currentIndex] ?? null; }
  get frameCount(): number { return this.sourceFrames; }
  get framesByFunction(): readonly number[] { return this.frameCounts; }
  get functionEntries(): readonly TradeMovieFunction[] { return this.entered; }
  get options(): number { return this.currentOptions; }
  get result(): TradeMovieDone | null { return this.doneResult; }

  /** Pump zero-time source instructions until one frame is due, then service exactly one. */
  advance(): TradeMovieProgress {
    if (this.doneResult) return { kind: 'idle' };
    const next = this.program.next();
    if (next.done) {
      this.doneResult = next.value;
      return { kind: 'done', result: next.value };
    }
    if (next.value !== FRAME) throw new Error('trade movie emitted a non-frame operation');
    this.ports.frame();
    this.sourceFrames++;
    this.frameCounts[this.currentIndex] = (this.frameCounts[this.currentIndex] ?? 0) + 1;
    const enteredFunctions = this.enteredSinceAdvance.splice(0);
    return { kind: 'frame', frame: this.sourceFrames, functionIndex: this.currentIndex,
      functionName: TRADE_MOVIE_FUNCTIONS[this.currentIndex]!, enteredFunctions };
  }

  private enter(index: number): void {
    this.currentIndex = index;
    const name = TRADE_MOVIE_FUNCTIONS[index];
    if (!name) throw new RangeError('trade movie function ' + index);
    this.entered.push(name);
    this.enteredSinceAdvance.push(name);
  }

  private *wait(count: number): Generator<typeof FRAME> { yield* frames(count); }
  private *copyScreenToBg0(): Generator<typeof FRAME> {
    // CopyScreenTileBufferToVRAM: six rows copied in VBlank, then DelayFrame.
    for (const third of [0, 1, 2] as const) {
      this.surface.queueCpuThirdToBg(0, third);
      yield FRAME;
    }
  }
  private *loadFront(species: number): Generator<typeof FRAME> {
    // LoadFlippedFrontSpriteByMonIndex -> LoadMonFrontSprite copies 49 vFrontPic
    // tiles in 8-tile VBlank batches. CopyVideoData pauses automatic BG transfer.
    const auto = this.surface.autoBgTransfer;
    this.surface.autoBgTransfer = false;
    for (let start = 0; start < 49; start += 8) {
      this.surface.queueFrontTiles(species, start, Math.min(8, 49 - start));
      yield FRAME;
    }
    this.surface.autoBgTransfer = auto;
    this.surface.placeMonFrontTiles(); // CopyUncompressedPicToHL follows the VRAM copy.
  }
  private *playAnimation(id: TradeMovieAnimationId): Generator<typeof FRAME> {
    yield* service(this.ports.animation(id, this.currentOptions));
  }
  private *playCry(species: number): Generator<typeof FRAME> {
    yield* service(this.ports.cry(species, this.currentOptions));
  }
  private *print(program: TradeMovieTextProgram): Generator<typeof FRAME> {
    const request: TradeMovieTextRequest = {
      program,
      bindings: {
        stringBuffer: this.input.playerMon.name,
        nameBuffer: this.input.enemyMon.name,
        linkEnemyTrainerName: this.input.enemyTrainerName,
      },
      playerName: this.input.playerTrainerName,
      noDelay: true,
    };
    yield* service(this.ports.text(request, this.currentOptions));
  }

  private monPanel(mon: TradeMovieMon, y: 0 | 10): void {
    const x = 4, width = 10, height = 6;
    for (let col = 0; col < width + 2; col++) {
      this.surface.putCpu(x + col, y, col === 0 ? '┌' : col === width + 1 ? '┐' : '─');
      this.surface.putCpu(x + col, y + height + 1, col === 0 ? '└' : col === width + 1 ? '┘' : '─');
    }
    for (let row = 1; row <= height; row++) {
      this.surface.putCpu(x, y + row, '│');
      for (let col = 1; col <= width; col++) this.surface.putCpu(x + col, y + row, ' ');
      this.surface.putCpu(x + width + 1, y + row, '│');
    }

    // trade2.asm: each <NEXT> advances two rows, so OT/ and <ID>№<DOT> are separate.
    this.place(5, y, '──' + NUMBER_GLYPH + DOT_GLYPH);
    this.place(5, y + 4, 'OT/');
    this.place(5, y + 6, ID_GLYPH + NUMBER_GLYPH + DOT_GLYPH);
    const dex = POKEDEX_ORDER[mon.species - 1];
    if (!dex) throw new Error('trade movie dex for species ' + mon.species);
    this.place(9, y, String(dex).padStart(3, '0'));
    this.place(5, y + 2, mon.name);
    this.place(8, y + 4, mon.otName);
    this.place(8, y + 6, String(mon.otId).padStart(5, '0'));
  }

  private place(x: number, y: number, text: string): void {
    const body = text.split('@', 1)[0] ?? '';
    for (const glyph of tokenizeGlyphs(body)) this.surface.putCpu(x++, y, glyph);
  }

  private setupPlayerMonWindow(): void {
    this.surface.windowMap = 0;
    this.surface.bgMap = 1;
    this.surface.windowEnabled = true;
    this.surface.bgEnabled = true;
    this.surface.objEnabled = true;
    this.surface.screen.lcdOn = true;
    this.surface.screen.wy = 0x50;
    this.surface.screen.wx = 0x86;
    this.surface.hSCX = 0x86;
    this.surface.autoBgTransfer = false;
    this.monPanel(this.input.playerMon, 0);
  }

  private setDefaultLcdc(): void {
    // LCDC_DEFAULT selects Window=map1 and BG=map0, with both enabled.
    this.surface.windowMap = 1;
    this.surface.bgMap = 0;
    this.surface.windowEnabled = true;
    this.surface.bgEnabled = true;
    this.surface.objEnabled = true;
    this.surface.screen.lcdOn = true;
  }

  private setTradeBgLcdc(window: boolean): void {
    // Trade's explicit LCDC writes select Window=map0, BG=map1; window may be hidden.
    this.surface.windowMap = 0;
    this.surface.bgMap = 1;
    this.surface.windowEnabled = window;
    this.surface.bgEnabled = true;
    this.surface.objEnabled = true;
    this.surface.screen.lcdOn = true;
  }

  private *clearWindow(): Generator<typeof FRAME> {
    this.surface.autoBgTransfer = true;
    this.surface.clearCpu();
    yield* this.wait(3); // ClearScreen calls Delay3.
    this.setDefaultLcdc();
    this.surface.screen.wx = 7;
    this.surface.screen.wy = 0;
    this.surface.hSCX = 0x90;
  }

  private *copyOpenCable(): Generator<typeof FRAME> {
    this.surface.clearCpu();
    yield* this.copyScreenToBg0();
    this.surface.setGenericPalette();
    this.surface.queueCableOffscreen(0x8c);
    yield* this.wait(10);
    this.surface.hSCX = 0xa0;
    yield FRAME;
    this.setTradeBgLcdc(false);
    this.surface.placeLinkCable();
    this.surface.autoBgTransfer = true;
    yield* this.wait(3); // Trade_CopyTileMapToVRAM's Delay3.
    this.surface.autoBgTransfer = false;
    this.ports.sound('SFX_HEAL_HP', this.currentOptions);
    for (let i = 0; i < 20; i++) this.surface.hSCX = (this.surface.hSCX + 4) & 0xff;
  }

  private *drawCircledTransfer(mon: number, movingRight: boolean): Generator<typeof FRAME> {
    // Trade_InitGameboyTransferGfx.
    this.surface.autoBgTransfer = true;
    this.surface.clearCpu();
    yield* this.wait(3);
    this.surface.setGenericPalette();
    this.surface.autoBgTransfer = false;
    this.surface.setPartyIconPalette();
    for (let header = 0; header < PARTY_ICON_GFX_HEADERS; header++) {
      this.surface.copyPartySpriteHeader(mon, header);
      yield FRAME;
      if (header === 1 || header === 16) yield FRAME; // CopyVideoData's terminal c=0 DelayFrame.
    }
    yield FRAME; // Trade_InitGameboyTransferGfx's DelayFrame.
    this.setTradeBgLcdc(true);
    this.surface.hSCX = 0;
    this.surface.screen.wy = 0x90;

    this.surface.screen.obp0 = 0xe4;
    this.surface.writeCircledMon(mon);
    // Trade_WriteCircledMonOAM falls through into Trade_AddOffsetsToOAMCoords.
    this.surface.offsetCircledMon(movingRight ? 0x54 : 0x64, movingRight ? 0x1c : 0x44);
    if (movingRight) this.surface.drawLeftGameboy(this.input.playerTrainerName);
    else this.surface.drawRightGameboy(this.input.enemyTrainerName);
    yield FRAME; // Each DrawGameboy routine ends in DelayFrame.
    this.surface.autoBgTransfer = true;
    yield* this.wait(3); // Trade_CopyTileMapToVRAM.
    this.surface.autoBgTransfer = false;

    this.surface.drawCableAcross();
    this.surface.queueCableOffscreen(movingRight ? 0x8c : 0x94);
    yield* this.wait(10);

    const horizontal = function* (self: TradeMovieProgram, units: number): Generator<typeof FRAME> {
      for (let unit = 0; unit < units; unit++) {
        for (let frame = 0; frame < 8; frame++) {
          self.surface.hSCX = (self.surface.hSCX + (movingRight ? 2 : -2)) & 0xff;
          yield FRAME;
        }
        self.surface.cycleCircledMon();
      }
    };
    const vertical = function* (self: TradeMovieProgram, dx: number, dy: number): Generator<typeof FRAME> {
      for (let step = 0; step < 4; step++) {
        self.surface.offsetCircledMon(dx, dy);
        self.surface.cycleCircledMon();
        yield* self.wait(8);
      }
    };
    if (movingRight) {
      yield* horizontal(this, 6);
      this.surface.autoBgTransfer = true;
      this.surface.drawCableAcross();
      yield* horizontal(this, 4);
      this.surface.drawRightGameboy(this.input.enemyTrainerName);
      yield FRAME;
      yield* horizontal(this, 6);
      this.surface.autoBgTransfer = false;
      yield* vertical(this, 4, 0);
      yield* vertical(this, 0, 10);
    } else {
      yield* vertical(this, 0, -10);
      yield* vertical(this, -4, 0);
      yield* horizontal(this, 6);
      this.surface.autoBgTransfer = true;
      this.surface.drawCableAcross();
      yield* horizontal(this, 4);
      this.surface.drawLeftGameboy(this.input.playerTrainerName);
      yield FRAME;
      yield* horizontal(this, 6);
      this.surface.autoBgTransfer = false;
    }
    this.surface.clearSprites();
  }

  private *slideWindowAway(): Generator<typeof FRAME> {
    yield* this.wait(50);
    let wx = this.surface.screen.wx;
    while (wx !== 0xa1) {
      yield FRAME;
      wx = (wx + 2) & 0xff;
      this.surface.screen.wx = wx;
    }
    this.surface.clearCpu();
    yield* this.wait(10);
    this.surface.screen.wx = 7;
  }

  private *showPlayerMon(): Generator<typeof FRAME> {
    this.setupPlayerMonWindow();
    yield* this.copyScreenToBg0();
    this.surface.clearCpu();
    yield* this.wait(3); // ClearScreen, with the prior BG0 copy retained.
    this.surface.setWholeScreenSpecies(this.input.playerMon.species);
    this.surface.autoBgTransfer = !this.surface.autoBgTransfer; // Trade_LoadMonSprite toggles it.
    yield* this.loadFront(this.input.playerMon.species);
    yield* this.wait(10); // Trade_LoadMonSprite.

    let wx = 0x7e;
    do {
      yield FRAME;
      this.surface.screen.wx = wx;
      this.surface.hSCX = wx;
      wx = (wx - 2) & 0xff;
    } while (wx !== 0);
    yield* this.wait(80);
    yield* this.playAnimation(TRADE_ANIMATION.POOF);
    yield* this.playAnimation(TRADE_ANIMATION.DROP);
    yield* this.playCry(this.input.playerMon.species);
    this.surface.autoBgTransfer = false;
  }

  private *animateBallEnteringCable(): Generator<typeof FRAME> {
    yield* this.playAnimation(TRADE_ANIMATION.SHAKE);
    yield* this.wait(10);
    this.surface.screen.obp0 = 0xe4;
    let alternate = true; // source toggles zero before writing the first $7f tile.
    for (let x = 0x60; x <= 0x9c; x += 4) {
      this.surface.writeBulge(x, 0x20, alternate);
      yield* this.wait(3);
      alternate = !alternate;
      if (x !== 0x9c) this.ports.sound('SFX_TINK', this.currentOptions);
    }
    this.surface.clearSprites();
    this.surface.autoBgTransfer = true;
    this.surface.clearCpu();
    yield* this.wait(3); // ClearScreen's own Delay3 precedes the explicit BG0 copy.
    yield* this.copyScreenToBg0();
    yield* this.wait(3);
    this.surface.autoBgTransfer = false;
  }

  private *wentToText(): Generator<typeof FRAME> {
    yield* this.print('TradeWentToText');
    yield* this.wait(200);
    yield* this.slideWindowAway();
  }

  private *forSendsText(): Generator<typeof FRAME> {
    yield* this.print('TradeForText');
    yield* this.wait(80);
    yield* this.print('TradeSendsText');
    yield* this.wait(80);
  }

  private *farewellText(): Generator<typeof FRAME> {
    yield* this.print('TradeWavesFarewellText');
    yield* this.wait(80);
    yield* this.print('TradeTransferredText');
    yield* this.wait(80);
    yield* this.slideWindowAway();
  }

  private *showEnemyMon(): Generator<typeof FRAME> {
    yield* this.playAnimation(TRADE_ANIMATION.TILT);
    yield* this.clearWindow();
    this.monPanel(this.input.enemyMon, 10);
    this.surface.autoBgTransfer = true;
    yield* this.wait(3); // Trade_CopyTileMapToVRAM.
    this.surface.autoBgTransfer = true;
    this.surface.setWholeScreenSpecies(this.input.enemyMon.species);
    this.surface.autoBgTransfer = !this.surface.autoBgTransfer; // Trade_LoadMonSprite toggles it off.
    yield* this.loadFront(this.input.enemyMon.species);
    yield* this.wait(10);
    yield* this.playAnimation(TRADE_ANIMATION.POOF);
    this.surface.autoBgTransfer = true;
    yield* this.playCry(this.input.enemyMon.species);
    yield* this.wait(100);
    for (let row = 0; row < 8; row++) for (let col = 0; col < 12; col++)
      this.surface.putCpu(4 + col, 10 + row, ' '); // ClearScreenArea, no wait.
    yield* this.print('TradeTakeCareText');
    yield* this.wait(80);
  }

  private *run(): Generator<typeof FRAME, TradeMovieDone> {
    for (let index = 0; index < TRADE_MOVIE_FUNCTIONS.length; index++) {
      this.enter(index);
      switch (index) {
        case 0: {
          this.surface.clearCpu();
          this.surface.screen.lcdOn = false; // DisableLCD; no DelayFrame in this routine.
          this.surface.clearBg();
          this.surface.clearSprites();
          this.surface.screen.obp0 = this.surface.sgb ? 0xf0 : 0xe4;
          this.surface.screen.lcdOn = true; // EnableLCD.
          setNoTextDelay(true);
          this.surface.autoBgTransfer = false;
          break;
        }
        case 1: yield* this.showPlayerMon(); break;
        case 2: yield* this.copyOpenCable(); break;
        case 3: yield* this.animateBallEnteringCable(); break;
        case 4: yield* this.drawCircledTransfer(this.input.playerMon.species, true); break;
        case 5: yield* this.wait(100); break;
        case 6: yield* this.clearWindow(); break;
        case 7: yield* this.wentToText(); break;
        case 8: yield* this.forSendsText(); break;
        case 9: yield* this.farewellText(); break;
        case 10: yield* this.drawCircledTransfer(this.input.enemyMon.species, false); break;
        case 11: yield* this.clearWindow(); break;
        case 12: yield* this.copyOpenCable(); break;
        case 13: yield* this.showEnemyMon(); break;
        case 14: yield* this.wait(100); break;
        case 15:
          this.surface.setGenericPalette();
          setNoTextDelay(false); // Trade_Cleanup precedes TradeAnimCommon register restoration.
          this.surface.hSCX = this.saved.scx;
          this.surface.hSCY = this.saved.scy;
          this.currentOptions = this.saved.options;
          this.ports.setOptions(this.currentOptions);
          break;
      }
    }
    return { completed: true, action: 'resumePendingTrade' };
  }
}
