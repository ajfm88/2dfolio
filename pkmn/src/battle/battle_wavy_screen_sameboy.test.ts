import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';
import { textBgTransfer } from '../text/bg_transfer';
import { BattleScreen } from './battle_screen';
import { BattleState } from './battle_state';
import { animationWavyScreen, WAVY_SCREEN as W } from './battle_wavy_screen';

vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));

interface SameBoyScanout {
  n: number;
  wy: number;
  scx: string;
  loopStarts: number;
  passes: number;
  complete: boolean;
}

interface SameBoyRun {
  model: string;
  hSCX: number;
  totals: { vblanks: number; loopPushes: number; loopExits: number };
  scanouts: SameBoyScanout[];
  mode3Writes: { scanout: number; line: number; old: number; value: number }[];
  vblankReturnLY: number[];
}

interface SameBoyFixture {
  runs: {
    cgbE_hSCX2: SameBoyRun;
    cgbE_hSCX0: SameBoyRun;
    dmgB_hSCX2: SameBoyRun;
  };
}

interface PortFrame { frame: number; wy: number; scx: number; scxLines: number[] | null }

const GAME_ROOT = resolve(__dirname, '../..');
const animations = JSON.parse(readFileSync(resolve(GAME_ROOT, 'data/battle_animations.json'), 'utf8')) as BattleAnimationData;
const fixture = JSON.parse(readFileSync(resolve(__dirname, '__fixtures__/wavy_screen_sameboy.json'), 'utf8')) as SameBoyFixture;
const CGB_RUNS = [fixture.runs.cgbE_hSCX2, fixture.runs.cgbE_hSCX0] as const;

