/**
 * public/m4a-native-processor.js — AudioWorkletProcessor of the NATIVE m4a engine.
 *
 * Role: consume the frames produced by the 1:1 engine (main thread,
 * src/m4a.ts + src/m4a_1.ts — certified sample-exact vs mGBA) and output:
 *  - DirectSound: the slices of the pcmBuffer (s8, 13379 Hz, R then L),
 *    resampled with zero-order hold — this is the GBA's PWM DAC, without
 *    interpolation; the residual aliasing IS the console's sound.
 *  - PSG: synthesis of the 4 GB channels from the snapshot of the NRxx registers
 *    (gSoundIoRam written by CgbSound), one snapshot per GBA frame applied
 *    at the exact boundary of its DirectSound slice.
 *
 * ⚠️ HARDWARE emulation (hardware-non-1to1 exemption): the PSG is the GB chip,
 * not decomp code — synthesis per GBATEK (duty 8 steps, wave 32
 * nibbles, LFSR 15/7 bits, envelope 64 Hz, sweep 128 Hz, length 256 Hz).
 * Semantics of driver writes (CgbSound, mp2k): each write NRx4|0x80
 * = retrigger (envelope reloaded, duty phase KEPT — GB hardware);
 * the bridge consumes bit 7 after each snapshot (write-once).
 * Levels (GBATEK): full scale ±0x200; FIFO 8 bits ×4 (100 %); each
 * PSG channel ≤ ±0x20 (the quarter range is shared among the 4), NR50 ×(n+1)/8.
 *
 * Port protocol: ← {t:'frames', n, pcm(448×n s8 R|L), regs(80×n: 0x60-0xB0)}
 *                ← {t:'reset'} (empties the ring, cuts the PSG)
 *                → {t:'need', n} when the ring drops below the threshold.
 */
'use strict';

const SPV = 224; // pcmSamplesPerVBlank @13379 Hz (SOUND_MODE_FREQ_13379)
const GBA_RATE = 13379;
const RING_FRAMES = 64; // ~1.07 s
const LOW_WATER = 8; // refill request below 8 frames (~134 ms)
const REG_BASE = 0x60; // snapshot = gSoundIoRam[0x60..0xB0)
const REG_LEN = 0x50;

// Duty, 8 steps (GBATEK): 12.5 %, 25 %, 50 %, 75 %.
const DUTY = [
  [0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 1, 1, 1],
  [0, 1, 1, 1, 1, 1, 1, 0],
];
// NR32 bits 5-6 → wave volume (×[0, 1, 0.5, 0.25]); bit 7 = force 75 %.
const WAVE_VOL = [0, 1, 0.5, 0.25];

// PSG gain: the strict GBATEK calibration (each channel ≤ ±0x20, the quarter
// range shared by 4) made the PSG almost inaudible next to the real
// DirectSound (~-36 dBFS measured on SE_INTRO_BLAST — 🩸 "muted laser"). The
// emulators mix noticeably higher. ×4 by default (one full channel =
// quarter of the full scale), ADJUSTABLE LIVE: port {t:'psgGain', v} — the user's
// ear verdict.
let PSG_GAIN = 16; // units per volume step (GBATEK strict = 4)

