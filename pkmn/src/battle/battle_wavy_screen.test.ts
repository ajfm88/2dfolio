import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dmgShadeMapping } from '../renderer/palette_shades';
import { textBgTransfer } from '../text/bg_transfer';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';
import { BattleScreen } from './battle_screen';
import { BattleState } from './battle_state';
import { renderBattleScreen, type BattleRenderTiles, type RawImage } from './battle_screen_render';
import { animationWavyScreen, WAVY_SCREEN as W } from './battle_wavy_screen';
import { MOVE_ANIM } from './battle_move_anim';
import { loadSubanimation, playSubanimation, SUBANIM, type SubanimationHost } from './battle_subanimation';

vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));

const ROOT = resolve(__dirname, '../..');
const data = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8')) as BattleAnimationData;
const WAVE_TABLE = [
  0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 2, 1, 1, 1,
  0, 0, 0, 0, 0, 0xff, 0xff, 0xff, 0xfe, 0xfe, 0xfe, 0xfe, 0xfe, 0xff, 0xff, 0xff, 0x80,
];

// Full 144-line samples are literal SCX rows from the §39.1 phase sequence, hSCX=$02.
const VBLANK_8_P4 = [
  2, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1,
  1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2,
  2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1,
  1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0,
  0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255,
  255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254,
  254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255,
  255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0,
];
const VBLANK_7_P2 = [
  2, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0,
  1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1,
  2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2,
  1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1,
  0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0,
  255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255,
  254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254,
  255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255,
];
const VBLANK_39_P2 = [
  2, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0,
  1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1,
  2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2,
  1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1,
  0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0,
  255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255,
  254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254,
  255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255,
];
const VBLANK_38_P0 = [
  2, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0,
  0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1,
  1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2,
  2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1,
  1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0,
  0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255,
  255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254,
  254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255,
];
const VBLANK_36_P28 = [
  2, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255,
  255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0,
  0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1,
  1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2,
  2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1,
  1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0,
  0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255,
  255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254,
];
const VBLANK_37_P30 = [
  2, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255,
  0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0,
  1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1,
  2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2,
  1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1,
  0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0,
  255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255,
  254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254,
];
const VBLANK_133_P30 = [
  2, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255,
  0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0,
  1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1,
  2, 2, 1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2,
  1, 1, 0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1,
  0, 0, 255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0,
  255, 255, 254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255,
  254, 254, 255, 255, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 255, 255, 254, 254,
];

// The repeated p=2 and p=30 phases are written out separately for each requested frame.
const HAND_WRITTEN_SCX = new Map<number, number[]>([
  [7, VBLANK_7_P2], [8, VBLANK_8_P4], [36, VBLANK_36_P28], [37, VBLANK_37_P30],
  [38, VBLANK_38_P0], [39, VBLANK_39_P2], [133, VBLANK_133_P30],
]);

interface LedgerRow {
  frame: number; wy: number; scx: number; scxLines: number[] | null; disable: number;
  hAuto: number; enabled: boolean; dest: number; screenDest: number; third: number | null; nextPortion: number;
}

function entryScreen(screen: BattleScreen): void {
  for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) screen.put(x, y, 0x80 + ((x + y * 3) & 0x1f));
}

function initialVisibleCopy(screen: BattleScreen): void {
  textBgTransfer.resetPortion();
  textBgTransfer.tick(); textBgTransfer.tick(); // Begin at third 2 and retain it across disabled frames.
  expect([screen.vblank(), screen.vblank(), screen.vblank()]).toEqual([2, 0, 1]);
  expect(textBgTransfer.nextPortion).toBe(2);
}

