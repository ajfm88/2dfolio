import { describe, expect, it } from 'vitest';
import { hiddenItemNear, type HiddenItemFinderEntry } from './itemfinder';

const rope: HiddenItemFinderEntry = { x: 15, y: 14, item: 'ESCAPE_ROPE', flag: 'ROPE' };
const notObtained = () => false;

describe('HiddenItemNear (engine/items/itemfinder.asm)', () => {
  it('uses the inclusive +4 Y and +5 X bounds, and excludes the clamped -5 bounds', () => {
    expect(hiddenItemNear(10, 10, [{ ...rope, x: 15, y: 14 }], notObtained)).toBe(true);
    expect(hiddenItemNear(10, 10, [{ ...rope, x: 15, y: 15 }], notObtained)).toBe(false);
    expect(hiddenItemNear(10, 10, [{ ...rope, x: 5, y: 10 }], notObtained)).toBe(false);
    expect(hiddenItemNear(10, 10, [{ ...rope, x: 6, y: 5 }], notObtained)).toBe(false);
    expect(hiddenItemNear(10, 10, [{ ...rope, x: 6, y: 6 }], notObtained)).toBe(true);
  });

  it('keeps the row/column zero clamp quirk and skips an already collected item', () => {
    expect(hiddenItemNear(3, 3, [{ ...rope, x: 0, y: 2 }], notObtained)).toBe(false);
    expect(hiddenItemNear(3, 3, [{ ...rope, x: 2, y: 0 }], notObtained)).toBe(false);
    expect(hiddenItemNear(10, 10, [rope], flag => flag === 'ROPE')).toBe(false);
  });

  it('scans later hidden items after one outside the asymmetric search window', () => {
    expect(hiddenItemNear(10, 10, [
      { ...rope, flag: 'FAR', x: 16, y: 15 }, { ...rope, flag: 'NEAR', x: 11, y: 11 },
    ], flag => flag === 'FAR')).toBe(true);
  });
});
