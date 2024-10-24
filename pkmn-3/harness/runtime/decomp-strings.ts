/**
 * decomp-strings.ts (formerly src/engine/ui/gba-strings.ts, unification batch 19)
 * ----------------------------------------------------------------------
 * HARNESS LOADER (no .c counterpart: the decomp's strings.c = the DEFINITIONS,
 * here extracted as data in /decomp/em/strings.json; this module = the fetch + getString).
 * Global strings used by the auto-generated callbacks of the main menu / Birch
 * speech / etc. The callbacks reference `gText_XXX` as global variables.
 *
 * 1:1 GBA ABSOLUTE, ZERO HARDCODE:
 * The values come from `/decomp/em/strings.json` (= extracted from decomp
 * `src/strings.c` + `data/text/*.inc` by scripts/extract-strings.mjs).
 * `initStringsFromDecomp()` must be called at boot BEFORE any Task that
 * references `gText_*` (= the asset preload chain in GameScene.bootIntro).
 *
 * The values hardcoded before this session were WRONG (e.g. "OPTION" instead of
 * "OPTIONS", "STU" instead of "STEF" for the default names, Birch speech
 * truncated/divergent vs the real FR game).
 */

/** Runtime map filled by initStringsFromDecomp(). Empty until the fetch
 *  has happened. The auto-gen callbacks access it via globalThis (= populated
 *  at the moment the map fills). */
const strings: Record<string, string> = {};

/** Loads all strings from the extracted decomp. Call at boot. */
export async function initStringsFromDecomp(): Promise<void> {
  const resp = await fetch('/decomp/em/strings.json');
  if (!resp.ok) {
    console.error('[decomp-strings] failed to fetch /decomp/em/strings.json:', resp.status);
    return;
  }
  const data = await resp.json() as Record<string, string>;
  let count = 0;
  for (const [key, value] of Object.entries(data)) {
    strings[key] = value;
    (globalThis as Record<string, unknown>)[key] = value;
    count++;
  }
  console.log(`[decomp-strings] loaded ${count} strings from /decomp/em/strings.json`);
}

/** Lookup helper for TS code that would like to access explicitly. */
export function getString(key: string): string {
  return strings[key] ?? `[MISSING:${key}]`;
}

/** All the strings in memory (read-only). */
export function getAllStrings(): Readonly<Record<string, string>> {
  return strings;
}