function runLedger(turn: number, hSCX: number): { state: BattleState; screen: BattleScreen; rows: LedgerRow[];
  entry: readonly (number | string)[]; saved: readonly (number | string)[] | undefined } {
  const state = new BattleState(), screen = new BattleScreen();
  state.hWhoseTurn = turn;
  state.mem[W.hSCX] = hSCX;
  state.mem[W.hWY] = 0;
  state.mem[W.wDisableVBlankWYUpdate] = 0;
  state.mem[W.hAutoBGTransferEnabled] = 1;
  entryScreen(screen);
  initialVisibleCopy(screen);
  const entry = screen.cells;
  let saved: readonly (number | string)[] | undefined;
  const save = screen.saveScreenTilesToBuffer2.bind(screen);
  vi.spyOn(screen, 'saveScreenTilesToBuffer2').mockImplementation(() => { saved = screen.cells; save(); });
  const rows: LedgerRow[] = [];
  const program = animationWavyScreen(state, screen, data.tables.wavyScreenLineOffsets);
  for (;;) {
    const step = program.next();
    if (step.done) break;
    expect(step.value).toBe('serviced');
    const frame = rows.length + 1;
    const third = screen.vblank();
    rows.push({ frame, wy: screen.wy, scx: screen.scx, scxLines: screen.scxLines && [...screen.scxLines],
      disable: state.mem[W.wDisableVBlankWYUpdate], hAuto: state.mem[W.hAutoBGTransferEnabled], enabled: textBgTransfer.enabled,
      dest: state.mem[W.hAutoBGTransferDest] | state.mem[W.hAutoBGTransferDest + 1] << 8,
      screenDest: screen.transferDestination, third, nextPortion: textBgTransfer.nextPortion });
  }
  return { state, screen, rows, entry, saved };
}

function formulaLines(frame: number, hSCX: number): number[] {
  const p = (2 * (frame - 6)) % 32;
  return [hSCX, ...Array.from({ length: 143 }, (_, index) => WAVE_TABLE[(p + 2 * (index + 1) - 1) % 32])];
}

type PinnedFrame = readonly [frame: number, wy: number, transfer: number, destination: number,
  third: number | null, nextPortion: number, hasScxLines: boolean];
// Literal edge rows from §48.2. These are checked independently of the range-derived ledger below.
const PINNED_EDGE_ROWS: readonly PinnedFrame[] = [
  [1, 0, 1, W.vBGMap0, 2, 0, false], [2, 0, 1, W.vBGMap0, 0, 1, false],
  [3, 0, 1, W.vBGMap0, 1, 2, false], [4, 0, 1, W.vBGMap0, 2, 0, false],
  [5, 0, 1, W.vBGMap0, 0, 1, false], [6, 0, 1, W.vBGMap0, 1, 2, false],
  [7, 144, 0, W.vBGMap0, null, 2, true], [8, 144, 0, W.vBGMap0, null, 2, true],
  [132, 144, 0, W.vBGMap0, null, 2, true], [133, 144, 0, W.vBGMap0, null, 2, true],
  [134, 0, 0, W.vBGMap0, null, 2, false],
  [135, 0, 0, W.vBGMap0, null, 2, false], [136, 0, 0, W.vBGMap0, null, 2, false],
  [137, 0, 0, W.vBGMap0, null, 2, false], [138, 0, 1, W.vBGMap0, 2, 0, false],
  [139, 0, 1, W.vBGMap0, 0, 1, false], [140, 0, 1, W.vBGMap0, 1, 2, false],
  [141, 0, 1, W.vBGMap1, 2, 0, false], [142, 0, 1, W.vBGMap1, 0, 1, false],
  [143, 0, 1, W.vBGMap1, 1, 2, false],
];

