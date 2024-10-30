/**
 * input-handler.ts — shared keyboard handler for all runtime scenes.
 *
 * Why this module:
 *   3 scenes (GameScene + BirchRuntimeScene + OverworldScene) each had
 *   their own `private heldKeys = 0` + `installKeyHandlers()` +
 *   `pollInput()` that copied into `rt.gMain.heldKeys`. That was duplication.
 *   This 1:1 decomp factoring uses `rt.gMain.heldKeys` directly as the
 *   canonical state (= matching the Main struct of the decomp `src/main.c`).
 *
 * Architecture:
 *   - `installInputHandlers(scene, rt)` → installs window keydown/keyup that
 *     write directly into `rt.gMain.heldKeys`. Automatic cleanup on the scene
 *     SHUTDOWN.
 *   - `setHeldKeysOverride(rt, mask)` → used by `dev.skipUntil` to simulate
 *     input. Override until `clearHeldKeysOverride(rt)`.
 *   - When an override is active, the keyboard handler is ignored.
 *
 * NB: the ESC handler stays scene-specific (= each scene handles its own ESC).
 */
import Phaser from 'phaser';
import type { DecompRuntime } from './decomp-runtime';
import { bindingKeyFromEvent, keyToGbaMask } from '../util/key-bindings';

/** Override flag stored per rt (= allows several runtimes in parallel,
 *  in theory). In practice 1 runtime at a time. */
const _overrideMasks = new WeakMap<DecompRuntime, number | null>();

/** Forces `rt.gMain.heldKeys = mask` on the next frame. If null, normal
 *  keyboard input resumes. Used by `dev.skipUntil` to simulate input. */
export function setHeldKeysOverride(rt: DecompRuntime, mask: number | null): void {
  _overrideMasks.set(rt, mask);
  if (mask !== null) {
    rt.gMain.heldKeys = mask;
  }
}

export function clearHeldKeysOverride(rt: DecompRuntime): void {
  _overrideMasks.set(rt, null);
}

/** Installs the keydown/keyup handlers for the given scene + runtime.
 *  Automatic cleanup on SHUTDOWN.
 *
 *  Mechanism:
 *  - keydown → rt.gMain.heldKeys |= mask
 *  - keyup   → rt.gMain.heldKeys &= ~mask
 *  - If an override is active (= dev.skipUntil), the keyboard is ignored.
 *
 *  Focus: the canvas is focused at boot so that it captures native keyboard
 *  input. Listeners on the window so that it works whatever the target. */
export function installInputHandlers(scene: Phaser.Scene, rt: DecompRuntime): void {
  const canvas = scene.game.canvas;
  canvas.tabIndex = 0;
  canvas.style.outline = 'none';
  setTimeout(() => canvas.focus(), 0);

  const isOverridden = (): boolean => {
    const m = _overrideMasks.get(rt);
    return m !== undefined && m !== null;
  };

  const keydownHandler = (e: KeyboardEvent): void => {
    if (isOverridden()) return;
    const mask = keyToGbaMask(bindingKeyFromEvent(e));
    if (mask) {
      rt.gMain.heldKeys |= mask;
      if (document.activeElement === canvas) e.preventDefault();
    }
  };

  const keyupHandler = (e: KeyboardEvent): void => {
    if (isOverridden()) return;
    const mask = keyToGbaMask(bindingKeyFromEvent(e));
    if (mask) {
      rt.gMain.heldKeys &= ~mask;
      if (document.activeElement === canvas) e.preventDefault();
    }
  };

  window.addEventListener('keydown', keydownHandler);
  window.addEventListener('keyup', keyupHandler);

  // Re-lock the keyboard focus on the canvas as soon as it is clicked. Without this, the
  // canvas is focused ONLY ONCE at boot (focus() above); clicking a DOM element outside the
  // canvas (volume slider, topbar button) steals its focus and it NEVER takes it back → the
  // arrow keys go to the slider / scroll the page (preventDefault gated on
  // activeElement===canvas) instead of going to the game.
  // Phaser preventDefault's the pointerdown (windowEvents:false) → the native focus on click
  // does not happen on its own, so we force it here.
  const refocusHandler = (): void => { canvas.focus(); };
  canvas.addEventListener('mousedown', refocusHandler);
  canvas.addEventListener('touchstart', refocusHandler, { passive: true });

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    window.removeEventListener('keydown', keydownHandler);
    window.removeEventListener('keyup', keyupHandler);
    canvas.removeEventListener('mousedown', refocusHandler);
    canvas.removeEventListener('touchstart', refocusHandler);
  });
}
