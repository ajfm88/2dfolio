/**
 * Mutable GBA I/O registers used by the transpiled decomp code.
 *
 * Individual `let` exports are not mutable from the importing module in ES modules.
 * So we export a mutable object `gbaIoRegs` that modules import and modify
 * via `gbaIoRegs.REG_IE = ...`.
 */

export const gbaIoRegs = {
  REG_IE: 0,
  REG_IME: 0,
  REG_IF: 0,
  REG_DISPSTAT: 0,
  REG_VCOUNT: 0,
};
