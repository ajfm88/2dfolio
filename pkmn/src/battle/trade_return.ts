// A4 checkpoint-05c4: post-movie trade transaction, forced evolution and field return.
import type { BattlePokemon } from './types';
import type { EvolutionCandidate } from './evolution';
import type { PendingTradeAnimation } from '../script/types';
import type { TradeResult, TradeStep } from '../in_game_trades';
import { claimPendingInGameTrade, inspectPendingInGameTrade } from '../in_game_trades';
import type { TradeMovieDone } from './trade_movie';
import { POKEDEX_ORDER } from './battle_state';
import type { BattleCell } from './battle_screen';

const FRAME = Symbol('trade return serviced frame');
const LINK_STATE_NONE = 0x00;
const LINK_STATE_TRADING = 0x32; // constants/serial_constants.asm
const TRADE_EVOLUTION_INTERNAL_SPECIES = [0x26, 0x27, 0x29, 0x93] as const;

export type TradeReturnPhase =
  | 'trade-transaction' | 'forced-evolution' | 'clear-screen' | 'clear-screen-delay'
  | 'restore-whiteout' | 'restore-map-sprites-font' | 'restore-buffer2-before-textbox'
  | 'restore-textbox-patterns' | 'restore-default-palette' | 'restore-default-palette-delay'
  | 'restore-tileset-patterns' | 'restore-buffer2-after-tileset' | 'restore-tileset-delay'
  | 'restore-normal-palette' | 'restore-normal-palette-delay' | 'reload-wild-data' | 'redraw-map-view';

export interface TradeReturnEvent {
  readonly frame: number;
  readonly phase: TradeReturnPhase;
}

export type TradeReturnResult = { completed: true; action: 'tradeReturnComplete' };

export type TradeReturnProgress =
  | { kind: 'frame'; frame: number; phase: TradeReturnPhase }
  | { kind: 'done'; result: TradeReturnResult }
  | { kind: 'idle' };

export interface FieldReturnScreenPort {
  /** Service one VBlank; automatic BG thirds advance here when the host has enabled them. */
  frame(): void;
  /** GBPalWhiteOut or LoadGBPal. */
  setPalette(mode: 'white' | 'normal'): void;
  /** ClearScreen writes spaces to the current CPU map. Its Delay3 belongs to this program. */
  clearScreen(): void;
  clearOam(): void;
  setSpriteUpdatesEnabled(enabled: boolean): void;
  /** ReloadMapSpriteTilePatterns, including any CopyVideoData VBlanks. */
  reloadMapSpriteTilePatterns(): Iterable<unknown>;
  /** LoadScreenTilesFromBuffer2: copy the saved CPU map and enable automatic BG transfer. */
  loadScreenTilesFromBuffer2(snapshot: readonly BattleCell[]): void;
  /** LoadTextBoxTilePatterns, including any CopyVideoData VBlanks. */
  loadTextBoxTilePatterns(): Iterable<unknown>;
  /** RestoreScreenTilesAndReloadTilePatterns' RunDefaultPaletteCommand. */
  runDefaultPaletteCommand(): void;
  /** ReloadTilesetTilePatterns runs with the LCD disabled and has no serviced VBlank. */
  reloadTilesetTilePatterns(): void;
  loadWildData(): void;
  /** The caller's farcall RedrawMapView, after InGameTrade_RestoreScreen returns. */
  redrawMapView(): Iterable<unknown>;
}

export interface TradeForcedEvolutionContext {
  readonly forceEvolution: true;
  readonly linkState: typeof LINK_STATE_TRADING;
  /** Evolution_CheckForCancel sees B but does not cancel when wForceEvolution is set. */
  readonly ignoreB: true;
}