function expectAllRows(turn: number, hSCX: number): void {
  const run = runLedger(turn, hSCX);
  expect(run.rows).toHaveLength(143);
  for (const row of run.rows) {
    const { frame } = row;
    const expectedWY = frame >= 7 && frame <= 133 ? 144 : 0;
    const expectedAuto = frame >= 138 ? 1 : frame <= 6 ? 1 : 0;
    const expectedDest = frame >= 141 ? W.vBGMap1 : W.vBGMap0;
    expect([row.frame, row.wy, row.scx, row.disable, row.hAuto, row.enabled, row.dest, row.screenDest, row.third])
      .toEqual([frame, expectedWY, hSCX, 0, expectedAuto, Boolean(expectedAuto), expectedDest,
        expectedDest === W.vBGMap0 ? 0x98 : 0x9c,
        frame <= 6 ? [2, 0, 1, 2, 0, 1][frame - 1]
          : frame < 138 ? null : [2, 0, 1][(frame - 138) % 3]]);
    const expectedPortion = frame <= 6 ? [0, 1, 2, 0, 1, 2][frame - 1]
      : frame < 138 ? 2 : [0, 1, 2, 0, 1, 2][frame - 138];
    expect(row.nextPortion).toBe(expectedPortion);
    if (frame >= 7 && frame <= 133) {
      const handwritten = HAND_WRITTEN_SCX.get(frame);
      const expectedLines = handwritten ? [hSCX, ...handwritten.slice(1)] : formulaLines(frame, hSCX);
      if (handwritten) expect(handwritten, `hand-written SCX frame ${frame}`).toHaveLength(144);
      expect(row.scxLines, `SCX lines at frame ${frame}`).toEqual(expectedLines);
      expect(row.scxLines?.[0]).toBe(hSCX);
      // §48.2: p=2(frame-6) mod 32 (§39.1 per-line formula), line L reads offsets[(p+2L-1) mod 32].
      expect(row.scxLines).toEqual(formulaLines(frame, hSCX));
    } else expect(row.scxLines).toBeNull();
  }
  for (const [frame, wy, transfer, destination, third, nextPortion, hasScxLines] of PINNED_EDGE_ROWS) {
    const row = run.rows[frame - 1];
    expect([row.frame, row.wy, row.hAuto, row.enabled, row.dest, row.screenDest, row.third,
      row.nextPortion, row.scxLines !== null], `literal ledger row ${frame}`)
      .toEqual([frame, wy, transfer, Boolean(transfer), destination, destination === W.vBGMap0 ? 0x98 : 0x9c,
        third, nextPortion, hasScxLines]);
    if (hasScxLines) {
      const handwritten = HAND_WRITTEN_SCX.get(frame);
      const expectedLines = handwritten ? [hSCX, ...handwritten.slice(1)] : formulaLines(frame, hSCX);
      expect(row.scxLines, `literal scanline row ${frame}`).toEqual(expectedLines);
    } else expect(row.scxLines).toBeNull();
  }
  expect(run.screen.cells).toEqual(run.entry);
  expect(run.saved).toEqual(run.entry); // SaveScreenTilesToBuffer2 retained the entry map consumed by LoadScreenTilesFromBuffer2.
  expect(run.screen.visibleCells).toEqual(run.entry);
  for (let y = 0; y < 18; y++) for (let x = 0; x < 32; x++)
    expect(run.screen.bgAt(x, y), `BG0 cell ${x},${y}`).toBe(' ');
  expect([run.screen.transferDestination, textBgTransfer.enabled, run.state.mem[W.hAutoBGTransferEnabled],
    run.state.mem[W.hWY], run.state.mem[W.hAutoBGTransferDest], run.state.mem[W.hAutoBGTransferDest + 1], run.screen.scxLines])
    .toEqual([0x9c, true, 1, 0, 0, 0x9c, null]);
  expect(run.state.hWhoseTurn).toBe(turn);
}

function usedOam(screen: BattleScreen, shown = true): number {
  return Array.from({ length: 40 }, (_, index) => shown ? screen.oam(index) : screen.shadowOam(index))
    .filter(entry => entry.y || entry.x || entry.tile || entry.attributes).length;
}

function spriteLines(screen: BattleScreen): number[] {
  return Array.from({ length: 144 }, (_, line) => Array.from({ length: 40 }, (_, index) => screen.oam(index))
    .filter(sprite => sprite.y !== 0 && sprite.x !== 0 && sprite.x < 168
      && line >= sprite.y - 16 && line < sprite.y - 8).length);
}

function graySheet(widthTiles: number, heightTiles: number, colour: (tile: number) => number): RawImage {
  const width = widthTiles * 8, height = heightTiles * 8, data = new Uint8ClampedArray(width * height * 4);
  for (let tile = 0; tile < widthTiles * heightTiles; tile++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const at = ((Math.floor(tile / widthTiles) * 8 + y) * width + (tile % widthTiles) * 8 + x) * 4;
    data[at] = data[at + 1] = data[at + 2] = colour(tile); data[at + 3] = 255;
  }
  return { width, height, data };
}

