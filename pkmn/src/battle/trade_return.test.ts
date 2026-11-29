import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { createPokemon } from './data';
import { loadBattleMoveData } from './battle_move_data';
import { inGameTrade, loadInGameTrades, restoreCompletedTradeFlags } from '../in_game_trades';
import type { PendingTradeAnimation } from '../script/types';
import { currentOverworldRandom, installOverworldRandom } from '../overworld/overworld_random';
import { BattleRandomState } from './battle_random_state';
import { getOwnedList, isOwned, restorePokedex } from '../pokedex_state';
import type { BattleCell } from './battle_screen';
import {
  TradeReturnProgram, evolutionBWouldCancel,
  type TradeForcedEvolutionContext, type TradeReturnScreenPort,
} from './trade_return';
import type { TradeMovieDone } from './trade_movie';

const ROOT = resolve(__dirname, '../..');
const done: TradeMovieDone = { completed: true, action: 'resumePendingTrade' };
let originalRandom: ReturnType<typeof currentOverworldRandom>;

beforeAll(async () => { await Promise.all([loadInGameTrades(), loadBattleMoveData()]); });
beforeEach(() => {
  originalRandom = currentOverworldRandom();
  restoreCompletedTradeFlags();
  restorePokedex([25], [25]);
});
afterEach(() => { installOverworldRandom(originalRandom); vi.restoreAllMocks(); });

function pinTradeRandom(): void {
  const values = [4, 10, 16, 252, 78, 1];
  installOverworldRandom(new BattleRandomState(() => values.shift() ?? 0));
}

function mon(dex: number, level = 10) { return createPokemon(dex, level)!; }

function pendingTrade(index: number, party: ReturnType<typeof mon>[], slot: number) {
  const iterator = inGameTrade(index, party, slot);
  expect(iterator.next()).toMatchObject({ done: false, value: { kind: 'ConnectCable' } });
  const next = iterator.next();
  if (next.done || next.value.kind !== 'TradeAnimation') throw new Error('expected pending trade animation');
  const wrapper: PendingTradeAnimation = { iterator, animation: next.value, selectedSlot: slot };
  return { iterator, wrapper };
}

function fieldSnapshot(): readonly BattleCell[] {
  // A CPU tilemap snapshot shaped like the 20x18 saved field screen. The committed extracted Route 2 house map
  // supplies representative field tiles; it is not the movie's BG map or its Game Boy tilemap.
  const map = JSON.parse(readFileSync(resolve(ROOT, 'data/maps/Route2TradeHouse.json'), 'utf8')) as { blocks: number[] };
  const cells: BattleCell[] = Array.from({ length: 20 * 18 }, (_, index) => map.blocks[index % map.blocks.length] ?? 0);
  cells[0] = map.blocks[0]!;
  return cells;
}

