/**
 * bytevm-boot.ts — initialization of the byte-VM engine in PRODUCTION (swap Phase 5).
 *
 * Loads the global bytecode image + the cmd-table (enum) + the specials table,
 * then installs the handlers into `gScriptCmdTable`. Idempotent.
 *
 * Separate module (not in script.ts) to avoid the import cycle
 * script.ts → scrcmd.ts → script.ts (getText). Called via an awaited DYNAMIC import
 * from `loadMapScripts`.
 */

import { loadByteVmImage } from './script';
import { installByteVmHandlers, setSpecialNames } from './scrcmd';

let _installed = false;

export function isByteVmEngineReady(): boolean { return _installed; }

/** Loads the image, installs handlers and specials (once). */
export async function loadByteVmEngine(): Promise<void> {
  if (_installed) return;
  await loadByteVmImage();
  const enumEntries = await (await fetch('/decomp/em/script-cmd-table.json')).json().then((t) => t.enum);
  const specials: string[] = await (await fetch('/decomp/em/specials-table.json')).json().then((t) => t.specials);
  setSpecialNames(specials);
  const n = installByteVmHandlers(enumEntries);
  _installed = true;
  console.log(`[byte-vm SWAP] byte-VM engine installed: ${n} handlers, ${specials.length} specials`);
}