function renderTiles(): BattleRenderTiles {
  const shades = [255, 170, 85, 0];
  return { font: graySheet(16, 16, tile => shades[tile & 3]), extra: graySheet(15, 2, () => 255),
    hud1: graySheet(3, 1, () => 255), hud2: graySheet(3, 1, () => 255), hud3: graySheet(3, 1, () => 255),
    pictures: new Map(), sprites: graySheet(1, 1, () => 255) };
}

function pixel(image: Uint8ClampedArray, x: number, y: number): number[] {
  const at = (y * 160 + x) * 4;
  return [...image.slice(at, at + 4)];
}

beforeEach(() => { textBgTransfer.enabled = true; textBgTransfer.resetPortion(); });
afterEach(() => { textBgTransfer.enabled = true; textBgTransfer.resetPortion(); vi.restoreAllMocks(); });

describe('AnimationWavyScreen $D8 (checkpoint-06)', () => {
  it.each([[0, 2], [1, 0]] as const)('pins the 143-frame ASM ledger for turn %i with hSCX=%i', (turn, hSCX) => {
    expectAllRows(turn, hSCX);
  });

  it('walks the table until $80 and rejects a missing terminator at runtime', () => {
    const state = new BattleState(), screen = new BattleScreen();
    state.mem[W.hSCX] = 2; state.mem[W.wDisableVBlankWYUpdate] = 0;
    state.mem[W.hAutoBGTransferEnabled] = 1;
    const missingTerminator = WAVE_TABLE.slice(); missingTerminator[32] = 0x7f;
    const program = animationWavyScreen(state, screen, missingTerminator);
    let frames = 0;
    expect(() => {
      for (;;) {
        const step = program.next();
        if (step.done) break;
        screen.vblank(); frames++;
      }
    }).toThrow('WavyScreenLineOffsets has no $80 terminator');
    expect(frames).toBe(6);
  });

  it('LoadScreenTilesFromBuffer2 mirrors hAutoBGTransferEnabled back into $FFBA', () => {
    const state = new BattleState(), screen = new BattleScreen();
    const mirrored: [number, boolean][] = [];
    screen.put(0, 0, 'Q'); screen.saveScreenTilesToBuffer2(); screen.put(0, 0, 'X');
    screen.bindAutoBGTransferRegister(enabled => {
      state.mem[W.hAutoBGTransferEnabled] = Number(enabled);
      mirrored.push([state.mem[W.hAutoBGTransferEnabled], textBgTransfer.enabled]);
    });
    state.mem[W.hAutoBGTransferEnabled] = 0; textBgTransfer.enabled = false;
    screen.loadScreenTilesFromBuffer2();
    expect(mirrored).toEqual([[0, false], [1, true]]);
    expect([state.mem[W.hAutoBGTransferEnabled], textBgTransfer.enabled, screen.at(0, 0)]).toEqual([1, true, 'Q']);
  });

  it('renders a hand-shifted BG0 frame with line 0 at hSCX and blank columns at both edges', () => {
    const state = new BattleState(), screen = new BattleScreen(), tiles = renderTiles();
    state.mem[W.hSCX] = 2; state.mem[W.hWY] = 0; state.mem[W.wDisableVBlankWYUpdate] = 0;
    state.mem[W.hAutoBGTransferEnabled] = 1;
    entryScreen(screen); initialVisibleCopy(screen);
    const entry = screen.cells;
    const program = animationWavyScreen(state, screen, data.tables.wavyScreenLineOffsets);
    let frame = 0;
    while (frame < 38) {
      const step = program.next();
      expect(step.done).toBe(false);
      screen.vblank(); frame++;
    }
    expect(screen.wy).toBe(144);
    expect(screen.scxLines).toEqual(VBLANK_38_P0);
    const actual = renderBattleScreen(screen, tiles);
    const mapping = dmgShadeMapping(screen.bgp);
    const shades = [0, 1, 2, 3];
    for (let y = 0; y < 144; y++) for (let x = 0; x < 160; x++) {
      const bgX = (x + VBLANK_38_P0[y]) & 0xff, column = bgX >> 3, row = y >> 3;
      const cell = column < 20 ? entry[row * 20 + column] : ' ';
      const raw = typeof cell === 'number' && cell >= 0x80 ? shades[(cell - 0x80) & 3] : 0;
      const palette = screen.bgPalette(screen.bgAttributeAt(0, column, row));
      expect(pixel(actual, x, y), `pixel ${x},${y}, bg column ${column}`).toEqual([...palette[mapping[raw]], 255]);
    }
    expect(screen.bgAt(20, 0)).toBe(' ');
    expect(screen.bgAt(31, 0)).toBe(' ');
    expect(usedOam(screen)).toBe(0);
  });

  it.each([0, 1])('checks Psywave sound-wave OAM and the H-blank sprite margin on turn %i', turn => {
    const state = new BattleState(), screen = new BattleScreen();
    state.hWhoseTurn = turn; state.wAnimationID = 0x95; state.mem[MOVE_ANIM.wAnimSoundID] = 0xff;
    state.mem[W.hSCX] = 2; state.mem[W.hWY] = 0; state.mem[W.wDisableVBlankWYUpdate] = 0;
    state.mem[W.hAutoBGTransferEnabled] = 1;
    const soundWave = data.subanimations.find(sub => sub.id === 49)!;
    expect(soundWave.entries).toHaveLength(10);
    expect(soundWave.entries.every(entry => entry.frameBlock === 47 && entry.mode === 0)).toBe(true);
    state.mem[SUBANIM.wSubAnimAddrPtr] = soundWave.pointer & 0xff;
    state.mem[SUBANIM.wSubAnimAddrPtr + 1] = soundWave.pointer >> 8;
    state.mem[SUBANIM.wSubAnimFrameDelay] = 6;
    loadSubanimation(state, soundWave);
    expect([state.mem[SUBANIM.wSubAnimAddrPtr], state.mem[SUBANIM.wSubAnimAddrPtr + 1],
      state.mem[SUBANIM.wSubAnimTransform], state.mem[SUBANIM.wSubAnimCounter], state.mem[SUBANIM.wSubAnimFrameDelay]])
      .toEqual([soundWave.pointer & 0xff, soundWave.pointer >> 8, turn === 0 ? 0 : 1, 10, 6]);
    const host = { screen, animations: data, audio: { play: vi.fn() } } as unknown as SubanimationHost;
    let subFrames = 0;
    for (const yielded of playSubanimation(state, host, soundWave)) { expect(yielded).toBe('serviced'); screen.vblank(); subFrames++; }
    expect(subFrames).toBe(70);
    expect([state.mem[SUBANIM.wSubAnimCounter], state.mem[SUBANIM.wSubAnimSubEntryAddr],
      state.mem[SUBANIM.wSubAnimSubEntryAddr + 1], state.mem[SUBANIM.wSubAnimTransform]])
      .toEqual([0, (soundWave.address + 1 + 9 * 3) & 0xff, (soundWave.address + 1 + 9 * 3) >> 8, turn === 0 ? 0 : 1]);
    expect(usedOam(screen, false)).toBe(0); // AnimationCleanOAM clears shadow OAM after the final mode-0 frame.
    const entryCounts = spriteLines(screen);
    expect(entryCounts.some(count => count > 0)).toBe(true);
    const firstSpriteLine = turn === 0 ? 32 : 64;
    expect(entryCounts).toEqual(Array.from({ length: 144 }, (_, line) =>
      line >= firstSpriteLine && line < firstSpriteLine + 16 ? 2 : 0));
    const margins = entryCounts.map(count => 51 - 7 / 4 - count * 11 / 4 - 42);
    expect(margins.every(margin => margin > 0)).toBe(true);
    expect(margins.filter(margin => margin < 7.25)).toEqual(Array(16).fill(1.75));

    entryScreen(screen);
    const wave = animationWavyScreen(state, screen, data.tables.wavyScreenLineOffsets);
    let waveFrames = 0;
    for (const yielded of wave) {
      expect(yielded).toBe('serviced'); screen.vblank(); waveFrames++;
      expect(usedOam(screen), `shown OAM after wavy routine VBlank ${waveFrames}`).toBe(0);
    }
    expect(waveFrames).toBe(143);
    expect(state.hWhoseTurn).toBe(turn);
    expect(margins.filter(margin => margin <= 0)).toEqual([]);
  });
});
