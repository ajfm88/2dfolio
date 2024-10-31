/**
 * runtime-proxy.ts — "globals 1:1" proxies to the DecompRuntime state.
 *
 * The C globals (gTasks, gSprites, gPaletteFade…) live on the runtime substrate
 * (a DecompRuntime instance, created at boot). The 1:1 mirror modules
 * (src/task.ts, src/palette.ts…) export these names via `runtimeProxy(prop)`.
 * The anti-cycle modules (sprite.ts) use `makeStateProxy` directly
 * (harness/runtime/state-proxy.ts, zero imports) with their own injected getter.
 */
import { getRuntime } from './decomp-globals';
import { makeStateProxy } from './state-proxy';

export { makeStateProxy };

export function runtimeProxy<T extends object = Record<string | number, unknown>>(prop: string): T {
  return makeStateProxy<T>(() => getRuntime(), prop);
}
