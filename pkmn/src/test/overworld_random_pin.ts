// Test seam (DECISIONS #91): pin the overworld's Random to one byte, the way the old tests pinned Math.random.
// setup.ts unpins after every test.
import { currentOverworldRandom, installOverworldRandom, type OverworldRandomOwner } from '../overworld/overworld_random';

let saved: OverworldRandomOwner | undefined;

/** Every Random returns `byte`, and hRandomAdd = hRandomSub = `byte` (so the encounter reads it for both). */
export function pinOverworldRandom(byte: number): void {
  saved ??= currentOverworldRandom();
  const value = byte & 0xff;
  installOverworldRandom({ hRandomAdd: value, hRandomSub: value, carry: 0, random: () => value });
}

/** Return exactly the supplied bytes in order; a surplus fishing Random is an error. */
export function pinOverworldRandomSequence(bytes: readonly number[]): { draws(): number } {
  saved ??= currentOverworldRandom();
  let index = 0, value = 0;
  const sequence = bytes.map(byte => byte & 0xff);
  installOverworldRandom({
    get hRandomAdd() { return value; },
    get hRandomSub() { return value; },
    get carry(): 0 | 1 { return 0; },
    random: () => {
      const next = sequence[index++];
      if (next === undefined) throw new Error(`unexpected overworld Random draw ${index}`);
      value = next;
      return value;
    },
  });
  return { draws: () => index };
}

export function unpinOverworldRandom(): void {
  if (saved) installOverworldRandom(saved);
  saved = undefined;
}
