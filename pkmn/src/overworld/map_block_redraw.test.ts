import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import { frameNow, host, loadMainBattleRig, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { textBgTransfer } from '../text/bg_transfer';
import { isReplaceTileBlockInRedrawRange, MapBlockRedraw } from './map_block_redraw';

beforeAll(() => loadMainBattleRig());
beforeEach(resetMainBattleRig);
afterEach(() => vi.restoreAllMocks());

describe('ReplaceTileBlock map redraw window', () => {
  it('holds the view for five palette frames, then copies nine two-row bands', async () => {
    await world('GameCorner', 11, 5, []);
    host.player.setTilePosition(22, 10); // camera starts at tile (14,2), so block (8,2) is visible.
    expect(Math.floor(host.player.getCameraX() / 8) + 20).toBeGreaterThan(32);

    const copies: [number, number][] = [];
    const original = host.gameMap.copyViewRedrawRows.bind(host.gameMap);
    vi.spyOn(host.gameMap, 'copyViewRedrawRows').mockImplementation((firstRow = 0, rowCount = 2) => {
      copies.push([firstRow, rowCount]);
      original(firstRow, rowCount);
    });
    const transferBefore = textBgTransfer.enabled;
    const redraw = new MapBlockRedraw(host.gameMap, host.player, { x: 8, y: 2, block: 0x43 });
    expect(redraw.done).toBe(false);
    expect(redraw.copiedRows).toBe(0);
    expect(host.gameMap.getBlock(8, 2)).toBe(0x43);
    expect(textBgTransfer.enabled).toBe(false);

    for (let frame = 1; frame <= 5; frame++) {
      expect(redraw.tick(), `palette frame ${frame}`).toBe(false);
      expect(redraw.copiedRows).toBe(0);
      expect(copies).toEqual([]);
    }
    for (let band = 0; band < 9; band++) {
      expect(redraw.tick(), `two-row copy ${band}`).toBe(band === 8);
      expect(copies[band]).toEqual([band * 2, 2]);
      expect(redraw.copiedRows).toBe((band + 1) * 2);
    }
    expect(redraw.framesElapsed).toBe(14);
    expect(redraw.done).toBe(true);
    expect(textBgTransfer.enabled).toBe(transferBefore);
  });

  it('uses the linear address window at its first and last addresses through main', async () => {
    await world('GameCorner', 8, 4, []); // view origin (2,0), row stride 16.
    expect(Math.floor(host.player.getCameraX() / 8)).toBeGreaterThanOrEqual(4); // block-column 0 is off-screen.
    const cases = [
      { x: 0, y: 2, delta: 30, redraw: true }, // off-screen left, on a middle view row
      { x: 8, y: 4, delta: 70, redraw: true }, // view + 4 * row + 6, inclusive
      { x: 9, y: 4, delta: 71, redraw: false }, // the next address
      { x: 1, y: 0, delta: -1, redraw: false }, // one byte before the view pointer
    ] as const;
    const copies: { x: number; y: number; first: number; count: number; frame: number }[] = [];
    let currentBlock: typeof cases[number] = cases[0];
    const copyRows = host.gameMap.copyViewRedrawRows.bind(host.gameMap);
    vi.spyOn(host.gameMap, 'copyViewRedrawRows').mockImplementation((first = 0, count = 2) => {
      copies.push({ x: currentBlock.x, y: currentBlock.y, first, count, frame: frameNow() });
      copyRows(first, count);
    });

    for (const testCase of cases) {
      currentBlock = testCase;
      const row = host.gameMap.width + 6;
      const viewX = (8 >> 1) - 2, viewY = (4 >> 1) - 2;
      expect((currentBlock.y - viewY) * row + currentBlock.x - viewX).toBe(currentBlock.delta);
      expect(isReplaceTileBlockInRedrawRange(8, 4, host.gameMap.width, currentBlock.x, currentBlock.y))
        .toBe(currentBlock.redraw);
      const before = copies.length;
      host.startScript([{ type: 'redrawBlock', x: currentBlock.x, y: currentBlock.y, block: 0x43 }]);
      for (let frame = 0; frame < 20 && host.state !== 'map_block_redraw'; frame++) tick();
      expect(host.state).toBe('map_block_redraw');
      const startedAt = frameNow();

      if (currentBlock.redraw) {
        for (let frame = 1; frame <= 14; frame++) {
          tick();
          expect(host.state, `redraw frame ${frame} for block ${currentBlock.x},${currentBlock.y}`)
            .toBe(frame < 14 ? 'map_block_redraw' : 'script');
        }
        const blockCopies = copies.slice(before);
        expect(blockCopies.map(({ first, count }) => [first, count]))
          .toEqual(Array.from({ length: 9 }, (_, band) => [band * 2, 2]));
        expect(blockCopies.map(copy => copy.frame - startedAt)).toEqual(Array.from({ length: 9 }, (_, band) => band + 6));
      } else {
        tick(); // the address miss returns immediately; main advances without row copies.
        expect(host.state).toBe('script');
        expect(copies).toHaveLength(before);
      }
      for (let frame = 0; frame < 10 && host.state !== 'overworld'; frame++) tick();
      expect(host.state).toBe('overworld');
    }
  });

  it('plays soundAfter after the fourteenth visible redraw frame and immediately off-view', async () => {
    const play = vi.spyOn(audio, 'playSFX').mockResolvedValue();
    await world('GameCorner', 8, 4, []); // block (8,4) is the inclusive last visible address.
    const visible = new MapBlockRedraw(host.gameMap, host.player, { x: 8, y: 4, block: 0x43, soundAfter: 'go_inside' });
    expect(play).not.toHaveBeenCalled();
    for (let frame = 1; frame < 14; frame++) {
      visible.tick();
      expect(play, `frame ${frame}`).not.toHaveBeenCalled();
    }
    expect(visible.tick()).toBe(true);
    expect(visible.framesElapsed).toBe(14);
    expect(play.mock.calls.map(([name]) => name)).toEqual(['go_inside']);

    play.mockClear();
    expect(isReplaceTileBlockInRedrawRange(host.player.mapStepX, host.player.mapStepY, host.gameMap.width, 9, 4)).toBe(false);
    const offView = new MapBlockRedraw(host.gameMap, host.player, { x: 9, y: 4, block: 0x43, soundAfter: 'go_inside' });
    expect(offView.done).toBe(true);
    expect(play.mock.calls.map(([name]) => name)).toEqual(['go_inside']);

    play.mockClear();
    const cancelled = new MapBlockRedraw(host.gameMap, host.player, { x: 8, y: 4, block: 0x44, soundAfter: 'go_inside' });
    cancelled.cancel();
    expect(play).not.toHaveBeenCalled();
  });
});