function fakeScreen(saved: readonly BattleCell[]) {
  const cpu: BattleCell[] = Array(20 * 18).fill('movie');
  const bg: BattleCell[] = Array(20 * 18).fill('movie-bg');
  const calls: string[] = [];
  let autoBgTransfer = true;
  let portion = 0;
  let palette: 'movie' | 'white' | 'normal' = 'movie';
  let spriteUpdates = false;
  let oamCleared = false;
  const frame = () => {
    calls.push('frame');
    if (autoBgTransfer) {
      const firstRow = portion * 6;
      for (let row = firstRow; row < firstRow + 6; row++)
        bg.splice(row * 20, 20, ...cpu.slice(row * 20, row * 20 + 20));
      portion = (portion + 1) % 3;
    }
  };
  const screen: TradeReturnScreenPort = {
    frame,
    setPalette(mode) { palette = mode; calls.push(`palette:${mode}`); },
    clearScreen() { cpu.fill(' '); calls.push('clear-screen'); },
    clearOam() { oamCleared = true; calls.push('clear-oam'); },
    setSpriteUpdatesEnabled(enabled) { spriteUpdates = enabled; calls.push(`sprite-updates:${enabled}`); },
    *reloadMapSpriteTilePatterns() {
      calls.push('reload-map-sprites-font');
      const old = autoBgTransfer; autoBgTransfer = false;
      yield 'map sprite CopyVideoData VBlank';
      yield 'font CopyVideoDataDouble VBlank';
      autoBgTransfer = old;
    },
    loadScreenTilesFromBuffer2(snapshot) {
      calls.push('load-buffer2');
      expect(snapshot).toEqual(saved);
      cpu.splice(0, cpu.length, ...snapshot);
      autoBgTransfer = true;
    },
    *loadTextBoxTilePatterns() {
      calls.push('load-textbox-patterns');
      const old = autoBgTransfer; autoBgTransfer = false;
      yield 'textbox CopyVideoData VBlank';
      yield 'textbox CopyVideoData VBlank';
      autoBgTransfer = old;
    },
    runDefaultPaletteCommand() { calls.push('default-palette'); },
    reloadTilesetTilePatterns() { calls.push('reload-tileset-patterns'); },
    loadWildData() { calls.push('load-wild-data'); },
    redrawMapView() { calls.push('redraw-map-view'); return []; },
  };
  return {
    screen, cpu, bg, calls,
    get autoBgTransfer() { return autoBgTransfer; },
    get palette() { return palette; },
    get spriteUpdates() { return spriteUpdates; },
    get oamCleared() { return oamCleared; },
  };
}

function fakeEvolution(bHeld: () => boolean, calls: string[], frameCount = 5) {
  let contextSeen: TradeForcedEvolutionContext | undefined;
  const evolution = {
    setForceEvolution(value: true) { calls.push(`force-evolution:${value}`); },
    setLinkState(value: number) { calls.push(`link-state:${value}`); },
    *present(_candidate: unknown, context: TradeForcedEvolutionContext) {
      contextSeen = context;
      calls.push('evolution-start');
      for (let i = 0; i < frameCount; i++) {
        // Model a held B on every Evolution_CheckForCancel read. Forced mode must continue through all frames.
        expect(bHeld()).toBe(true);
        expect(evolutionBWouldCancel(context.forceEvolution, bHeld())).toBe(false);
        calls.push('evolution-frame:B-held');
        yield 'evolution serviced frame';
      }
      calls.push('evolution-finish');
    },
    playDefaultMusic() { calls.push('default-music'); },
  };
  return { evolution, context: () => contextSeen };
}

function finish(program: TradeReturnProgram, limit = 300): number {
  for (let i = 0; i < limit; i++) {
    const step = program.advance();
    if (step.kind === 'done') return i + 1;
  }
  throw new Error('trade return did not complete');
}

