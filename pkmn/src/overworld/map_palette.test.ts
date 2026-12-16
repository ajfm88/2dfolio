import { afterEach, describe, expect, it } from 'vitest';
import { gbPalNormal, getMapPalOffset, getMapPaletteRegisters, loadMapPalette,
  resetMapPalette, restoreMapPalOffset, setMapPalOffset, setMapPaletteRegisters } from './map_palette';

afterEach(resetMapPalette);

describe('map palette selector and displayed registers', () => {
  it('changes the selector without changing the displayed palette until LoadGBPal', () => {
    setMapPaletteRegisters([0x90, 0x80, 0x90]);
    setMapPalOffset(6);
    expect(getMapPalOffset()).toBe(6);
    expect(getMapPaletteRegisters()).toEqual({ rBGP: 0x90, rOBP0: 0x80, rOBP1: 0x90 });
    loadMapPalette();
    expect(getMapPaletteRegisters()).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
    setMapPalOffset(0);
    expect(getMapPaletteRegisters()).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
    loadMapPalette();
    expect(getMapPaletteRegisters()).toEqual({ rBGP: 0xe4, rOBP0: 0xd0, rOBP1: 0xe0 });
  });

  it('normalizes older and unsupported save values to zero', () => {
    restoreMapPalOffset(undefined); expect(getMapPalOffset()).toBe(0);
    restoreMapPalOffset(7); expect(getMapPalOffset()).toBe(0);
    restoreMapPalOffset(1); expect(getMapPalOffset()).toBe(0); // only 6 is a dark selector (note 287 §17)
    restoreMapPalOffset('6'); expect(getMapPalOffset()).toBe(0);
    restoreMapPalOffset(6); expect(getMapPalOffset()).toBe(6);
  });

  it('GBPalNormal restores BGP and OBP0 while retaining OBP1', () => {
    setMapPaletteRegisters([0xfe, 0xfe, 0xf8]);
    gbPalNormal();
    expect(getMapPaletteRegisters()).toEqual({ rBGP: 0xe4, rOBP0: 0xd0, rOBP1: 0xf8 });
  });
});
