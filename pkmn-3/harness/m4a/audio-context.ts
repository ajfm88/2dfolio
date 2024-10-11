/**
 * Shared singleton AudioContext for the whole M4A engine.
 *
 * Web Audio forbids creating/resuming an AudioContext without a user gesture
 * (autoplay policy). Our BootScene calls `primeAudio()` on the first click
 * — we hook `getAudioContext()` on that primer.
 */

let _ctx: AudioContext | null = null;
let _masterGain: GainNode | null = null;
let _reverbNode: { dry: GainNode; wet: GainNode; delay: DelayNode; feedback: GainNode } | null = null;
// Multi-instance arbitration gain (audio-arbiter.ts): last stage before
// destination, cut when ANOTHER instance of the game has taken focus.
let _arbiterGain: GainNode | null = null;
let _arbiterMuted = false;
// NATIVE engine output: dedicated gain → arbiterGain, WITHOUT going through the
// shim stage (dacFilter ×2 + WebAudio reverb + limiter) — the 1:1 engine already does
// DAC (ZOH 13379 Hz), reverb (SoundMainRAM) and saturation (hardware clip
// ±0x200 in the processor). 🩸 learned the hard way: double reverb + double lowpass.
let _nativeOut: GainNode | null = null;
let _masterVolume = 1.0;

/** Initializes (or returns) the AudioContext singleton. To call after a user gesture. */
export function getAudioContext(): AudioContext {
  if (_ctx) {
    if (_ctx.state === 'suspended') void _ctx.resume();
    return _ctx;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Ctor: typeof AudioContext = (window.AudioContext || (window as any).webkitAudioContext);
  if (!Ctor) throw new Error('Web Audio API not supported in this browser');
  _ctx = new Ctor();
  _masterGain = _ctx.createGain();
  _masterGain.gain.value = 1.0;

  // GBA DAC simulation 1:1 hardware:
  //   SOUND_MODE_FREQ_13379 = 13,379 Hz (default GBA mixer rate)
  //   Nyquist = 13 379 / 2 ≈ 6 690 Hz
  //     → anything above ~6.7 kHz is aliased/filtered by the DAC.
  // Our Web Audio rate = 48,000 Hz (8x cleaner). To match the "vintage"
  // grain: double cascade of biquads at 6,500 Hz (= -12 dB/oct becomes
  // -24 dB/oct, closer to an analog brick-wall DAC).
  const dacFilter = _ctx.createBiquadFilter();
  dacFilter.type = 'lowpass';
  dacFilter.frequency.value = 6500;
  dacFilter.Q.value = 0.7071;             // Butterworth flat
  const dacFilter2 = _ctx.createBiquadFilter();
  dacFilter2.type = 'lowpass';
  dacFilter2.frequency.value = 6500;
  dacFilter2.Q.value = 0.7071;
  _masterGain.connect(dacFilter);
  dacFilter.connect(dacFilter2);

  // Reverb chain 1:1 decomp m4a_1.s SoundMainRAM_Reverb:
  //     simple delay of 1 frame (16.74ms at 59.7275Hz V-blank) + feedback gain (reverb/256)
  //     asm formula: output = (sample_now + sample_prev) × reverb >> 9
  //     = ~50% mix + ~25% effective gain
  // Routing: masterGain → dacFilter → dacFilter2 → [dry + (delay→feedback→delay)] → limiter → destination
  const dry = _ctx.createGain();
  const wet = _ctx.createGain();
  const delay = _ctx.createDelay(0.1);
  const feedback = _ctx.createGain();
  // Defaults: reverb level ~50 (typical Pokemon Emerald)
  delay.delayTime.value = 1 / 59.7275;  // exact GBA V-blank (cf. m4a.c:409)
  feedback.gain.value = 50 / 256;       // ~20% feedback
  wet.gain.value = 0.4;                  // wet/dry mix
  dry.gain.value = 1.0;

  // Master limiter (DynamicsCompressorNode): absorbs the combined SE + BGM peaks
  // which would otherwise clip at ±1.0 at the destination output → distortion heard as
  // "ticks". Strict limiter settings: high ratio, fast attack, high threshold.
  const limiter = _ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;     // dB: starts compressing above -3 dB
  limiter.knee.value = 0;           // dB: hard knee (= strict limiter behaviour)
  limiter.ratio.value = 20;         // 20:1 = near-limiter
  limiter.attack.value = 0.001;     // 1 ms: very fast to catch the transients
  limiter.release.value = 0.05;     // 50 ms: fast return so as not to squash the mix

  dacFilter2.connect(dry);
  dry.connect(limiter);
  dacFilter2.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);    // feedback loop
  delay.connect(wet);
  wet.connect(limiter);
  _arbiterGain = _ctx.createGain();
  _arbiterGain.gain.value = _arbiterMuted ? 0 : 1;
  limiter.connect(_arbiterGain);
  _arbiterGain.connect(_ctx.destination);

  _reverbNode = { dry, wet, delay, feedback };
  return _ctx;
}

