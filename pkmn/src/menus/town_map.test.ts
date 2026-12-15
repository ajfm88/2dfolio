// V5g3 checkpoint-03 (note 108): DisplayTownMap's input plays SFX_TINK (engine/items/town_map.asm:70–90).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('../renderer', () => ({ getCtx: vi.fn(), getScale: () => 1, fillRect: vi.fn(),
  loadTileset: vi.fn(async (asset: string) => ({ asset, width: 32 })),
  loadSprite: vi.fn(async (asset: string) => ({ asset, width: 16, height: 16 })) }));
vi.mock('../input', () => ({ isPressed: vi.fn(() => false) }));
vi.mock('../audio', () => ({ playSFX: vi.fn() }));
vi.mock('./menu_render', () => ({ drawText: vi.fn() }));
import { isPressed } from '../input';
import { getCtx } from '../renderer';
import { playSFX } from '../audio';
import { TownMap } from './town_map';
import type { GameButton } from '../core';

const press = (...keys: GameButton[]) => vi.mocked(isPressed).mockImplementation(key => keys.includes(key));
const cursor = (map: TownMap) => (map as unknown as { cursorIndex: number }).cursorIndex;

describe('the Town Map input (V5g3 checkpoint-03)', () => {
  let map: TownMap;
  beforeEach(async () => { vi.clearAllMocks(); press(); map = new TownMap(); await map.show('PalletTown'); });

  it('nothing pressed: no sound, still open', () => {
    expect(map.update()).toBe('open');
    expect(playSFX).not.toHaveBeenCalled();
  });

  it('A or B plays SFX_TINK and closes the map', () => {
    press('a'); expect(map.update()).toBe('closed');
    press('b'); expect(map.update()).toBe('closed');
    expect(vi.mocked(playSFX).mock.calls).toEqual([['tink'], ['tink']]);
  });

  it('Up and Down play SFX_TINK and move the cursor (Up to the next entry, Down back, wrapping)', () => {
    const start = cursor(map);
    press('up'); expect(map.update()).toBe('open'); expect(cursor(map)).toBe(start + 1);
    press('down'); expect(map.update()).toBe('open'); expect(map.update()).toBe('open');
    expect(cursor(map)).toBe(46); // 47 rows; Down from row 0 wraps to Power Plant.
    expect(vi.mocked(playSFX).mock.calls).toEqual([['tink'], ['tink'], ['tink']]);
  });

  it('Up or Down with A is tested first: the cursor moves and the map stays open', () => {
    press('up', 'a'); expect(map.update()).toBe('open');
    press('down', 'b'); expect(map.update()).toBe('open');
    expect(cursor(map)).toBe(0);
    expect(vi.mocked(playSFX).mock.calls).toEqual([['tink'], ['tink']]);
  });

  it('shows the current map first while the browse list starts at row zero from Route 2', async () => {
    const table = JSON.parse(readFileSync('static/town_map.json', 'utf8')) as {
      entries: Record<string, { x: number; y: number; name: string }>;
      order: { x: number; y: number; name: string }[];
    };
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => table }) as Response));
    map = new TownMap();
    await map.show('Route2');
    const state = map as unknown as { cursorIndex: number; cursorLocation: { x: number; y: number; name: string } };
    expect(state.cursorIndex).toBe(0);
    expect(state.cursorLocation).toEqual({ x: 2, y: 6, name: 'ROUTE 2' });

    press('up'); map.update();
    expect(state.cursorIndex).toBe(1);
    expect(state.cursorLocation).toEqual(table.order[1]);
    press();
    await map.show('Route2');
    press('down'); map.update();
    expect(state.cursorIndex).toBe(46);
    expect(state.cursorLocation).toEqual({ x: 15, y: 4, name: 'POWER PLANT' });
  });

  it('wraps Up from Power Plant to row zero and Down from row zero back to Power Plant', () => {
    press('down'); map.update();
    expect(cursor(map)).toBe(46);
    press('up'); map.update();
    expect(cursor(map)).toBe(0);
    press('down'); map.update();
    expect(cursor(map)).toBe(46);
  });

  it('draws the player and Town Map cursor at OAM screen Y + 5', async () => {
    const table = JSON.parse(readFileSync('static/town_map.json', 'utf8'));
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => table }) as Response));
    const context = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    vi.mocked(getCtx).mockReturnValue(context);
    map = new TownMap();
    await map.show('Route2');
    map.render();
    const calls = vi.mocked(context.drawImage).mock.calls;
    const player = calls.find(call => (call[0] as unknown as { asset?: string }).asset === '/gfx/sprites/red.png');
    const cursorImage = calls.find(call => (call[0] as unknown as { asset?: string }).asset === '/gfx/town_map/town_map_cursor.png');
    expect(player?.[6]).toBe(53); // y 6 * 8 + 5
    expect(cursorImage?.[6]).toBe(53);
  });
});