export interface TradeForcedEvolutionPort {
  /** Writes wForceEvolution. Yellow leaves this set after the in-game trade routine returns. */
  setForceEvolution(enabled: true): void;
  /** Writes wLinkState; the source clears it after TryEvolvingMon returns. */
  setLinkState(value: typeof LINK_STATE_NONE | typeof LINK_STATE_TRADING): void;
  /** Source EvolveMon presentation. Each yielded value denotes one serviced frame. */
  present(candidate: EvolutionCandidate, context: TradeForcedEvolutionContext): Iterable<unknown>;
  /** PlayDefaultMusic after wLinkState is cleared and the transaction applies evolution. */
  playDefaultMusic(): void;
}

function validSnapshot(snapshot: readonly BattleCell[] | null | undefined): snapshot is readonly BattleCell[] {
  return Array.isArray(snapshot) && snapshot.length === 20 * 18 && snapshot.every(cell =>
    typeof cell === 'string' || (typeof cell === 'number' && Number.isInteger(cell) && cell >= 0 && cell <= 0xff));
}

function requiredFunction(record: object, name: string): void {
  if (typeof (record as Record<string, unknown>)[name] !== 'function')
    throw new Error(`trade return missing ${name} port`);
}

function checkPorts(screen: FieldReturnScreenPort, evolution: TradeForcedEvolutionPort): void {
  for (const name of ['frame', 'setPalette', 'clearScreen', 'clearOam', 'setSpriteUpdatesEnabled',
    'reloadMapSpriteTilePatterns', 'loadScreenTilesFromBuffer2', 'loadTextBoxTilePatterns',
    'runDefaultPaletteCommand', 'reloadTilesetTilePatterns', 'loadWildData', 'redrawMapView'])
    requiredFunction(screen, name);
  for (const name of ['setForceEvolution', 'setLinkState', 'present', 'playDefaultMusic'])
    requiredFunction(evolution, name);
}

function pendingIterator(value: PendingTradeAnimation | Generator<TradeStep, TradeResult>): Generator<TradeStep, TradeResult> {
  if (value && typeof value === 'object' && typeof (value as Generator<TradeStep, TradeResult>).next === 'function')
    return value as Generator<TradeStep, TradeResult>;
  if (!value || typeof value !== 'object' || !('iterator' in value))
    throw new Error('trade return missing pending trade iterator');
  return value.iterator;
}

function validateWrapper(value: PendingTradeAnimation | Generator<TradeStep, TradeResult>, iterator: Generator<TradeStep, TradeResult>,
  pending: ReturnType<typeof inspectPendingInGameTrade>): void {
  if (value === iterator) return;
  const wrapper = value as PendingTradeAnimation;
  if (wrapper.iterator !== iterator || wrapper.animation !== pending.animation || wrapper.selectedSlot !== pending.selectedSlot)
    throw new Error('trade return pending animation does not match its transaction');
}

function validateMovieResult(result: TradeMovieDone | null | undefined): void {
  if (!result || result.completed !== true || result.action !== 'resumePendingTrade')
    throw new Error('trade return requires completed InternalClockTradeAnim');
}

function validateCandidate(candidate: EvolutionCandidate, party: readonly BattlePokemon[]): void {
  if (!candidate || !candidate.pokemon || !candidate.targetSpecies || !Number.isInteger(candidate.partyIndex) ||
      candidate.partyIndex !== party.length - 1 || party[candidate.partyIndex] !== candidate.pokemon)
    throw new Error('trade evolution candidate is not the received last party member');
  const internalSpecies = POKEDEX_ORDER.indexOf(candidate.pokemon.species.id) + 1;
  if (!TRADE_EVOLUTION_INTERNAL_SPECIES.includes(internalSpecies as typeof TRADE_EVOLUTION_INTERNAL_SPECIES[number]))
    throw new Error('unsupported trade evolution candidate species');
  const entry = candidate.pokemon.species.evolutions.find(e => e.method === 'trade' && candidate.pokemon.level >= e.param);
  if (!entry || entry.to !== candidate.targetSpecies.name)
    throw new Error('trade evolution candidate does not match the received species evolution data');
}

function* wait(count: number): Generator<typeof FRAME> {
  for (let frame = 0; frame < count; frame++) yield FRAME;
}

