import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { loadTextPrograms } from '../text/program_data';
import { setKey, updateInput } from '../input';
import { resetVBlankHold, isVBlankHeld } from '../core/vblank_hold';
import { resetTileAnimationForCartridge, setTileAnimationFlag, getTileAnimationState, TILE_ANIM_WATER } from './tile_animation';
import { textBgTransfer } from '../text/bg_transfer';
import { GameMap } from './map';
import { CutSequence } from './cut_sequence';
import { cutSpriteTiles } from './cut_picture';
import type { CutData } from '../rom/extractors/cut_tree_blocks';
import type { MapData } from '../core';

const data: CutData = { swaps: [{ from: 0x32, to: 0x6d }], offsets: [] };
const world = () => {
  const map = new GameMap();
  map.mapData = { name: 'Test', width: 1, height: 1, tileset: 'OVERWORLD', blocks: [0x32], borderBlock: 0,
    connections: [], warps: [], signs: [], npcs: [] } as MapData;
  map.blockset = Array.from({ length: 128 }, (_, id) => Array(16).fill(id));
  return map;
};
beforeAll(() => loadTextPrograms());
beforeEach(() => { resetVBlankHold(); resetTileAnimationForCartridge(); setTileAnimationFlag(TILE_ANIM_WATER);
  textBgTransfer.enabled = true; setKey('a', false); setKey('b', false); updateInput(); });

describe('UsedCut frame program', () => {
  it.each([['tree', false, 2, 8], ['grass', true, 4, 32]] as const)(
    '%s uses the cartridge waits, swap, sound and close', (_name, grass, copies, anim) => {
      const map = world(), sound = vi.fn(), sprites = vi.fn();
      const cut = new CutSequence(map, 1, 1, 'NICK', grass, sound, () => 7, sprites, data);
      for (let age = 1; age <= 40; age++) {
        cut.frame(); expect(cut.age).toBe(age); expect(cut.phase).toBe('white');
        if (age === 29) expect(isVBlankHeld()).toBe(true);
        if (age === 31) expect(isVBlankHeld()).toBe(false);
      }
      for (let age = 41; age <= 43; age++) { cut.frame(); expect(cut.phase).toBe('map'); }
      cut.frame(); expect(cut.age).toBe(44); expect(cut.phase).toBe('text');
      for (let i = 0; i < 100 && !cut.text.isWaitingForInput; i++) cut.frame();
      expect(cut.text.isWaitingForInput).toBe(true);
      setKey('b', true); updateInput();
      for (let i = 0; i < 4 && cut.postAge < 0; i++) cut.frame();
      expect(cut.postAge).toBe(0); expect(cut.text.active).toBe(true); expect(map.getBlock(0, 0)).toBe(0x32);
      setKey('b', false); updateInput();
      for (let p = 1; p <= copies + 14 + anim + 14 + 7; p++) {
        cut.frame(); expect(cut.postAge).toBe(p);
        if (p === copies - 1) expect(map.getBlock(0, 0)).toBe(0x32);
        if (p === copies) { expect(map.getBlock(0, 0)).toBe(0x6d); expect(isVBlankHeld()).toBe(true); }
        if (p === copies + 1) expect(getTileAnimationState().hTileAnimations).toBe(0);
        if (p === copies + 1) expect(map.getBlock(0, 0)).toBe(0x6d);
        if (p === copies + 14) expect(getTileAnimationState().hTileAnimations).toBe(TILE_ANIM_WATER);
        if (p === copies + 15) { expect(cut.phase).toBe('animation'); expect(cut.text.active).toBe(false); }
        if (p < copies + 14 + anim) expect(sound).not.toHaveBeenCalled();
        if (p === copies + 14 + anim) { expect(sound).toHaveBeenCalledOnce(); expect(cut.phase).toBe('return');
          expect(getTileAnimationState().hTileAnimations).toBe(0); }
        if (p === copies + 14 + anim + 14) expect(cut.phase).toBe('close');
      }
      expect(cut.complete).toBe(true); expect(sprites).toHaveBeenCalledOnce();
      expect(getTileAnimationState().hTileAnimations).toBe(TILE_ANIM_WATER);
    });
  it('services enabled VBlanks from U and holds the transfer portion during redraw holds', () => {
    textBgTransfer.resetPortion();
    const cut = new CutSequence(world(), 1, 1, 'NICK', false, vi.fn(), () => 7, vi.fn(), data);
    const expected = new Map([[3, 0], [4, 0], [28, 0], [29, 0], [30, 0], [31, 0],
      [40, 0], [41, 1], [42, 2], [43, 0], [44, 1], [45, 2], [46, 0]]);
    for (let age = 1; age <= 46; age++) {
      cut.frame();
      if (expected.has(age)) expect(textBgTransfer.nextPortion, `U+${age}`).toBe(expected.get(age));
    }
    expect(cut.visibleBox).toBe(true);
    for (let frame = 0; frame < 100 && !cut.text.isWaitingForInput; frame++) cut.frame();
    setKey('b', true); updateInput();
    for (let frame = 0; frame < 4 && cut.postAge < 0; frame++) cut.frame();
    setKey('b', false); updateInput();
    expect(cut.postAge).toBe(0);
    const heldPortion = textBgTransfer.nextPortion;
    for (let p = 1; p <= cut.copyFrames + 14; p++) {
      cut.frame();
      expect(textBgTransfer.nextPortion).toBe(heldPortion);
    }
    const first = textBgTransfer.nextPortion;
    cut.frame(); expect(cut.oldThirdMask).toBe(7 & ~(1 << first));
    for (let p = cut.copyFrames + 16; p <= cut.endPostAge; p++) cut.frame();
    const atE = textBgTransfer.nextPortion;
    cut.frame(); expect(textBgTransfer.nextPortion).toBe(atE); expect(isVBlankHeld()).toBe(true);
    cut.frame(); expect(textBgTransfer.nextPortion).toBe(atE); expect(isVBlankHeld()).toBe(false);
  });

  it('plays the picture when the faced block has no replacement row', () => {
    const map = world(), noSwap: CutData = { swaps: [], offsets: data.offsets };
    const cut = new CutSequence(map, 1, 1, 'NICK', false, vi.fn(), () => 7, vi.fn(), noSwap);
    for (let frame = 0; frame < 120 && !cut.text.isWaitingForInput; frame++) cut.frame();
    setKey('b', true); updateInput();
    for (let frame = 0; frame < 4 && cut.postAge < 0; frame++) cut.frame();
    setKey('b', false); updateInput();
    for (let p = 1; p <= 5; p++) cut.frame();
    expect(map.getBlock(0, 0)).toBe(0x32);
    expect(cutSpriteTiles(cut.postAge, false, 'right', 64, 56,
      [{ x: 8, y: 36 }, { x: 8, y: 4 }, { x: -8, y: 20 }, { x: 24, y: 20 }])).toHaveLength(4);
  });
});
