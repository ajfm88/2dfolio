/**
 * link.ts — Port 1:1 (partial) of `decomp/src/link.c`.
 *
 * Moved here from `gba-menu-system.ts` (catch-all dissolved, MIRROR 1:1).
 * The real multiplayer link (cable/wireless) is not ported (web engine, solo);
 * the checks return the "not connected" values 1:1.
 */

/** 1:1 decomp `link.c IsWirelessAdapterConnected`. Web engine: no wireless
 *  adapter (= always false). Used by main_menu.c for the checks
 *  Mystery Gift / Mystery Events. */
export function IsWirelessAdapterConnected(): boolean {
  return false;
}