function* service(program: Iterable<unknown>, label: string, requireFrames = false): Generator<typeof FRAME> {
  if (!program || typeof program[Symbol.iterator] !== 'function')
    throw new Error(`trade return ${label} did not return a frame program`);
  let frames = 0;
  for (const _ of program) { void _; frames++; yield FRAME; }
  if (requireFrames && frames === 0) throw new Error(`trade return ${label} omitted source-serviced frames`);
}

/** GBPalWhiteOutWithDelay3 + RestoreScreenTilesAndReloadTilePatterns (home/palettes.asm:4-21) + LoadGBPal.
 *  `beforeNormalPalette` is what a caller runs between the last two. */
export function* restoreFieldScreen(screen: FieldReturnScreenPort, snapshot: readonly BattleCell[],
  enter: (phase: TradeReturnPhase) => void = () => {}, beforeNormalPalette?: () => Iterable<unknown>): Generator<typeof FRAME> {
  enter('restore-whiteout');
  screen.setPalette('white');
  yield* wait(3); // GBPalWhiteOutWithDelay3.

  enter('restore-map-sprites-font');
  screen.clearOam();
  screen.setSpriteUpdatesEnabled(true);
  yield* service(screen.reloadMapSpriteTilePatterns(), 'restore-map-sprites-font', true);

  enter('restore-buffer2-before-textbox');
  screen.loadScreenTilesFromBuffer2(snapshot);
  enter('restore-textbox-patterns');
  yield* service(screen.loadTextBoxTilePatterns(), 'restore-textbox-patterns', true);
  enter('restore-default-palette');
  screen.runDefaultPaletteCommand();
  enter('restore-default-palette-delay');
  yield* wait(3);
  if (beforeNormalPalette) yield* service(beforeNormalPalette(), 'restore-field-details');

  enter('restore-normal-palette');
  screen.setPalette('normal');
}

/** The in-game trade adds a tileset reload, a ten-frame hold and wild data to the shared return. */
export function* restoreTradeField(screen: FieldReturnScreenPort, snapshot: readonly BattleCell[],
  enter: (phase: TradeReturnPhase) => void = () => {}): Generator<typeof FRAME> {
  const tradeOnly = function* (): Generator<typeof FRAME> {
    enter('restore-tileset-patterns');
    screen.reloadTilesetTilePatterns();
    enter('restore-buffer2-after-tileset');
    screen.loadScreenTilesFromBuffer2(snapshot);
    enter('restore-tileset-delay');
    yield* wait(3);
  };
  yield* restoreFieldScreen(screen, snapshot, enter, tradeOnly);
  enter('restore-normal-palette-delay');
  yield* wait(10);

  enter('reload-wild-data');
  screen.loadWildData();
}

/**
 * Standalone post-movie continuation. It resumes the real transaction iterator once, lets that iterator own
 * party/Pokédex mutation, runs forced trade evolution, then restores the saved field CPU/BG screen in ASM order.
 */
export class TradeReturnProgram {
  private readonly snapshot: readonly BattleCell[];
  private readonly iterator: Generator<TradeStep, TradeResult>;
  private readonly party: BattlePokemon[];
  private readonly events_: TradeReturnEvent[] = [];
  private readonly program: Generator<typeof FRAME, TradeReturnResult>;
  private currentPhase: TradeReturnPhase = 'trade-transaction';
  private servicedFrames = 0;
  private doneResult: TradeReturnResult | null = null;
  private failed: unknown;

