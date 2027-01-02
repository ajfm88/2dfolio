import type { GameButton } from '../core';
import { joyIgnored } from './joy_ignore';

const keys: Record<GameButton, boolean> = {
  up: false, down: false, left: false, right: false,
  a: false, b: false, start: false, select: false,
};

const justPressed: Record<GameButton, boolean> = { ...keys };
const prevKeys: Record<GameButton, boolean> = { ...keys };

const keyMap: Record<string, GameButton> = {
  'ArrowUp': 'up', 'ArrowDown': 'down', 'ArrowLeft': 'left', 'ArrowRight': 'right',
  'w': 'up', 's': 'down', 'a': 'left', 'd': 'right',
  'x': 'a', 'z': 'b', 'Enter': 'start', 'Shift': 'select', // the user's choice (DECISIONS #71)
};

window.addEventListener('keydown', (e) => {
  const btn = keyMap[e.key];
  if (btn) { keys[btn] = true; e.preventDefault(); }
});

window.addEventListener('keyup', (e) => {
  const btn = keyMap[e.key];
  if (btn) { keys[btn] = false; e.preventDefault(); }
});

// Losing focus swallows the keyup events. The game keeps running in the
// background (main.ts), so a held key would stay "held" — release everything.
window.addEventListener('blur', () => {
  for (const k of Object.keys(keys) as GameButton[]) keys[k] = false;
});

export function updateInput(): void {
  for (const k of Object.keys(keys) as GameButton[]) {
    justPressed[k] = keys[k] && !prevKeys[k];
    prevKeys[k] = keys[k];
  }
}

// wJoyIgnore (joy_ignore.ts) masks every read, as _Joypad masks hJoyHeld and hJoyPressed.
export function isHeld(button: GameButton): boolean {
  if (forcedBikeDown) return button === 'down';
  return keys[button] && !joyIgnored(button);
}

export function isPressed(button: GameButton): boolean {
  return justPressed[button] && !joyIgnored(button);
}

/** pret's PAD_* bits (constants/hardware.inc): the layout of hJoyInput, hJoyHeld and hJoyPressed. */
export const PAD: Readonly<Record<GameButton, number>> = {
  a: 0x01, b: 0x02, select: 0x04, start: 0x08, right: 0x10, left: 0x20, up: 0x40, down: 0x80,
};

/** hJoyHeld as _Joypad leaves it (engine/joypad.asm): every button down at this frame's read, wJoyIgnore masked out.
 *  _Joypad's soft reset (A, B, SELECT and START without UP) is not modelled anywhere yet (findings backlog). */
export function joyHeld(): number {
  let held = 0;
  for (const button of Object.keys(PAD) as GameButton[]) if (isHeld(button)) held |= PAD[button];
  return held;
}

// The overworld reads the joypad once per standing pass (JoypadOverworld → Joypad, every
// two frames, and not mid-step): a button counts as pressed when it is down at a read and
// wasn't at the one before. Menus and text boxes read it every frame.
const lastRead: Record<GameButton, boolean> = { ...keys };
const readPressed: Record<GameButton, boolean> = { ...keys };
let forcedBikeDown = false;
// hJoyHeld as the last joypad read left it. Mid-step the overworld doesn't read the joypad, so
// DoBikeSpeedup sees the same byte for the whole step (home/overworld.asm:45-53).
let heldAtRead = 0;

/** The overworld's joypad read (a standing pass). The edge is raw (hJoyLast); the mask
 *  applies to what the read reports. */
export function readJoypad(masked = false): void {
  forcedBikeDown = false;
  for (const k of Object.keys(keys) as GameButton[]) {
    // `masked`: the read happens under the ledge's simulated presses (wJoyIgnore set), so
    // nothing counts as pressed but hJoyLast still advances
    readPressed[k] = !masked && keys[k] && !lastRead[k] && !joyIgnored(k);
    lastRead[k] = keys[k];
  }
  heldAtRead = joyHeld();
}

/** ForceBikeDown overwrites hJoyHeld after Joypad; hJoyPressed remains the real input edge. */
export function forceJoypadDownIfIdle(): boolean {
  const steeringAndAction = PAD.up | PAD.down | PAD.left | PAD.right | PAD.a | PAD.b;
  if ((joyHeld() & steeringAndAction) !== 0) return false;
  forcedBikeDown = true;
  heldAtRead = PAD.down;
  return true;
}

/** A frame where something else read the joypad (a menu, a text box). */
export function syncJoypadRead(): void {
  for (const k of Object.keys(keys) as GameButton[]) {
    lastRead[k] = keys[k];
    readPressed[k] = false;
  }
  heldAtRead = joyHeld();
}

/** hJoyHeld as the last joypad read left it (overworld, menu or text box), for code that runs mid-step. */
export function joyHeldAtRead(): number {
  return heldAtRead;
}

/** DiscardButtonPresses: zero hJoyHeld/hJoyPressed/hJoyReleased without changing hJoyLast. */
export function discardButtonPresses(): void {
  heldAtRead = 0;
  for (const k of Object.keys(readPressed) as GameButton[]) readPressed[k] = false;
}

/** `xor a` / `ldh [hJoyHeld], a` alone, as the trainer and trigger squares run it: hJoyPressed stays. */
export function clearHeldButtons(): void {
  heldAtRead = 0;
}

/** Pressed at the overworld's last joypad read (use in the pass logic). */
export function isPassPressed(button: GameButton): boolean {
  return readPressed[button];
}

/** Set a button state programmatically (used by touch controls). */
export function setKey(button: GameButton, pressed: boolean): void {
  keys[button] = pressed;
}
