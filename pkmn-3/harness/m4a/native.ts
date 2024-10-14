/**
 * harness/m4a/native.ts — bridge from the NATIVE m4a sound engine (1:1, certified
 * sample-exact vs mGBA) to WebAudio.
 *
 * Model: the ENGINE lives on the main thread (src/m4a.ts + src/m4a_1.ts —
 * the game's calls m4aSongNumStart/PlaySE/… stay synchronous, like the GBA CPU's
 * calls); the worklet (public/m4a-native-processor.js) only renders. Cadence is
 * driven by CONSUMPTION: the worklet asks ({t:'need'}) → produceFrames() runs
 * m4aSoundVSync()+m4aSoundMain() per frame (main.c's real order:
 * VCountIntr→VSync then VBlankIntr→SoundMain) and posts the written pcmBuffer
 * slice + the PSG register snapshot. Like the GBA VBlank interrupt, this cadence
 * does NOT depend on rAF (hidden tab: the music keeps playing).
 *
 * Data: public/decomp/em/m4a/sound-data.bin — a blob BYTE-EXACT to the ROM
 * (generated from the sources by scripts/m4a-data/build-sound-region.cjs), placed
 * at SOUND_RAM_SIZE with address translation (setSoundMemoryTranslate, certified
 * by run-trace-ts --blob).
 *
 * PSG triggers: CgbSound writes NRx4|0x80 (hardware retrigger); after each
 * snapshot we CONSUME bit 7 (write-once, see processor).
 */
import {
  gSoundIoRam,
  m4aSoundVSync,
  setSoundMemory,
  setSoundMemoryTranslate,
} from '../../src/m4a_1';
import { gMPlayInfo_BGM, gMPlayInfo_SE1, gMPlayInfo_SE2, gSoundInfo, m4aSoundInit, m4aSoundMain, setGVoicegroup000, SOUND_RAM_SIZE } from '../../src/m4a';
import { setGPcmDmaCounter } from '../../src/main';
import { setGSongTable } from '../../src/song_table';
import { PCM_DMA_BUF_SIZE } from '../../include/gba/m4a_internal';
import { getAudioContext, getNativeOut } from './audio-context';
import { logAudio } from './audio-log';

/** Engine mode: NATIVE (the only one). legacy spessasynth dissolved (2026-07-11) —
 *  flag kept at `true` for the remaining signatures/imports. */
export const M4A_NATIVE = true;

const BLOB_URL = '/decomp/em/m4a/sound-data.bin';
const INDEX_URL = '/decomp/em/m4a/sound-data.json';
// ⚠️ public/ file served statically: WITHOUT cache-bust, the browser can
// keep a STALE processor across edits (paid for: ghost behaviours on the user's
// side while the pane tests the fresh version).
const PROCESSOR_URL = `/m4a-native-processor.js?v=${encodeURIComponent(import.meta.env?.DEV ? Date.now() : '1')}`;

const REG_BASE = 0x60; // snapshot gSoundIoRam[0x60..0xB0) (NRxx + bias + WAVE_RAM)
const REG_LEN = 0x50;
// NR14/NR24/NR34/NR44: bit 7 = one-shot trigger, consumed after the snapshot.
const TRIGGER_REGS = [0x65, 0x6d, 0x75, 0x7d];

interface SoundDataIndex {
  base: number;
  size: number;
  gSongTable: number;
  voicegroup000: number;
  labels: Record<string, number>;
}

// SINGLETON state on globalThis: the module can be evaluated twice
// (dynamic import from main.ts + static graph, and HMR) — two instances
// would create TWO worklets consuming the same engine (×2 cadence, paid for
// in the wiring: wr advanced at 90 fps instead of 59.7).
interface M4aNativeState {
  ready: Promise<boolean> | null;
  node: AudioWorkletNode | null;
  producing: boolean;
  starting: boolean;
  fallbackClock: number | null;
  fallbackDriving: boolean;
  lastAliveAt: number; // last heartbeat from the processor (performance.now)
  framesProduced: number; // GBA frames produced — a dump where it no longer advances = dead pump
  pumpErrors: number; // produceFrames exceptions (repeated = corrupted engine)
  lastPumpError: string;
  lastPostedProduceAt: number; // last production POSTED to the worklet (performance.now)
}
const _state: M4aNativeState = ((globalThis as Record<string, unknown>).__m4aNativeState ??= {
  ready: null,
  node: null,
  producing: false,
  starting: false,
  fallbackClock: null,
  fallbackDriving: false,
  lastAliveAt: 0,
  framesProduced: 0,
  pumpErrors: 0,
  lastPumpError: '',
  lastPostedProduceAt: 0,
}) as M4aNativeState;

