/**
 * state-proxy.ts — generic lazy proxy over `getter()[prop]`.
 *
 * ZERO imports (usable by the anti-cycle modules such as sprite.ts).
 * Used for the "globals 1:1" exports (gTasks, gSprites, gPaletteFade…): access
 * forwards to the runtime state AT THE MOMENT of access, never at the module's
 * eval (→ zero boot-order/TDZ problems).
 *
 * Known limit: the Proxy is NOT the target object (identity differs, no direct
 * passing to APIs that require a real TypedArray). For those cases, go through
 * the runtime directly.
 */
export function makeStateProxy<T extends object = Record<string | number, unknown>>(
  getter: () => unknown, prop: string,
): T {
  const target = ((): unknown => {
    const rt = getter() as Record<string, unknown> | null | undefined;
    return rt ? rt[prop] : undefined;
  });
  return new Proxy({} as T, {
    get(_, p) {
      const o = target() as Record<PropertyKey, unknown>;
      if (!o) return undefined;
      const v = o[p as PropertyKey];
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(o) : v;
    },
    set(_, p, v) {
      const o = target() as Record<PropertyKey, unknown>;
      if (!o) return false;
      o[p as PropertyKey] = v;
      return true;
    },
    has(_, p) {
      const o = target() as object;
      return !!o && (p in o);
    },
    deleteProperty(_, p) {
      const o = target() as Record<PropertyKey, unknown>;
      if (!o) return false;
      delete o[p as PropertyKey];
      return true;
    },
    ownKeys() {
      const o = target() as object;
      return o ? Reflect.ownKeys(o) : [];
    },
    getOwnPropertyDescriptor(_, p) {
      const o = target() as object;
      const d = o ? Object.getOwnPropertyDescriptor(o, p) : undefined;
      if (d) d.configurable = true;
      return d;
    },
  });
}
