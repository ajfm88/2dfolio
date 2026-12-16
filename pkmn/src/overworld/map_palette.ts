import type { GbPaletteTriple } from './gb_fade';

/** The map's saved palette selector is distinct from the registers currently displayed. */
export interface MapPaletteRegisters {
  rBGP: number;
  rOBP0: number;
  rOBP1: number;
}

const LIT: GbPaletteTriple = [0xe4, 0xd0, 0xe0];
const DARK: GbPaletteTriple = [0xfe, 0xfe, 0xf8];

let wMapPalOffset = 0;
let registers: MapPaletteRegisters = { rBGP: LIT[0], rOBP0: LIT[1], rOBP1: LIT[2] };

export function getMapPalOffset(): 0 | 6 {
  return wMapPalOffset as 0 | 6;
}

/** Only Rock Tunnel's saved selector is represented by this port. */
export function setMapPalOffset(offset: number): void {
  wMapPalOffset = offset === 6 ? 6 : 0;
}

/** Old saves, malformed values and all unsupported offsets load lit. */
export function restoreMapPalOffset(saved: unknown): void {
  wMapPalOffset = saved === 6 ? 6 : 0;
}

export function getMapPaletteRegisters(): Readonly<MapPaletteRegisters> {
  return registers;
}

export function setMapPaletteRegisters([rBGP, rOBP0, rOBP1]: GbPaletteTriple): void {
  registers = { rBGP, rOBP0, rOBP1 };
}

export function setMapBGP(rBGP: number): void {
  registers = { ...registers, rBGP };
}

/** LoadGBPal: FadePal4 minus wMapPalOffset (home/fade.asm:18-31). */
export function loadMapPalette(): void {
  setMapPaletteRegisters(wMapPalOffset === 6 ? DARK : LIT);
}

/** GBPalNormal (home/palettes.asm:23-44) writes BGP and OBP0; OBP1 is retained. */
export function gbPalNormal(): void {
  registers = { ...registers, rBGP: LIT[0], rOBP0: LIT[1] };
}

export function resetMapPalette(): void {
  wMapPalOffset = 0;
  setMapPaletteRegisters(LIT);
}