/** Loads the data blob + initializes the engine (m4aSoundInit). Idempotent.
 *  Resolves false (with a loud console error) if the blob is missing. */
export function initM4aNative(): Promise<boolean> {
  _state.ready ??= (async () => {
    const [binRes, idxRes] = await Promise.all([fetch(BLOB_URL), fetch(INDEX_URL)]);
    if (!binRes.ok || !idxRes.ok) {
      console.error(`[m4a-native] sound-data not found (${binRes.status}/${idxRes.status}) — regenerate: node scripts/m4a-data/build-sound-region.cjs --emit`);
      return false;
    }
    const blob = new Uint8Array(await binRes.arrayBuffer());
    const index = (await idxRes.json()) as SoundDataIndex;

    const mem = new Uint8Array(SOUND_RAM_SIZE + blob.length);
    mem.set(blob, SOUND_RAM_SIZE);
    setSoundMemory(mem);
    setSoundMemoryTranslate(index.base - SOUND_RAM_SIZE);
    setGSongTable(index.gSongTable);
    setGVoicegroup000(index.voicegroup000);
    // gCryTable/gCryTable_Reverse (sound.c:28-29 extern) — deferred import
    // so as not to pull sound.ts (and its game sub-graph) into this module.
    const { setGCryTables } = await import('../../src/sound');
    setGCryTables(index.labels.gCryTable, index.labels.gCryTable_Reverse);
    m4aSoundInit();
    installFallbackClock(); // the engine runs from init on, audio allowed or not
    logAudio('engine initialized', `blob ${blob.length} B`);
    console.log(`[m4a-native] engine initialized — blob ${blob.length} bytes @0x${index.base.toString(16)} (byte-exact ROM)`);
    return true;
  })();
  return _state.ready;
}

/** Mounts the worklet and wires its output into the harness audio graph
 *  (masterGain → limiter → arbiter). Idempotent. */
export async function startM4aNativeAudio(): Promise<void> {
  if (_state.node || _state.starting) return;
  _state.starting = true;
  const ok = await initM4aNative();
  if (!ok) { _state.starting = false; return; }
  const ctx = getAudioContext();
  await ctx.audioWorklet.addModule(PROCESSOR_URL);
  if (_state.node) return; // race between two calls
  const _node = new AudioWorkletNode(ctx, 'm4a-native', {
    numberOfInputs: 0,
    numberOfOutputs: 1,
    outputChannelCount: [2],
  });
  _state.node = _node;
  _state.lastAliveAt = performance.now(); // benefit of the doubt until the 1st heartbeat
  let _lastRd = -1;
  _node.port.onmessage = (e: MessageEvent) => {
    const m = e.data as { t: string; n?: number; msg?: string; rd?: number; wr?: number };
    if (m.t === 'alive') {
      // Alive = it CONSUMES (rd advances) or its ring is empty (nothing to
      // consume — not its fault). A processor whose processInner crashes in a
      // loop has a heartbeat that keeps beating but a FROZEN rd with stock → it
      // is SICK: we do not refresh lastAliveAt, the fallback clock takes the
      // engine back within ≤ 1 s (🩸 2nd blast-gate: the v1 shielding believed
      // « process called » = « healthy »).
      const rd = m.rd ?? -1;
      const wr = m.wr ?? -1;
      if (rd !== _lastRd || rd === wr) {
        _lastRd = rd;
        _state.lastAliveAt = performance.now();
      }
      return;
    }
    if (m.t === 'error') {
      logAudio('processor ERROR', (m.msg ?? '').slice(0, 200));
      console.error('[m4a-native] processor:', m.msg);
      return;
    }
    if (m.t === 'stats') {
      (globalThis as Record<string, unknown>).__m4aStats = m;
      return;
    }
    if (m.t === 'need') {
      _state.lastAliveAt = performance.now();
      (globalThis as { __m4aNeedCount?: number }).__m4aNeedCount =
        ((globalThis as { __m4aNeedCount?: number }).__m4aNeedCount ?? 0) + 1;
      produceFrames(Math.min(m.n ?? 8, 32));
    }
  };
  _node.onprocessorerror = (e) => console.error('[m4a-native] processor error', e);
  // DIRECT output (volume → arbiter → destination): not the shim stage
  // (double lowpass + WebAudio reverb) — the 1:1 engine already does all of that.
  _node.connect(getNativeOut());

  // Autoplay policy: the context can be born SUSPENDED (reload without media
  // engagement — paid for: permanent silence for the user, « clicking again does
  // nothing »). The resume used to live in m4aPrime(), a path of the SHIM that the
  // native dispatch no longer goes through → we resume here on every human gesture.
  const resumeOnGesture = (): void => {
    if (ctx.state === 'suspended') {
      logAudio('ctx.resume() attempted (gesture)');
      ctx.resume().catch((e) => console.error('[m4a-native] resume', e));
    }
  };
  // capture:true: see the gesture BEFORE any stopPropagation on the canvas.
  window.addEventListener('pointerdown', resumeOnGesture, { capture: true });
  window.addEventListener('keydown', resumeOnGesture, { capture: true });
  resumeOnGesture();
  ctx.addEventListener('statechange', () => logAudio(`ctx → ${ctx.state}`));
  logAudio('worklet mounted', `ctx=${ctx.state} sampleRate=${ctx.sampleRate}`);
  produceFrames(8); // pre-fill (~134 ms)
}