class M4aNativeProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.pcm = new Int8Array(RING_FRAMES * SPV * 2); // per frame: R×224 then L×224
    this.regs = new Uint8Array(RING_FRAMES * REG_LEN);
    this.wr = 0; // frames written (absolute index)
    this.rd = 0; // frames consumed
    this.srcPos = 0; // fractional position in the current frame [0, SPV)
    this.step = GBA_RATE / sampleRate;
    this.needSent = false;
    this.needSince = 0; // quanta elapsed since a need left unanswered
    this.underruns = 0;
    this.lastApplied = -1; // last frame whose regs were applied
    this.psgEnergy = 0; // diagnostics (reset on each stats)
    this.dsEnergy = 0;
    this.triggers = 0;

    // PSG state (hardware) — 2 squares, wave, noise.
    this.sq = [
      { on: false, dutyPos: 0, timer: 0, freq: 0, vol: 0, envDir: 0, envPer: 0, envCnt: 0, len: 0, lenOn: false, swPer: 0, swCnt: 0, swShift: 0, swDir: 0, swOn: false },
      { on: false, dutyPos: 0, timer: 0, freq: 0, vol: 0, envDir: 0, envPer: 0, envCnt: 0, len: 0, lenOn: false },
    ];
    this.wave = { on: false, pos: 0, timer: 0, freq: 0, ram: new Uint8Array(16), len: 0, lenOn: false };
    this.noise = { on: false, lfsr: 0x7fff, timer: 0, vol: 0, envDir: 0, envPer: 0, envCnt: 0, len: 0, lenOn: false, width7: false, period: 8 };
    this.frameSeq = 0; // 512 Hz sequencer (env 64 Hz, len 256 Hz, sweep 128 Hz)
    this.frameSeqTimer = 0;
    this.curRegs = new Uint8Array(REG_LEN);

    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.t === 'frames') {
        const pcm = new Int8Array(m.pcm);
        const regs = new Uint8Array(m.regs);
        for (let f = 0; f < m.n; f++) {
          if (this.wr - this.rd >= RING_FRAMES) break; // full: drop (main is ahead)
          const slot = this.wr % RING_FRAMES;
          this.pcm.set(pcm.subarray(f * SPV * 2, (f + 1) * SPV * 2), slot * SPV * 2);
          this.regs.set(regs.subarray(f * REG_LEN, (f + 1) * REG_LEN), slot * REG_LEN);
          this.wr++;
        }
        this.needSent = false;
        this.needSince = 0;
      } else if (m.t === 'stats') {
        this.port.postMessage({
          t: 'stats', wr: this.wr, rd: this.rd, underruns: this.underruns,
          srcPos: this.srcPos, step: this.step, sampleRate,
          psgEnergy: this.psgEnergy, dsEnergy: this.dsEnergy, triggers: this.triggers,
          psgOn: [this.sq[0].on, this.sq[1].on, this.wave.on, this.noise.on],
          psgVol: [this.sq[0].vol, this.sq[1].vol, this.noise.vol],
        });
        this.psgEnergy = 0;
        this.dsEnergy = 0;
      } else if (m.t === 'psgGain') {
        PSG_GAIN = m.v;
      } else if (m.t === 'reset') {
        this.rd = this.wr;
        this.srcPos = 0;
        for (const s of this.sq) s.on = false;
        this.wave.on = false;
        this.noise.on = false;
      }
    };
  }

  /** Applies the regs snapshot of the frame that starts (NRx4 triggers). */
  applyRegs(slot) {
    const r = this.regs.subarray(slot * REG_LEN, (slot + 1) * REG_LEN);
    this.curRegs.set(r);
    const g = (off) => r[off - REG_BASE];

    // Square 1 & 2
    for (let i = 0; i < 2; i++) {
      const s = this.sq[i];
      const nrx1 = g(i === 0 ? 0x62 : 0x68);
      const nrx2 = g(i === 0 ? 0x63 : 0x69);
      const nrx3 = g(i === 0 ? 0x64 : 0x6c);
      const nrx4 = g(i === 0 ? 0x65 : 0x6d);
      s.freq = nrx3 | ((nrx4 & 0x07) << 8);
      s.lenOn = !!(nrx4 & 0x40);
      if (nrx4 & 0x80) { // trigger: envelope/length reloaded, duty KEPT
        this.triggers++;
        s.on = true;
        s.vol = nrx2 >> 4;
        s.envDir = (nrx2 >> 3) & 1;
        s.envPer = nrx2 & 7;
        s.envCnt = s.envPer;
        if (s.len === 0) s.len = 64 - (nrx1 & 0x3f);
        s.timer = (2048 - s.freq) * 4; // cycles @4.19 MHz per duty step... see tick()
        if (i === 0) {
          const nr10 = g(0x60);
          s.swPer = (nr10 >> 4) & 7;
          s.swShift = nr10 & 7;
          s.swDir = (nr10 >> 3) & 1;
          s.swCnt = s.swPer || 8;
          s.swOn = s.swPer !== 0 || s.swShift !== 0;
        }
        if ((nrx2 & 0xf8) === 0) s.on = false; // DAC off
      } else if ((nrx2 & 0xf8) === 0) {
        s.on = false;
      }
    }

    // Wave (ch 3)
    const w = this.wave;
    const nr30 = g(0x70);
    const nr34 = g(0x75);
    w.freq = g(0x74) | ((nr34 & 0x07) << 8);
    w.lenOn = !!(nr34 & 0x40);
    if (nr34 & 0x80) {
      w.on = true;
      w.pos = 0; // the wave trigger RESETS the position (hardware)
      if (w.len === 0) w.len = 256 - g(0x72);
      for (let k = 0; k < 16; k++) w.ram[k] = g(0x90 + k);
    }
    if (!(nr30 & 0x80)) w.on = false; // DAC wave off

    // Noise (ch 4)
    const n = this.noise;
    const nr42 = g(0x79);
    const nr43 = g(0x7c);
    const nr44 = g(0x7d);
    n.lenOn = !!(nr44 & 0x40);
    const rDiv = nr43 & 7;
    const shift = nr43 >> 4;
    n.width7 = !!(nr43 & 0x08);
    n.period = (rDiv === 0 ? 8 : rDiv * 16) << shift; // cycles @4.19 MHz
    if (nr44 & 0x80) {
      n.on = true;
      n.vol = nr42 >> 4;
      n.envDir = (nr42 >> 3) & 1;
      n.envPer = nr42 & 7;
      n.envCnt = n.envPer;
      if (n.len === 0) n.len = 64 - (g(0x78) & 0x3f);
      n.lfsr = 0x7fff;
      if ((nr42 & 0xf8) === 0) n.on = false;
    } else if ((nr42 & 0xf8) === 0) {
      n.on = false;
    }
  }

  /** GB frame sequencer (512 Hz): length 256 Hz, sweep 128 Hz, env 64 Hz. */
  tickFrameSeq() {
    const step = this.frameSeq;
    this.frameSeq = (this.frameSeq + 1) & 7;
    if ((step & 1) === 0) { // 256 Hz: length
      for (const s of this.sq) {
        if (s.lenOn && s.len > 0 && --s.len === 0) s.on = false;
      }
      const w = this.wave;
      if (w.lenOn && w.len > 0 && --w.len === 0) w.on = false;
      const n = this.noise;
      if (n.lenOn && n.len > 0 && --n.len === 0) n.on = false;
    }
    if (step === 2 || step === 6) { // 128 Hz: sweep (square 1)
      const s = this.sq[0];
      if (s.on && s.swOn && s.swPer && --s.swCnt <= 0) {
        s.swCnt = s.swPer;
        const d = s.freq >> s.swShift;
        const nf = s.swDir ? s.freq - d : s.freq + d;
        if (nf > 2047) s.on = false;
        else if (s.swShift) s.freq = nf & 0x7ff;
      }
    }
    if (step === 7) { // 64 Hz: envelopes
      for (const c of [this.sq[0], this.sq[1], this.noise]) {
        if (c.on && c.envPer && --c.envCnt <= 0) {
          c.envCnt = c.envPer;
          if (c.envDir && c.vol < 15) c.vol++;
          else if (!c.envDir && c.vol > 0) c.vol--;
        }
      }
    }
  }

  /** One stereo PSG sample at the current position. Returns [L, R] in hardware
   *  units (full scale ±0x200). */
  psgSample(dt) {
    // dt = seconds elapsed for this output sample (advances the timers).
    const cycles = dt * 4194304; // GB clock

    // Frame sequencer 512 Hz
    this.frameSeqTimer += dt * 512;
    while (this.frameSeqTimer >= 1) {
      this.frameSeqTimer -= 1;
      this.tickFrameSeq();
    }

    const nr50 = this.curRegs[0x80 - REG_BASE];
    const nr51 = this.curRegs[0x81 - REG_BASE];
    const volL = (((nr50 >> 4) & 7) + 1) / 8;
    const volR = ((nr50 & 7) + 1) / 8;
    let L = 0;
    let R = 0;
    const add = (chBit, v) => {
      if (nr51 & (chBit << 4)) L += v;
      if (nr51 & chBit) R += v;
    };

    // Squares: period (2048-f)×4 cycles per 1/8 of duty.
    for (let i = 0; i < 2; i++) {
      const s = this.sq[i];
      if (!s.on) continue;
      const per = (2048 - s.freq) * 4;
      s.timer -= cycles;
      while (s.timer <= 0) {
        s.timer += per;
        s.dutyPos = (s.dutyPos + 1) & 7;
      }
      const nrx1 = this.curRegs[(i === 0 ? 0x62 : 0x68) - REG_BASE];
      const bit = DUTY[nrx1 >> 6][s.dutyPos];
      // Unipolar 0..vol, centered: ±vol/2 × PSG_GAIN.
      add(1 << i, ((bit ? s.vol : 0) - s.vol / 2) * PSG_GAIN);
    }

    // Wave: period (2048-f)×2 cycles per nibble.
    const w = this.wave;
    if (w.on) {
      const per = (2048 - w.freq) * 2;
      w.timer -= cycles;
      while (w.timer <= 0) {
        w.timer += per;
        w.pos = (w.pos + 1) & 31;
      }
      const byte = w.ram[w.pos >> 1];
      const nib = (w.pos & 1) ? (byte & 0xf) : (byte >> 4);
      const nr32 = this.curRegs[0x73 - REG_BASE];
      const wv = (nr32 & 0x80) ? 0.75 : WAVE_VOL[(nr32 >> 5) & 3];
      add(4, (nib - 7.5) * wv * (PSG_GAIN / 2));
    }

    // Noise: LFSR.
    const n = this.noise;
    if (n.on) {
      n.timer -= cycles;
      while (n.timer <= 0) {
        n.timer += n.period;
        const x = (n.lfsr ^ (n.lfsr >> 1)) & 1;
        n.lfsr = (n.lfsr >> 1) | (x << 14);
        if (n.width7) n.lfsr = (n.lfsr & ~0x40) | (x << 6);
      }
      const bit = (~n.lfsr) & 1;
      add(8, ((bit ? n.vol : 0) - n.vol / 2) * PSG_GAIN);
    }

    return [L * volL, R * volR];
  }

  process(_inputs, outputs) {
    // Guard: an exception in process() KILLS the processor silently
    // (onprocessorerror) and freezes the whole chain (🩸 paid for: "infinite silence
    // after the blast, title 1 frame"). Here: we pass the error up to the bridge
    // (devtools log) and SURVIVE (silence for this quantum only).
    try {
      this.processInner(_inputs, outputs);
    } catch (e) {
      if (this.errCount === undefined) this.errCount = 0;
      if (this.errCount++ < 8) {
        this.port.postMessage({ t: 'error', msg: String(e && e.stack || e) });
      }
    }
    // Heartbeat (~10 Hz): the bridge knows the processor is ALIVE; otherwise the
    // backup clock resumes the engine's pace.
    this.hbCount = (this.hbCount || 0) + 1;
    if (this.hbCount >= 32) {
      this.hbCount = 0;
      this.port.postMessage({ t: 'alive', rd: this.rd, wr: this.wr });
    }
    return true;
  }

  processInner(_inputs, outputs) {
    const out = outputs[0];
    const chL = out[0];
    const chR = out.length > 1 ? out[1] : out[0];
    const dt = 1 / sampleRate;

    for (let i = 0; i < chL.length; i++) {
      // Regs of the current frame (once per frame, including the 1st).
      if (this.rd < this.wr && this.lastApplied !== this.rd) {
        this.lastApplied = this.rd;
        this.applyRegs(this.rd % RING_FRAMES);
      }

      // Advance the DirectSound read head (ZOH 13379 Hz).
      this.srcPos += this.step;
      while (this.srcPos >= SPV) {
        this.srcPos -= SPV;
        if (this.rd < this.wr) this.rd++;
        else this.underruns++;
      }

      let dsR = 0;
      let dsL = 0;
      if (this.rd < this.wr) {
        const slot = (this.rd % RING_FRAMES) * SPV * 2;
        const idx = this.srcPos | 0;
        dsR = this.pcm[slot + idx];
        dsL = this.pcm[slot + SPV + idx];
      }

      const [pL, pR] = this.psgSample(dt);
      // Full scale ±0x200: FIFO s8 ×4 (100 %), PSG in hardware units.
      // Saturation 1:1: the GBA's 10-bit bias CLIPS the sum to ±0x200 —
      // it is the hardware's "limiter" (and part of its sound).
      let mL = dsL * 4 + pL;
      let mR = dsR * 4 + pR;
      if (mL > 511) mL = 511; else if (mL < -512) mL = -512;
      if (mR > 511) mR = 511; else if (mR < -512) mR = -512;
      chL[i] = mL / 512;
      chR[i] = mR / 512;
      this.psgEnergy += Math.abs(pL) + Math.abs(pR);
      this.dsEnergy += Math.abs(dsL) + Math.abs(dsR);
    }

    // Refill: ask when we drop below the threshold.
    const level = this.wr - this.rd;
    if (level < LOW_WATER && !this.needSent) {
      this.needSent = true;
      this.needSince = 0;
      this.port.postMessage({ t: 'need', n: RING_FRAMES - level });
    } else if (this.needSent && ++this.needSince >= 86) {
      // 🩸 paid for ("permanent silence after the blast"): a need whose
      // frames NEVER arrive (exception in the main-thread pump) left
      // needSent hanging FOR LIFE → no more requests. Re-requests ~250 ms.
      this.needSince = 0;
      this.port.postMessage({ t: 'need', n: RING_FRAMES - (this.wr - this.rd) });
    }
  }
}

registerProcessor('m4a-native', M4aNativeProcessor);