  constructor(
    movieResult: TradeMovieDone,
    pendingTrade: PendingTradeAnimation | Generator<TradeStep, TradeResult>,
    savedFieldScreen: readonly BattleCell[],
    private readonly screen: FieldReturnScreenPort,
    private readonly evolution: TradeForcedEvolutionPort,
  ) {
    validateMovieResult(movieResult);
    if (!validSnapshot(savedFieldScreen)) throw new Error('trade return missing or invalid saved Buffer2 screen');
    checkPorts(screen, evolution);
    this.iterator = pendingIterator(pendingTrade);
    const pending = inspectPendingInGameTrade(this.iterator);
    validateWrapper(pendingTrade, this.iterator, pending);
    this.party = pending.party;
    this.snapshot = Object.freeze(Array.from(savedFieldScreen));
    // Claim last: every invalid input above fails before changing either transaction or party state.
    claimPendingInGameTrade(this.iterator);
    this.program = this.run();
  }

  get frameCount(): number { return this.servicedFrames; }
  get phase(): TradeReturnPhase { return this.currentPhase; }
  get events(): readonly TradeReturnEvent[] { return this.events_; }
  get result(): TradeReturnResult | null { return this.doneResult; }

  /** Pump zero-time source operations until exactly one caller-serviced frame is due. */
  advance(): TradeReturnProgress {
    if (this.failed !== undefined) throw this.failed;
    if (this.doneResult) return { kind: 'idle' };
    try {
      const next = this.program.next();
      if (next.done) {
        this.doneResult = next.value;
        return { kind: 'done', result: next.value };
      }
      if (next.value !== FRAME) throw new Error('trade return emitted a non-frame operation');
      this.screen.frame();
      this.servicedFrames++;
      return { kind: 'frame', frame: this.servicedFrames, phase: this.currentPhase };
    } catch (error) {
      this.failed = error;
      throw error;
    }
  }

  private enter(phase: TradeReturnPhase): void {
    this.currentPhase = phase;
    this.events_.push({ frame: this.servicedFrames, phase });
  }

  private *waitIn(phase: TradeReturnPhase, count: number): Generator<typeof FRAME> {
    this.enter(phase);
    yield* wait(count);
  }

  private *portFrames(phase: TradeReturnPhase, make: () => Iterable<unknown>, requireFrames = false,
    alreadyEntered = false): Generator<typeof FRAME> {
    if (!alreadyEntered) this.enter(phase);
    yield* service(make(), phase, requireFrames);
  }

  private *run(): Generator<typeof FRAME, TradeReturnResult> {
    this.enter('trade-transaction');
    const transaction = this.iterator.next();
    if (transaction.done) {
      if (transaction.value !== 'Thanks') throw new Error(`trade transaction returned ${transaction.value} after movie`);
    } else {
      if (transaction.value.kind !== 'TradeEvolution')
        throw new Error(`trade transaction yielded ${transaction.value.kind} after movie`);
      const candidate = transaction.value.candidate;
      validateCandidate(candidate, this.party);
      this.evolution.setForceEvolution(true);
      this.evolution.setLinkState(LINK_STATE_TRADING);
      const context: TradeForcedEvolutionContext = { forceEvolution: true, linkState: LINK_STATE_TRADING, ignoreB: true };
      yield* this.portFrames('forced-evolution', () => this.evolution.present(candidate, context), true);
      // The iterator is the only owner of applyEvolution and the evolved Pokédex flag.
      const resumed = this.iterator.next();
      if (!resumed.done || resumed.value !== 'Thanks')
        throw new Error('trade evolution transaction did not complete exactly once');
      this.evolution.setLinkState(LINK_STATE_NONE);
      this.evolution.playDefaultMusic();
    }

    // InGameTrade_DoTrade calls ClearScreen after CheckForTradeEvo and before the field restore.
    this.enter('clear-screen');
    this.screen.clearScreen();
    yield* this.waitIn('clear-screen-delay', 3);

    yield* restoreTradeField(this.screen, this.snapshot, phase => this.enter(phase));
    yield* this.portFrames('redraw-map-view', () => this.screen.redrawMapView());
    return { completed: true, action: 'tradeReturnComplete' };
  }
}

/** Evolution_CheckForCancel: a pressed B cancels only when wForceEvolution is zero. */
export function evolutionBWouldCancel(forceEvolution: boolean, bPressed: boolean): boolean {
  return bPressed && !forceEvolution;
}