/** Produces n GBA frames: engine + written PCM slice (formula certified by
 *  oracle B) + PSG register snapshot. */
function produceFrames(n: number, post: boolean = true): void {
  if (_state.producing) return; // re-entrance (need during produce)
  if (post && !_state.node) return;
  _state.producing = true;
  try {
    produceFramesInner(n, post);
  } catch (e) {
    // 🩸 paid for (user dump « total silence, journal EMPTY »): an engine failure
    // repeated on each need only lived in the F12 console — the audio.status dump
    // journal must carry it, with the faulty line, otherwise the diagnosis is blind.
    _state.pumpErrors = (_state.pumpErrors ?? 0) + 1;
    if (_state.pumpErrors === 1 || _state.pumpErrors % 600 === 0) {
      const at = e instanceof Error ? (e.stack ?? '').split('\n')[1]?.trim() : '';
      _state.lastPumpError = `${e instanceof Error ? e.message : String(e)}${at ? ` @ ${at}` : ''}`;
      logAudio(`PUMP FAILURE ×${_state.pumpErrors}`, _state.lastPumpError.slice(0, 220));
    }
    console.error('[m4a-native] produceFrames', e);
  } finally {
    _state.producing = false;
  }
}

function produceFramesInner(n: number, post: boolean): void {
  {
    const spv = gSoundInfo.pcmSamplesPerVBlank;
    const period = gSoundInfo.pcmDmaPeriod;
    const pcm = new Int8Array(n * spv * 2);
    const regs = new Uint8Array(n * REG_LEN);
    for (let f = 0; f < n; f++) {
      m4aSoundVSync();
      // 1:1 main.c:353 (VBlankIntr): gPcmDmaCounter copied BEFORE m4aSoundMain
      // — read by BufferCryWaveformSegment (the Pokédex cry screen).
      setGPcmDmaCounter(gSoundInfo.pcmDmaCounter);
      m4aSoundMain();
      const dc = gSoundInfo.pcmDmaCounter;
      const cur = dc - 1 > 0 ? spv * (period - (dc - 1)) : 0;
      for (let i = 0; i < spv; i++) {
        pcm[f * spv * 2 + i] = gSoundInfo.pcmBuffer[cur + i]; // R
        pcm[f * spv * 2 + spv + i] = gSoundInfo.pcmBuffer[cur + i + PCM_DMA_BUF_SIZE]; // L
      }
      regs.set(gSoundIoRam.subarray(REG_BASE, REG_BASE + REG_LEN), f * REG_LEN);
      for (const r of TRIGGER_REGS) gSoundIoRam[r] &= 0x7f; // trigger consumed
      _state.framesProduced = (_state.framesProduced ?? 0) + 1;
    }
    if (post) {
      _state.node!.port.postMessage({ t: 'frames', n, pcm: pcm.buffer, regs: regs.buffer }, [pcm.buffer, regs.buffer]);
      _state.lastPostedProduceAt = performance.now();
    }
  }
}

