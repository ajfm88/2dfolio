import { afterEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { textBgTransfer } from '../text/bg_transfer';
import { resetTileAnimationForCartridge, loadTileAnimationHeader, getTileAnimationState, serviceTileAnimationVBlank, TILE_ANIM_WATER } from './tile_animation';
import { FieldScreenDisplay, type FieldScreenSnapshot } from './field_screen';

afterEach(() => { textBgTransfer.enabled = true; resetTileAnimationForCartridge(); });

describe('FieldScreenDisplay', () => {
  it('suspends tile animation during every RedrawMapView row and restores the saved flag', () => {
    resetTileAnimationForCartridge();
    loadTileAnimationHeader(TILE_ANIM_WATER);
    for (let frame = 0; frame < 4; frame++) serviceTileAnimationVBlank(true);
    const map = { mapData: { name: 'PalletTown' }, getTileAt: () => 3 };
    const player = { getCameraX: () => 0, getCameraY: () => 0 };
    const snapshot = { cells: Array(360).fill(' '), text: {} as FieldScreenSnapshot['text'], cameraRemainderY: 0 };
    const field = new FieldScreenDisplay(map as never, player as never, {} as never, snapshot,
      () => document.createElement('canvas'));
    const redraw = field.redrawMapView();

    const firstRow = redraw.next();
    expect(firstRow.done).toBe(false);
    expect(getTileAnimationState()).toMatchObject({ hTileAnimations: 0, counter1: 4, counter2: 0 });
    expect(textBgTransfer.enabled).toBe(false);

    let result = firstRow;
    let rows = 1;
    while (!result.done) { result = redraw.next(); if (!result.done) rows++; }
    expect(rows).toBe(9);
    expect(getTileAnimationState()).toMatchObject({ hTileAnimations: TILE_ANIM_WATER, counter1: 4, counter2: 0 });
    expect(textBgTransfer.enabled).toBe(true);
  });
});