describe('trade post-movie return and forced evolution seam', () => {
  it('leaves the trade untouched through the movie, forces the last-slot evolution, then restores in source order', () => {
    pinTradeRandom();
    const survivorA = mon(1), selected = mon(104, 44), survivorB = mon(25);
    const party = [survivorA, selected, survivorB];
    const before = structuredClone(party);
    const pending = pendingTrade(9, party, 1);
    const saved = fieldSnapshot();
    const screenRig = fakeScreen(saved), calls = screenRig.calls;
    const evolutionRig = fakeEvolution(() => true, calls, 5);
    expect(party).toEqual(before);
    expect([isOwned(67), isOwned(68)]).toEqual([false, false]);

    const program = new TradeReturnProgram(done, pending.wrapper, saved, screenRig.screen, evolutionRig.evolution);
    expect(party).toEqual(before); // Construction and validation do not resume the transaction.
    expect([isOwned(67), isOwned(68)]).toEqual([false, false]);
    const trace: string[] = [];
    let observedFirstRestoreThird = false;
    for (let i = 0; i < 100; i++) {
      const step = program.advance();
      if (step.kind === 'done') break;
      if (step.kind !== 'frame') continue;
      trace.push(step.phase);
      if (step.phase === 'forced-evolution') {
        expect(party).toHaveLength(3);
        expect(party[2].species.id).toBe(67); // TradeEvolution yield owns the old species until presentation ends.
        expect([isOwned(67), isOwned(68)]).toEqual([true, false]);
        expect(evolutionRig.context()).toEqual({ forceEvolution: true, linkState: 0x32, ignoreB: true });
      }
      if (step.phase === 'restore-default-palette-delay' && !observedFirstRestoreThird) {
        observedFirstRestoreThird = true;
        expect(screenRig.autoBgTransfer).toBe(true);
        expect(screenRig.cpu).toEqual(saved);
        // The prior movie/evolution frames leave the source's rotating BG portion at the bottom third.
        expect(screenRig.bg.slice(12 * 20, 13 * 20)).toEqual(saved.slice(12 * 20, 13 * 20));
        expect(screenRig.bg.slice(0, 20)).not.toEqual(saved.slice(0, 20));
      }
    }
    expect(observedFirstRestoreThird).toBe(true);
    expect(program.result).toEqual({ completed: true, action: 'tradeReturnComplete' });
    expect(program.advance()).toEqual({ kind: 'idle' });
    expect(program.frameCount).toBe(31); // 22 explicit delays + 2 map/font + 2 textbox + 5 evolution.
    expect(trace.filter(phase => phase === 'forced-evolution')).toHaveLength(5);
    expect(trace.filter(phase => phase === 'clear-screen-delay')).toHaveLength(3);
    expect(trace.filter(phase => phase === 'restore-whiteout')).toHaveLength(3);
    expect(trace.filter(phase => phase === 'restore-default-palette-delay')).toHaveLength(3);
    expect(trace.filter(phase => phase === 'restore-tileset-delay')).toHaveLength(3);
    expect(trace.filter(phase => phase === 'restore-normal-palette-delay')).toHaveLength(10);
    expect(screenRig.palette).toBe('normal');
    expect(screenRig.spriteUpdates).toBe(true);
    expect(screenRig.oamCleared).toBe(true);
    expect(screenRig.autoBgTransfer).toBe(true);
    expect(screenRig.bg).toEqual(saved);
    expect(isOwned(68)).toBe(true); // The iterator applies evolution and marks the dex only after presentation.
    expect(getOwnedList()).toContain(68);
    expect(party.map(p => p.species.id)).toEqual([1, 25, 68]);
    expect(party[0]).toBe(survivorA);
    expect(party[1]).toBe(survivorB);

    expect(calls.filter(call => !call.startsWith('frame'))).toEqual([
      'force-evolution:true', 'link-state:50', 'evolution-start',
      ...Array(5).fill('evolution-frame:B-held'), 'evolution-finish', 'link-state:0', 'default-music',
      'clear-screen', 'palette:white', 'clear-oam', 'sprite-updates:true', 'reload-map-sprites-font',
      'load-buffer2', 'load-textbox-patterns', 'default-palette', 'reload-tileset-patterns',
      'load-buffer2', 'palette:normal', 'load-wild-data', 'redraw-map-view',
    ]);
    expect(program.events.map(event => event.phase)).toEqual([
      'trade-transaction', 'forced-evolution', 'clear-screen', 'clear-screen-delay', 'restore-whiteout',
      'restore-map-sprites-font', 'restore-buffer2-before-textbox', 'restore-textbox-patterns',
      'restore-default-palette', 'restore-default-palette-delay', 'restore-tileset-patterns',
      'restore-buffer2-after-tileset', 'restore-tileset-delay', 'restore-normal-palette',
      'restore-normal-palette-delay', 'reload-wild-data', 'redraw-map-view',
    ]);
  });

  it('runs a non-evolving transaction once before ClearScreen and then returns the saved field', () => {
    pinTradeRandom();
    const party = [mon(35, 20)], pending = pendingTrade(1, party, 0), saved = fieldSnapshot();
    const rig = fakeScreen(saved), calls = rig.calls;
    const evo = fakeEvolution(() => true, calls);
    const program = new TradeReturnProgram(done, pending.iterator, saved, rig.screen, evo.evolution);
    expect(party[0].species.id).toBe(35);
    finish(program);
    expect(party[0].species.id).toBe(122); // Received Mr. Mime; there is no trade evolution yield.
    expect(calls.indexOf('clear-screen')).toBeLessThan(calls.indexOf('load-buffer2'));
    expect(calls).not.toContain('default-music'); // Non-evolving species return before the trade-evo music path.
    expect(calls).not.toContain('evolution-start');
    expect(program.frameCount).toBe(26); // 22 explicit delays plus two map/font and two textbox VBlanks.
  });

  it('rejects wrong results, absent ports, bad snapshots, mismatched wrappers and stale iterators before mutation', () => {
    pinTradeRandom();
    const party = [mon(104, 44)], pending = pendingTrade(9, party, 0), saved = fieldSnapshot();
    const before = structuredClone(party), screen = fakeScreen(saved), evo = fakeEvolution(() => false, screen.calls);
    expect(() => new TradeReturnProgram({ completed: false, action: 'resumePendingTrade' } as unknown as TradeMovieDone,
      pending.wrapper, saved, screen.screen, evo.evolution)).toThrow('completed InternalClockTradeAnim');
    expect(() => new TradeReturnProgram(done, pending.wrapper, [] as BattleCell[], screen.screen, evo.evolution))
      .toThrow('saved Buffer2');
    expect(() => new TradeReturnProgram(done, pending.wrapper, saved,
      { ...screen.screen, frame: undefined } as unknown as TradeReturnScreenPort, evo.evolution)).toThrow('frame port');
    expect(() => new TradeReturnProgram(done, { ...pending.wrapper, selectedSlot: 1 }, saved,
      screen.screen, evo.evolution)).toThrow('does not match its transaction');
    expect(party).toEqual(before);

    restoreCompletedTradeFlags();
    const notYetMovie = inGameTrade(9, party, 0);
    expect(notYetMovie.next().value).toMatchObject({ kind: 'ConnectCable' });
    expect(() => new TradeReturnProgram(done, notYetMovie, saved, screen.screen, evo.evolution))
      .toThrow('not pending after its movie');
    expect(party).toEqual(before);
  });

  it('claims a valid movie-pending iterator once and rejects an empty evolution presentation explicitly', () => {
    pinTradeRandom();
    const party = [mon(104, 44)], pending = pendingTrade(9, party, 0), saved = fieldSnapshot();
    const rig = fakeScreen(saved), calls = rig.calls, evo = fakeEvolution(() => true, calls, 0);
    const program = new TradeReturnProgram(done, pending.wrapper, saved, rig.screen, evo.evolution);
    expect(() => new TradeReturnProgram(done, pending.wrapper, saved, rig.screen, evo.evolution))
      .toThrow('not pending after its movie');
    expect(party).toHaveLength(1);
    expect(() => program.advance()).toThrow('omitted source-serviced frames');
    expect(party).toHaveLength(1); // The selected slot is replaced once; the invalid presenter did not get retried.
    expect(party[0].species.id).toBe(67);
    expect(() => program.advance()).toThrow('omitted source-serviced frames');
  });

  it('matches Evolution_CheckForCancel for both ordinary and forced B input', () => {
    expect(evolutionBWouldCancel(false, true)).toBe(true); // ordinary evolution remains cancelable.
    expect(evolutionBWouldCancel(true, true)).toBe(false); // trade wForceEvolution ignores held B.
    expect(evolutionBWouldCancel(true, false)).toBe(false);
  });
});