/** Fallback clock — 1:1 GBA semantics: the driver runs on VBlank, ALWAYS,
 *  whether the sound comes out or not. Without it, a suspended AudioContext
 *  (autoplay without a gesture) froze the WHOLE ENGINE: MUS_TITLE stayed at
 *  « 0 tracks » → the title's demo-loop (status & 0xFFFF == 0) rebooted the
 *  intro instantly, and WaitFanfare/IsSEPlaying froze (🩸 paid for: « it reboots
 *  without input, it holds with it »). Produces at 59.7275 Hz via a real-time
 *  accumulator, WITHOUT posting to the worklet (the ring stays empty: on resume,
 *  the sound restarts fresh, with no accumulated latency). */
function installFallbackClock(): void {
  if (_state.fallbackClock) return;
  let last = performance.now();
  let acc = 0;
  _state.fallbackClock = window.setInterval(() => {
    const now = performance.now();
    const ctx = _state.node?.context as AudioContext | undefined;
    // Audio is only clocked if the ctx runs AND the processor shows signs of
    // life (heartbeat ~10 Hz): a dead processor with a ctx « running » froze
    // everything (🩸 « endless silence, title 1 frame »).
    // 🩸 3rd blast-gate (user dump: bgm st=0 STRICT frozen, journal empty): the
    // heartbeat « ring empty = alive » lied when the PUMP stopped posting
    // (need silent or exception) → the invariant is now the POSTED PRODUCTION:
    // without a post for >1 s, the fallback takes over, whatever happens.
    const workletAlive = now - _state.lastAliveAt < 1000;
    const pumpFlows = now - (_state.lastPostedProduceAt ?? 0) < 1000;
    const audioDrives = !!ctx && ctx.state === 'running' && workletAlive && pumpFlows;
    _state.fallbackDriving = !audioDrives;
    if (audioDrives) {
      last = now;
      acc = 0;
      return; // the worklet sets the cadence (need-driven)
    }
    acc += (now - last) * (59.7275 / 1000);
    last = now;
    const frames = Math.floor(acc);
    if (frames > 0) {
      acc -= frames;
      produceFrames(Math.min(frames, 8), false);
    }
  }, 16);
}

/** Empties the worklet's ring (hard transitions such as a game reset). */
export function resetM4aNativeAudio(): void {
  _state.node?.port.postMessage({ t: 'reset' });
}

/** Guided listening test (user console): plays each family of sounds spaced out,
 *  logs what SHOULD be heard — lets you locate a silent family. */
function m4aTest(): void {
  const g = globalThis as unknown as Record<string, ((...a: number[]) => void) | undefined>;
  const step = (ms: number, label: string, fn: () => void): void => {
    setTimeout(() => { console.log(`[m4a-test] 🔊 ${label}`); fn(); }, ms);
  };
  console.log('[m4a-test] 20 s sequence — tell me what you hear / what is missing:');
  step(0, '1. MUS_TITLE (title music, DirectSound)', () => g.__soundPlayBGM?.(413));
  step(5000, '2. SE_INTRO_BLAST (Rayquaza laser, PSG square+noise)', () => g.__soundPlaySE?.(103));
  step(8000, '3. se_select (menu beep, PSG)', () => g.__soundPlaySE?.(5));
  step(10000, '4. Bulbasaur cry (compressed DirectSound)', () => g.__soundPlayCryInternal?.(1, 0, 120, 10, 0));
  step(13000, '5. Level-up fanfare (BGM pause + resume)', () => g.__soundPlayFanfare?.(367));
  step(19000, '6. Back to MUS_TITLE', () => g.__soundPlayBGM?.(413));
}

// Dev probes (read-only).
(globalThis as Record<string, unknown>).__m4aTest = m4aTest;
(globalThis as Record<string, unknown>).__m4aNative = {
  init: initM4aNative,
  start: startM4aNativeAudio,
  reset: resetM4aNativeAudio,
  info: () => gSoundInfo,
  bgm: () => gMPlayInfo_BGM,
  se1: () => gMPlayInfo_SE1,
  se2: () => gMPlayInfo_SE2,
  node: () => _state.node,
  stats: () => { _state.node?.port.postMessage({ t: 'stats' }); },
  psgGain: (v: number) => { _state.node?.port.postMessage({ t: 'psgGain', v }); },
};