/** Multi-instance arbitration mute/unmute (audio-arbiter.ts). Independent of the
 *   game's master volume; the state survives if the AudioContext doesn't exist yet. */
export function setArbiterMuted(muted: boolean): void {
  _arbiterMuted = muted;
  if (!_arbiterGain || !_ctx) return;
  // Short anti-click ramp.
  _arbiterGain.gain.cancelScheduledValues(_ctx.currentTime);
  _arbiterGain.gain.setTargetAtTime(muted ? 0 : 1, _ctx.currentTime, 0.02);
}

/** Set reverb value (0-127, 1:1 decomp `m4aSoundMode(songHeader->reverb)`).
 *  0 = no reverb, 50 = default Pokemon Emerald, 90 = strong. */
export function setReverb(value: number): void {
  if (!_reverbNode) getAudioContext();
  if (!_reverbNode) return;
  const v = Math.max(0, Math.min(127, value));
  _reverbNode.feedback.gain.value = v / 256;
  _reverbNode.wet.gain.value = v > 0 ? 0.4 : 0;
}

/** Master gain node — all voices must connect here (not directly to destination). */
export function getMasterGain(): GainNode {
  if (!_masterGain) getAudioContext();
  return _masterGain!;
}

/** Prime audio context: await resume + play silent buffer to warm up the DAC.
 *   Avoids the "PTCH" + garbage on the 1st SE after reload (= suspended AudioContext
 *   glitch when we schedule a buffer while it is waking up). To call after a
 *   user gesture (= in m4aPrime). */
export async function primeAudioContext(): Promise<void> {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    try { await ctx.resume(); } catch { /* ignore */ }
  }
  // Play a tiny silent buffer (= 50ms) to flush DAC warmup + ensure pipeline OK
  const silentBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate);
  // (channel data already zero-init = silence)
  const src = ctx.createBufferSource();
  src.buffer = silentBuf;
  src.connect(ctx.destination);
  src.start();
  await new Promise(r => setTimeout(r, 60));
}

/** Master volume 0.0 - 1.0 (applies to the shim AND to the native output). */
export function setMasterVolume(v: number): void {
  if (!_masterGain) getAudioContext();
  _masterVolume = Math.max(0, Math.min(1, v));
  _masterGain!.gain.value = _masterVolume;
  if (_nativeOut) _nativeOut.gain.value = _masterVolume;
}

/** Currently primed ? */
export function isAudioReady(): boolean {
  return _ctx !== null && _ctx.state === 'running';
}

/** Hook point for the native worklet: volume gain → arbiterGain →
 *   destination (complete bypass of the shim stage, cf. _nativeOut banner). */
export function getNativeOut(): GainNode {
  const ctx = getAudioContext();
  if (!_nativeOut) {
    _nativeOut = ctx.createGain();
    _nativeOut.gain.value = _masterVolume;
    _nativeOut.connect(_arbiterGain!);
  }
  return _nativeOut;
}

/** State of the output graph for the audio devtool (live diagnostics). */
export function getAudioDebugState(): {
  ctxState: string; sampleRate: number; masterVolume: number; arbiterGain: number; arbiterMuted: boolean;
} {
  return {
    ctxState: _ctx ? _ctx.state : 'not created',
    sampleRate: _ctx ? _ctx.sampleRate : 0,
    masterVolume: _masterVolume,
    arbiterGain: _arbiterGain ? _arbiterGain.gain.value : -1,
    arbiterMuted: _arbiterMuted,
  };
}