// Literal passes per complete scanout from §39.1 / §45.1, in scanout order 1–142.
const EXPECTED_PASSES: readonly number[] = [
  // 1–5
  0, 0, 0, 0, 0,
  // 6–15
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 16–25
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 26–35
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 36–45
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 46–55
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 56–65
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 66–75
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 76–85
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 86–95
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 96–105
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 106–115
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 116–125
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  // 126–132
  2, 2, 2, 2, 2, 2, 2,
  // 133–142
  1, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

function decodeScx(hex: string): number[] {
  expect(hex).toHaveLength(144 * 2);
  return Array.from({ length: 144 }, (_, line) => Number.parseInt(hex.slice(line * 2, line * 2 + 2), 16));
}

function ledgerFrameForScanout(scanout: number): number { return scanout; }

function runLedger(hSCX: number): PortFrame[] {
  textBgTransfer.resetPortion();
  textBgTransfer.enabled = true;
  textBgTransfer.tick(); textBgTransfer.tick(); // Same initial transfer phase as battle_wavy_screen.test.ts.
  const state = new BattleState(), screen = new BattleScreen();
  state.mem[W.hSCX] = hSCX;
  state.mem[W.hWY] = 0;
  state.mem[W.wDisableVBlankWYUpdate] = 0;
  state.mem[W.hAutoBGTransferEnabled] = 1;
  expect([screen.vblank(), screen.vblank(), screen.vblank()]).toEqual([2, 0, 1]);

  const rows: PortFrame[] = [];
  const program = animationWavyScreen(state, screen, animations.tables.wavyScreenLineOffsets);
  for (;;) {
    const step = program.next();
    if (step.done) break;
    expect(step.value).toBe('serviced');
    const frame = rows.length + 1;
    screen.vblank();
    rows.push({ frame, wy: screen.wy, scx: screen.scx, scxLines: screen.scxLines && [...screen.scxLines] });
  }
  return rows;
}

function withBothCgbLedgers(assertRun: (measured: SameBoyRun, rows: PortFrame[]) => void): void {
  for (const measured of CGB_RUNS) assertRun(measured, runLedger(measured.hSCX));
}

beforeEach(() => { textBgTransfer.enabled = true; textBgTransfer.resetPortion(); });
afterEach(() => { textBgTransfer.enabled = true; textBgTransfer.resetPortion(); vi.restoreAllMocks(); });

describe('AnimationWavyScreen SameBoy evidence (checkpoint-06b)', () => {
  it('pins totals against both CGB ledgers', () => {
    withBothCgbLedgers((measured, rows) => {
      expect(measured.model).toBe('CGB_E');
      expect(measured.totals.vblanks).toBe(143);
      expect(measured.totals.vblanks).toBe(rows.length);
      expect([measured.totals.loopPushes, measured.totals.loopExits]).toEqual([255, 255]);
    });
  });

  it('pins the VBlank-copied window schedule at equal scanout and ledger ordinals', () => {
    withBothCgbLedgers((measured, rows) => {
      expect(measured.scanouts).toHaveLength(142);
      for (const scanout of measured.scanouts) {
        // Both counts start at the same serviced VBlank; no pre-entry frame is yielded by the port.
        const frame = ledgerFrameForScanout(scanout.n);
        expect(rows[frame - 1]?.frame).toBe(frame);
        expect(scanout.wy, `rWY scanout ${scanout.n} / ledger frame ${frame}`).toBe(rows[frame - 1]?.wy);
      }
      const visible = measured.scanouts.filter(scanout => scanout.wy === 144);
      expect(visible).toHaveLength(127);
      expect(visible.map(scanout => ledgerFrameForScanout(scanout.n))).toEqual(Array.from({ length: 127 }, (_, i) => i + 7));
    });
  });

  it('pins the measured pass count for every scanout', () => {
    expect(EXPECTED_PASSES).toHaveLength(142);
    for (const measured of CGB_RUNS)
      expect(measured.scanouts.map(scanout => scanout.passes)).toEqual(EXPECTED_PASSES);
  });

  it('pins hSCX on line 0 without comparing other hidden lines', () => {
    withBothCgbLedgers((measured, rows) => {
      for (const scanout of measured.scanouts)
        expect(decodeScx(scanout.scx)[0], `fixture line 0 scanout ${scanout.n}`).toBe(measured.hSCX);
      for (const row of rows.filter(frame => frame.wy === 144))
        expect(row.scxLines?.[0], `port line 0 frame ${row.frame}`).toBe(measured.hSCX);
    });
  });

  it('confirms the fixture has no rSCX writes during mode 3', () => {
    for (const measured of CGB_RUNS) expect(measured.mode3Writes).toEqual([]);
  });

  it('pins the hSCX flat-band inclusion through each VBlank return LY, inclusive', () => {
    withBothCgbLedgers(measured => {
      for (const scanout of measured.scanouts.filter(row => row.wy === 144)) {
        const returnLY = measured.vblankReturnLY[scanout.n - 1];
        const lines = decodeScx(scanout.scx);
        expect(returnLY, `VBlank return before scanout ${scanout.n}`).toBeGreaterThanOrEqual(2);
        for (let line = 0; line <= returnLY; line++)
          expect(lines[line], `flat band hSCX=${measured.hSCX} scanout=${scanout.n} line=${line}`).toBe(measured.hSCX);
      }
    });
  });

  it('line-level SCX is a J2 departure (DECISIONS #189)', () => {
    const measured = fixture.runs.cgbE_hSCX2;
    const rows = runLedger(2);
    const scanout = measured.scanouts.find(row => row.n === 7)!;
    const ledgerFrame = ledgerFrameForScanout(scanout.n);
    const row = rows[ledgerFrame - 1];
    const measuredLine1 = decodeScx(scanout.scx)[1];
    const portLine1 = row.scxLines?.[1];
    const portLine2 = row.scxLines?.[2];
    expect([ledgerFrame, scanout.wy, measuredLine1, portLine1]).toEqual([7, 144, 0x02, 0x00]);
    expect(measuredLine1).not.toBe(portLine1);
    // Pin the port's §39.1 frame-level phase independently; line 2 is not compared to the fixture.
    expect(portLine2).toBe(0x01);
  });
});
