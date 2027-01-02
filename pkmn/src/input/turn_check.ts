// HandleMenuInput .keyPressed zeroes wCheckFor180DegreeTurn (home/window.asm:48-50): any key a menu reads. The byte itself lives in
// the player's walk (overworld/walk_pace.ts), which takes this clear on its next pass; only a pass with nothing pressed sets the
// byte again (home/overworld.asm:131-132). So a direction held as a menu or a battle hands back control walks without turning first.
// Pure: no window, so the menus can call it in tests.

let cleared = false;

/** A menu that goes through HandleMenuInput has read a key. */
export function clearCheckFor180DegreeTurn(): void { cleared = true; }

/** The player's next pass: whether a menu has cleared the byte since the last one. */
export function takeTurnCheckClear(): boolean {
  const was = cleared;
  cleared = false;
  return was;
}
