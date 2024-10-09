/**
 * Multi-instance audio arbiter (harness, dev only).
 *
 * "2 BGM" bug (user 2026-07-10): TWO instances of the game open at the same
 * time (the Claude app's Browser pane + the user's Chrome tab) each played
 * their own music — the background tab keeps sounding BY CHOICE
 * (main.ts: visibilitychange pause removed on request).
 *
 * Policy: the LAST instance that (re)took focus keeps the sound; the
 * others cut their output stage (setArbiterMuted, audio-context.ts).
 * A single instance is never muted, and a background instance keeps
 * sounding AS LONG AS NO other one claims focus.
 *
 * Transport: import.meta.hot (Vite HMR WebSocket) relayed by the server to ALL
 * clients (vite.config.ts "m4a:audio-focus") — BroadcastChannel does not cross
 * two different browsers. No-op in prod build (import.meta.hot absent).
 */

import { setArbiterMuted } from './audio-context';
import { logAudio } from './audio-log';

const MY_ID = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
let _lastClaimAt = 0;
let _muted = false;

// ?mute=1: instance muted at boot, and ONLY a real human interaction
// (pointerdown/keydown) makes it audible — not programmatic focus. Set
// by Claude on the app's Browser pane: its permissive autoplay policy made it
// sound at the user's on every verification reload.
const START_MUTED = new URLSearchParams(window.location.search).has('mute');

function setMuted(muted: boolean, why: string): void {
  if (muted === _muted) return;
  _muted = muted;
  setArbiterMuted(muted);
  logAudio(muted ? 'arbiter → MUTED' : 'arbiter → audible', why);
  console.log(`[m4a-arbiter] ${muted ? 'muted' : 'audible'} (${why})`);
}

/** State readable by the audio devtool. */
export function isArbiterMuted(): boolean {
  return _muted;
}

/** Rescue (devtool "unmute"): gets the sound back no matter what. */
export function forceClaimFocus(): void {
  logAudio('forced unmute (devtool)');
  claimFocus();
}

/** Mutes this instance (devtool — counterpart of forceClaimFocus). */
export function forceMute(): void {
  setMuted(true, 'forced mute (devtool)');
}

function claimFocus(ev?: Event): void {
  // 🩸 SYNTHETIC events (dispatchEvent from the pane's probes/tests)
  // must NEVER claim: a simulated keydown in the ?mute=1 pane was stealing
  // the sound from the user's tab in the middle of a test.
  if (ev && !ev.isTrusted) return;
  _lastClaimAt = Date.now();
  setMuted(false, 'focus on this instance');
  import.meta.hot?.send('m4a:audio-focus', { id: MY_ID, at: _lastClaimAt });
}

/** To be called once at harness boot (main.ts). */
export function installAudioArbiter(): void {
  if (START_MUTED) setMuted(true, 'boot ?mute=1');
  if (!import.meta.hot) return;
  import.meta.hot.on('m4a:audio-focus', (data: unknown) => {
    const { id, at } = data as { id?: string; at?: number };
    if (!id || id === MY_ID) return;
    logAudio('claim received', `instance ${id}${(at ?? 0) >= _lastClaimAt ? ' (newer → I go quiet)' : ' (older, ignored)'}`);
    if ((at ?? 0) >= _lastClaimAt) setMuted(true, 'another game instance is active');
  });
  // capture:true: the Phaser canvas may stopPropagation — we want to see EVERY
  // real gesture before it does.
  window.addEventListener('pointerdown', claimFocus, { capture: true });
  window.addEventListener('keydown', claimFocus, { capture: true });
  if (!START_MUTED) {
    window.addEventListener('focus', claimFocus);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && document.hasFocus()) claimFocus();
    });
    if (document.visibilityState === 'visible' && document.hasFocus()) claimFocus();
  }
}
