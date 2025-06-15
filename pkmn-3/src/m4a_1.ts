/**
 * src/m4a_1.ts — 1:1 mirror of `src/m4a_1.s` (asm → TS semantics, batch 1: SEQUENCER).
 *
 * Transcribed: umul3232H32 · SoundMainBTM (= the implementation of Clear64byte) ·
 * RealClearChain · ply_fine · MPlayJumpTableCopy · ply_goto/patt/pend/rept/
 * prio/tempo/keysh/voice/vol/pan/bend/bendr/lfodl/modt/tune/port · MPlayMain ·
 * TrackStop · ChnVolSetAsm · ply_note · ply_endtie · clear_modM · ply_lfos ·
 * ply_mod.
 * batch 2 (PCM mixer, at the bottom of the file): SoundMain · SoundMainRAM
 * (+_Unk1/_Unk2, reverb, DS envelopes, fixed/resampling/DPCM/reverse) ·
 * m4aSoundVSync.
 *
 * Engine adaptations (documented, cf. include/gba/m4a_internal.ts):
 * - `gSoundMemory` = the single address space of the sound data (cmdPtr, wav,
 *   voicegroups… = u32 offsets) — precedent: the byte-VM script image.
 * - Sound registers (NR10…, SOUND1CNT_L+n from ply_port) → `gSoundIoRam`
 *   (Uint8Array indexed by REG_OFFSET_* of include/gba/io_reg.ts) that the
 *   worklet's PSG synthesis will read — precedent: gScanlineEffectRegBuffers
 *   (video registers → buffers read by the runtime).
 * - Track ADDRESS comparisons (channel-steal priority in ply_note:
 *   `chan->track > track`) → `track.addrOrder` assigned at construction in
 *   the decomp declaration order (music_player_table.inc then
 *   gPokemonCryTracks) — reproduces the GBA static address order.
 * - `chk_adr_r2` (anti-BIOS-read guard of MPlayJumpTableCopy/ld_r3_tp_adr_i)
 *   : N/A off GBA — direct reads.
 */

import {
  CGB_CHANNEL_MO_PIT,
  CGB_CHANNEL_MO_VOL,
  CgbChannel,
  ID_NUMBER,
  MPT_FLG_EXIST,
  MPT_FLG_PITCHG,
  MPT_FLG_START,
  MPT_FLG_VOLCHG,
  MusicPlayerInfo,
  MusicPlayerTrack,
  PCM_DMA_BUF_SIZE,
  SOUND_CHANNEL_SF_ENV,
  SOUND_CHANNEL_SF_ENV_ATTACK,
  SOUND_CHANNEL_SF_ENV_DECAY,
  SOUND_CHANNEL_SF_IEC,
  SOUND_CHANNEL_SF_LOOP,
  SOUND_CHANNEL_SF_ON,
  SOUND_CHANNEL_SF_SPECIAL,
  SOUND_CHANNEL_SF_START,
  SOUND_CHANNEL_SF_STOP,
  SoundChannel,
  SoundInfo,
  TONEDATA_P_S_PAN,
  TONEDATA_TYPE_CGB,
  TONEDATA_TYPE_CMP,
  TONEDATA_TYPE_FIX,
  TONEDATA_TYPE_REV,
  TONEDATA_TYPE_RHY,
  TONEDATA_TYPE_SPL,
  WAVE_DATA_FLAG_LOOP,
  WAVE_DATA_HEADER_SIZE,
  WAVE_DATA_OFF_FLAGS,
  WAVE_DATA_OFF_LOOP_START,
  WAVE_DATA_OFF_SIZE,
  WAVE_DATA_OFF_TYPE,
} from '../include/gba/m4a_internal';
import { REG_OFFSET_SOUND1CNT_L, REG_OFFSET_VCOUNT } from '../include/gba/io_reg';
import { gClockTable, gDeltaEncodingTable, gMPlayJumpTableTemplate } from './m4a_tables';
import { FadeOutBody, MidiKeyToFreq, TrkVolPitSet } from './m4a';

// ─── Sound address space + emulated registers ────────────────────────────────

/** The single sound memory space: [0, SOUND_RAM_SIZE) = audio RAM (cry songs),
 *  then the extracted audio ROM image. Set by the loader (data batch). */
export let gSoundMemory: Uint8Array = new Uint8Array(0);

export function setSoundMemory(mem: Uint8Array): void {
  gSoundMemory = mem;
}

/** GBA ROM address translation → gSoundMemory index (engine adaptation,
 *  browser counterpart of the oracle runner's address identity): the blob
 *  audio (sound-data.bin, byte-exact ROM) keeps its authentic ROM pointers
 *  (0x08xxxxxx); rather than an array of 0x08000000+ bytes (node runner),
 *  the game sets the blob at SOUND_RAM_SIZE and folds each access:
 *  idx = addr - (base_blob - SOUND_RAM_SIZE). translate=0 (default) = identity.
 *  The « audio RAM » area [0, SOUND_RAM_SIZE) is never translated. */
let _memTranslate = 0;

export function setSoundMemoryTranslate(t: number): void {
  _memTranslate = t;
}

export function adr(a: number): number {
  return a >= 0x08000000 ? a - _memTranslate : a;
}

/** Emulated sound IO registers, indexed by REG_OFFSET_* (io_reg.ts). The worklet
 *  PSG will read this block; ply_port/CgbSound/MPlayExtender write to it. 0x400 covers
 *  the whole IO area 0x04000000-0x040003FF (the sound regs: 0x60-0xA8). */
export const gSoundIoRam: Uint8Array = new Uint8Array(0x400);

/** SOUND_INFO_PTR (IWRAM 0x3007FF0 on GBA) — set by SoundInit (m4a.ts). */
let _soundInfoPtr: SoundInfo | null = null;

export function setSoundInfoPtr(soundInfo: SoundInfo): void {
  _soundInfoPtr = soundInfo;
}

export function SOUND_INFO_PTR(): SoundInfo {
  if (!_soundInfoPtr) throw new Error('[m4a] SOUND_INFO_PTR read before SoundInit');
  return _soundInfoPtr;
}

// gSoundMemory read helpers (little-endian, 1:1 ldrb/ldr) — each
// access goes through adr() (blob fallback, cf. translation banner).
function rdU8(off: number): number {
  return gSoundMemory[adr(off)];
}
function rdU16(off: number): number {
  const i = adr(off);
  return gSoundMemory[i] | (gSoundMemory[i + 1] << 8);
}
function rdU32(off: number): number {
  const i = adr(off);
  return (gSoundMemory[i] | (gSoundMemory[i + 1] << 8) | (gSoundMemory[i + 2] << 16) | (gSoundMemory[i + 3] << 24)) >>> 0;
}
/** s8 (ldrsb). */
function s8(v: number): number {
  return (v << 24) >> 24;
}

/** 1:1 `ld_r3_tp_adr_i`: reads the byte at cmdPtr and advances cmdPtr. */
function ld_r3_tp_adr_i(track: MusicPlayerTrack): number {
  const b = rdU8(track.cmdPtr);
  track.cmdPtr = (track.cmdPtr + 1) >>> 0;
  return b;
}

// ─── umul3232H32 ──────────────────────────────────────────────────────────────

/** 1:1: (multiplier × multiplicand) >> 32 unsigned (umull, returns the high word). */
export function umul3232H32(multiplier: number, multiplicand: number): number {
  return Number((BigInt(multiplier >>> 0) * BigInt(multiplicand >>> 0)) >> 32n) >>> 0;
}

// ─── SoundMainBTM = the implementation behind Clear64byte (jump table [35]) ───

/** 1:1 `SoundMainBTM`: writes 64 zero bytes at the given address. On our
 *  TS structures: zeroes the FIRST 64 bytes of the layout —
 *  MusicPlayerTrack (0x00-0x3F): all fields flags…unk_3C, chan and tone
 *  included, but NOT cmdPtr (0x40) nor patternStack (set by MPlayStart, they
 *  survive — checked against constants/m4a_constants.inc);
 *  MusicPlayerInfo (sizeof exactly 0x40): the whole structure. */
export function SoundMainBTM(x: MusicPlayerTrack | MusicPlayerInfo): void {
  if (x instanceof MusicPlayerTrack) {
    x.flags = 0; x.wait = 0; x.patternLevel = 0; x.repN = 0;
    x.gateTime = 0; x.key = 0; x.velocity = 0; x.runningStatus = 0;
    x.keyM = 0; x.pitM = 0; x.keyShift = 0; x.keyShiftX = 0;
    x.tune = 0; x.pitX = 0; x.bend = 0; x.bendRange = 0;
    x.volMR = 0; x.volML = 0; x.vol = 0; x.volX = 0;
    x.pan = 0; x.panX = 0; x.modM = 0; x.mod = 0;
    x.modT = 0; x.lfoSpeed = 0; x.lfoSpeedC = 0; x.lfoDelay = 0;
    x.lfoDelayC = 0; x.priority = 0; x.pseudoEchoVolume = 0; x.pseudoEchoLength = 0;
    x.chan = null;
    x.tone.type = 0; x.tone.key = 0; x.tone.length = 0; x.tone.pan_sweep = 0;
    x.tone.wav = 0; x.tone.attack = 0; x.tone.decay = 0; x.tone.sustain = 0;
    x.tone.release = 0;
    x.timer = 0; x.unk_3C = 0;
    // cmdPtr / patternStack: outside the 64 bytes — preserved.
  } else {
    x.songHeader = 0; x.status = 0; x.trackCount = 0; x.priority = 0;
    x.cmd = 0; x.unk_B = 0; x.clock = 0; x.memAccArea = 0;
    x.tempoD = 0; x.tempoU = 0; x.tempoI = 0; x.tempoC = 0;
    x.fadeOI = 0; x.fadeOC = 0; x.fadeOV = 0;
    x.tracks = null; x.tone = 0; x.ident = 0;
    x.MPlayMainNext = null; x.musicPlayerNext = null;
  }
}

// ─── RealClearChain (jump table [34], behind ClearChain) ────────────────────

/** 1:1: detaches the channel from its track's linked list. */
export function RealClearChain(x: SoundChannel | CgbChannel): void {
  const track = x.track;
  if (track === null) return;
  const next = x.nextChannelPointer;
  const prev = x.prevChannelPointer;
  if (prev !== null && !(prev instanceof MusicPlayerTrack)) {
    prev.nextChannelPointer = next;
  } else {
    track.chan = next;
  }
  if (next !== null) next.prevChannelPointer = prev;
  x.track = null;
}

// ─── ply_fine ─────────────────────────────────────────────────────────────────

/** 1:1: end of track — stops all channels in the chain and kills the track. */
export function ply_fine(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  let chan = track.chan;
  while (chan !== null) {
    if (chan.statusFlags & SOUND_CHANNEL_SF_ON) {
      chan.statusFlags |= SOUND_CHANNEL_SF_STOP;
    }
    RealClearChain(chan);
    chan = chan.nextChannelPointer;
  }
  track.flags = 0;
}

// ─── MPlayJumpTableCopy ───────────────────────────────────────────────────────

/** 1:1: copies the 36 entries of gMPlayJumpTableTemplate to the target table.
 *  (The `chk_adr_r2` anti-BIOS guard is N/A here.) */
export function MPlayJumpTableCopy(mplayJumpTable: Array<(...args: never[]) => void>): void {
  for (let i = 0; i < 36; i++) mplayJumpTable[i] = gMPlayJumpTableTemplate[i];
}

// ─── Command handlers (0xB1+) ────────────────────────────────────────────

/** 1:1 `ply_goto`: cmdPtr = u32 little-endian read at cmdPtr. */
export function ply_goto(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  track.cmdPtr = rdU32(track.cmdPtr);
}

/** 1:1 `ply_patt`: pushes cmdPtr+4 (max depth 3) then goto; otherwise fine. */
export function ply_patt(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  if (track.patternLevel < 3) {
    track.patternStack[track.patternLevel] = (track.cmdPtr + 4) >>> 0;
    track.patternLevel++;
    ply_goto(mplayInfo, track);
  } else {
    ply_fine(mplayInfo, track);
  }
}

/** 1:1 `ply_pend`: pops the current pattern. */
export function ply_pend(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  if (track.patternLevel !== 0) {
    track.patternLevel--;
    track.cmdPtr = track.patternStack[track.patternLevel];
  }
}

/** 1:1 `ply_rept`: n=0 → infinite loop (goto); otherwise repeats n times. */
export function ply_rept(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  if (rdU8(track.cmdPtr) === 0) {
    track.cmdPtr = (track.cmdPtr + 1) >>> 0;
    ply_goto(mplayInfo, track);
    return;
  }
  track.repN = (track.repN + 1) & 0xff;
  const repCount = track.repN;
  const before = track.cmdPtr;
  const n = ld_r3_tp_adr_i(track);
  if (repCount < n) {
    ply_goto(mplayInfo, track);
    return;
  }
  track.repN = 0;
  track.cmdPtr = (before + 5) >>> 0; // skips n (1) + target address (4)
}

/** 1:1 `ply_prio`. */
export function ply_prio(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  track.priority = ld_r3_tp_adr_i(track);
}

/** 1:1 `ply_tempo`: tempoD = 2×val; tempoI = tempoD×tempoU >> 8. */
export function ply_tempo(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  mplayInfo.tempoD = (ld_r3_tp_adr_i(track) * 2) & 0xffff;
  mplayInfo.tempoI = ((mplayInfo.tempoD * mplayInfo.tempoU) >> 8) & 0xffff;
}

/** 1:1 `ply_keysh`: flags |= 0xC (= whole MPT_FLG_PITCHG, movs 0xC from the .s). */
export function ply_keysh(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  track.keyShift = s8(ld_r3_tp_adr_i(track));
  track.flags = (track.flags | MPT_FLG_PITCHG) & 0xff;
}

/** 1:1 `ply_voice`: program n → copies ToneData (12 bytes) from the voicegroup. */
export function ply_voice(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  const n = rdU8(track.cmdPtr);
  track.cmdPtr = (track.cmdPtr + 1) >>> 0;
  const toneOff = (mplayInfo.tone + n * 12) >>> 0;
  track.tone.readFromMemory(gSoundMemory, adr(toneOff));
}

/** 1:1 `ply_vol`. */
export function ply_vol(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  track.vol = ld_r3_tp_adr_i(track);
  track.flags = (track.flags | MPT_FLG_VOLCHG) & 0xff;
}

/** 1:1 `ply_pan` (value − C_V). */
export function ply_pan(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  track.pan = s8(ld_r3_tp_adr_i(track) - 0x40);
  track.flags = (track.flags | MPT_FLG_VOLCHG) & 0xff;
}

/** 1:1 `ply_bend` (value − C_V). */
export function ply_bend(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  track.bend = s8(ld_r3_tp_adr_i(track) - 0x40);
  track.flags = (track.flags | MPT_FLG_PITCHG) & 0xff;
}

/** 1:1 `ply_bendr`. */
export function ply_bendr(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  track.bendRange = ld_r3_tp_adr_i(track);
  track.flags = (track.flags | MPT_FLG_PITCHG) & 0xff;
}

/** 1:1 `ply_lfodl`. */
export function ply_lfodl(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  track.lfoDelay = ld_r3_tp_adr_i(track);
}

/** 1:1 `ply_modt`: only sets the flags if the type changes. */
export function ply_modt(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  const v = ld_r3_tp_adr_i(track);
  if (track.modT !== v) {
    track.modT = v;
    track.flags = (track.flags | MPT_FLG_VOLCHG | MPT_FLG_PITCHG) & 0xff;
  }
}

/** 1:1 `ply_tune` (value − C_V). */
export function ply_tune(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  track.tune = s8(ld_r3_tp_adr_i(track) - 0x40);
  track.flags = (track.flags | MPT_FLG_PITCHG) & 0xff;
}

/** 1:1 `ply_port`: writes a raw sound register (SOUND1CNT_L + n ← value). */
export function ply_port(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  const regOffset = rdU8(track.cmdPtr);
  track.cmdPtr = (track.cmdPtr + 1) >>> 0;
  const value = ld_r3_tp_adr_i(track);
  gSoundIoRam[REG_OFFSET_SOUND1CNT_L + regOffset] = value;
}

// ─── MPlayMain — the sequencer ────────────────────────────────────────────────

/** 1:1 `MPlayMain` (m4a_1.s:1129): one call per VBlank and per player.
 *  1. chain to the next player (MPlayMainNext/musicPlayerNext),
 *  2. FadeOutBody, 3. sequence ticks while tempoC ≥ 150 (gate time,
 *  running status, dispatch plynote/jump table/gClockTable, LFO),
 *  4. TrkVolPitSet pass → volumes/frequencies of the chained channels. */
export function MPlayMain(mplayInfo: MusicPlayerInfo): void {
  if (mplayInfo.ident !== ID_NUMBER) return;
  mplayInfo.ident++;

  if (mplayInfo.MPlayMainNext !== null) {
    mplayInfo.MPlayMainNext(mplayInfo.musicPlayerNext as MusicPlayerInfo);
  }

  // status < 0 (signed) = PAUSE bit → nothing to sequence.
  if ((mplayInfo.status | 0) >= 0) {
    const soundInfo = SOUND_INFO_PTR();
    FadeOutBody(mplayInfo);
    if ((mplayInfo.status | 0) >= 0) {
      mplayInfo.tempoC = (mplayInfo.tempoC + mplayInfo.tempoI) & 0xffff;

      while (mplayInfo.tempoC >= 150) {
        // ── one sequence tick on each track ──
        let trackCount = mplayInfo.trackCount;
        const tracks = mplayInfo.tracks as MusicPlayerTrack[];
        let bit = 1;
        let activeBits = 0;
        for (let ti = 0; ti < trackCount; ti++, bit = (bit << 1) >>> 0) {
          const track = tracks[ti];
          if (!(track.flags & MPT_FLG_EXIST)) continue;
          activeBits = (activeBits | bit) >>> 0;

          // gate time of the channels held by the track.
          let chan = track.chan;
          while (chan !== null) {
            if (chan.statusFlags & SOUND_CHANNEL_SF_ON) {
              if (chan.gateTime !== 0) {
                chan.gateTime = (chan.gateTime - 1) & 0xff;
                if (chan.gateTime === 0) chan.statusFlags |= SOUND_CHANNEL_SF_STOP;
              }
            } else {
              RealClearChain(chan); // 1:1 ClearChain → jump[34]
            }
            chan = chan.nextChannelPointer;
          }

          // MPT_FLG_START: (re)initialisation of track (= m4aMPlayImmInit).
          if (track.flags & MPT_FLG_START) {
            SoundMainBTM(track); // 1:1 Clear64byte → jump[35]
            track.flags = MPT_FLG_EXIST;
            track.bendRange = 2;
            track.volX = 0x40;
            track.lfoSpeed = 22;
            track.tone.type = 1;
          }

          // command loop while wait == 0.
          while (track.wait === 0) {
            let cmd = rdU8(track.cmdPtr);
            if (cmd < 0x80) {
              cmd = track.runningStatus;
            } else {
              track.cmdPtr = (track.cmdPtr + 1) >>> 0;
              if (cmd >= 0xbd) track.runningStatus = cmd;
            }

            if (cmd >= 0xcf) {
              (soundInfo.plynote as (n: number, mi: MusicPlayerInfo, tr: MusicPlayerTrack) => void)(
                cmd - 0xcf, mplayInfo, track,
              );
            } else if (cmd > 0xb0) {
              mplayInfo.cmd = (cmd - 0xb1) & 0xff;
              const handler = (soundInfo.MPlayJumpTable as Array<(...a: never[]) => void>)[cmd - 0xb1] as
                unknown as (mi: MusicPlayerInfo, tr: MusicPlayerTrack) => void;
              handler(mplayInfo, track);
              if (track.flags === 0) break; // ply_fine killed the track
            } else {
              track.wait = gClockTable[cmd - 0x80];
            }
          }
          if (track.flags === 0) continue; // track killed during dispatch

          if (track.wait !== 0) track.wait = (track.wait - 1) & 0xff;

          // LFO (vibrato/tremolo).
          if (track.lfoSpeed !== 0 && track.mod !== 0) {
            if (track.lfoDelayC !== 0) {
              track.lfoDelayC = (track.lfoDelayC - 1) & 0xff;
            } else {
              track.lfoSpeedC = (track.lfoSpeedC + track.lfoSpeed) & 0xff;
              let r2: number;
              if (s8(track.lfoSpeedC - 0x40) < 0) {
                r2 = s8(track.lfoSpeedC);
              } else {
                r2 = 0x80 - track.lfoSpeedC;
              }
              const modM = s8(((track.mod * r2) >> 6) & 0xff);
              if (track.modM !== (modM & 0xff)) {
                track.modM = modM & 0xff;
                track.flags = (track.flags | (track.modT === 0 ? MPT_FLG_PITCHG : MPT_FLG_VOLCHG)) & 0xff;
              }
            }
          }
        }

        mplayInfo.clock = (mplayInfo.clock + 1) >>> 0;
        if (activeBits === 0) {
          mplayInfo.status = 0x80000000 >>> 0; // no track left → PAUSE
          break;
        }
        mplayInfo.status = activeBits;
        mplayInfo.tempoC = (mplayInfo.tempoC - 150) & 0xffff;
        void trackCount;
      }

      // ── volumes/pitch pass (every VBlank, even without a tick) ──
      if ((mplayInfo.status | 0) >= 0) {
        const tracks = mplayInfo.tracks as MusicPlayerTrack[];
        for (let ti = 0; ti < mplayInfo.trackCount; ti++) {
          const track = tracks[ti];
          if (!(track.flags & MPT_FLG_EXIST)) continue;
          if (!(track.flags & (MPT_FLG_VOLCHG | MPT_FLG_PITCHG))) continue;
          TrkVolPitSet(mplayInfo, track);
          let chan = track.chan;
          while (chan !== null) {
            if (!(chan.statusFlags & SOUND_CHANNEL_SF_ON)) {
              RealClearChain(chan); // 1:1 ClearChain
              chan = chan.nextChannelPointer;
              continue;
            }
            const cgbType = chan.type & TONEDATA_TYPE_CGB;
            if (track.flags & MPT_FLG_VOLCHG) {
              ChnVolSetAsm(chan, track);
              if (cgbType !== 0) (chan as CgbChannel).modify |= CGB_CHANNEL_MO_VOL;
            }
            if (track.flags & MPT_FLG_PITCHG) {
              let key2 = chan.key + s8(track.keyM);
              if (key2 < 0) key2 = 0;
              if (cgbType !== 0) {
                const cgbChan = chan as CgbChannel;
                cgbChan.frequency = (soundInfo.MidiKeyToCgbFreq as (c: number, k: number, p: number) => number)(
                  cgbType, key2, track.pitM,
                ) >>> 0;
                cgbChan.modify |= CGB_CHANNEL_MO_PIT;
              } else {
                (chan as SoundChannel).frequency = MidiKeyToFreq((chan as SoundChannel).wav, key2, track.pitM) >>> 0;
              }
            }
            chan = chan.nextChannelPointer;
          }
          track.flags = track.flags & 0xf0;
        }
      }
    }
  }

  mplayInfo.ident = ID_NUMBER;
}

// ─── TrackStop ────────────────────────────────────────────────────────────────

/** 1:1: cuts all channels of a track (CgbOscOff for the PSG ones). */
export function TrackStop(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  if (!(track.flags & MPT_FLG_EXIST)) return;
  let chan = track.chan;
  while (chan !== null) {
    if (chan.statusFlags !== 0) {
      const cgbType = chan.type & TONEDATA_TYPE_CGB;
      if (cgbType !== 0) {
        const soundInfo = SOUND_INFO_PTR();
        soundInfo.CgbOscOff?.(cgbType);
      }
      chan.statusFlags = 0;
    }
    chan.track = null;
    chan = chan.nextChannelPointer;
  }
  track.chan = null;
}

// ─── ChnVolSetAsm ─────────────────────────────────────────────────────────────

/** 1:1: channel L/R volumes = velocity × (128±rhythmPan) × volM(R|L) >> 14,
 *  saturated at 255. */
export function ChnVolSetAsm(chan: SoundChannel | CgbChannel, track: MusicPlayerTrack): void {
  const velocity = chan.velocity;
  const rhythmPan = s8(chan.rhythmPan);
  let right = (((0x80 + rhythmPan) * velocity * track.volMR) >> 14);
  if (right > 0xff) right = 0xff;
  chan.rightVolume = right;
  let left = (((0x7f - rhythmPan) * velocity * track.volML) >> 14);
  if (left > 0xff) left = 0xff;
  chan.leftVolume = left;
}

// ─── ply_note — channel allocation and start ─────────────────────────────

/** 1:1 m4a_1.s:1658-1668/1690-1712: the seniority tie-breaks compare the
 *  ADDRESSES of the tracks (unsigned cmp/bcs). A channel detached on release
 *  (ply_fine → ClearChain) has `track = NULL` = address 0, smaller than any
 *  real track. `addrOrder` is our address ordinal → NULL ↦ −1.
 *  🩸 paid for (« permanent silence after the blast » — user): the bare dereference
 *  `track.addrOrder` crashed ply_note right when the blast ended (channels
 *  released with track=null) during the INTRO_BATTLE+MUS_TITLE shortage. */
const trackAddr = (t: MusicPlayerTrack | null): number => (t === null ? -1 : t.addrOrder);

/** 1:1 `ply_note` (m4a_1.s:1538): note_cmd = cmd − 0xCF (0 = TIE).
 *  Reads optional key/velocity/gtp, resolves key-split/rhythm, picks the channel
 *  (fixed CGB or DirectSound by priority), chains it to the track and arms it. */
export function ply_note(noteCmd: number, mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  const soundInfo = SOUND_INFO_PTR();

  track.gateTime = gClockTable[noteCmd];
  // optional parameters (< 0x80): key, velocity, gtp (gateTime += gtp).
  let b = rdU8(track.cmdPtr);
  if (b < 0x80) {
    track.key = b;
    track.cmdPtr = (track.cmdPtr + 1) >>> 0;
    b = rdU8(track.cmdPtr);
    if (b < 0x80) {
      track.velocity = b;
      track.cmdPtr = (track.cmdPtr + 1) >>> 0;
      b = rdU8(track.cmdPtr);
      if (b < 0x80) {
        track.gateTime = (track.gateTime + b) & 0xff;
        track.cmdPtr = (track.cmdPtr + 1) >>> 0;
      }
    }
  }

  // Key-split / rhythm resolution → effective tone (ROM offset or the track's tone).
  let rhythmPan = 0;
  let key: number;
  // « effective tone »: either the track's ToneData (object), or an entry of
  // sub-voicegroup read from gSoundMemory (offset). We materialise the fields.
  let toneType: number;
  let toneWav: number;
  let toneAttack: number;
  let toneDecay: number;
  let toneSustain: number;
  let toneRelease: number;
  let toneLength: number;
  let tonePanSweep: number;

  if (track.tone.type & (TONEDATA_TYPE_RHY | TONEDATA_TYPE_SPL)) {
    let note: number;
    if (track.tone.type & TONEDATA_TYPE_SPL) {
      // keySplitTable ≡ the 4 ADSR bytes of the tone reread as a u32 pointer
      // (constants/m4a_constants.inc:190 — .equiv keySplitTable, attack).
      const keySplitTable =
        (track.tone.attack | (track.tone.decay << 8) | (track.tone.sustain << 16) | (track.tone.release << 24)) >>> 0;
      note = rdU8((keySplitTable + track.key) >>> 0);
    } else {
      note = track.key;
    }
    const subToneOff = (track.tone.wav + note * 12) >>> 0;
    const subType = rdU8(subToneOff);
    if (subType & (TONEDATA_TYPE_SPL | TONEDATA_TYPE_RHY)) return; // 1:1 abort
    if (track.tone.type & TONEDATA_TYPE_RHY) {
      const ps = rdU8(subToneOff + 3);
      if (ps & 0x80) rhythmPan = ((ps - TONEDATA_P_S_PAN) << 1) & 0xff;
      key = rdU8(subToneOff + 1); // the played key = tone.key of the percussive one
    } else {
      // Key-split: the table value (`note`) is ONLY the index of the sub-tone;
      // the played key STAYS track.key (m4a_1.s:1585 — r3 never rewritten in SPL).
      // 🩸 Paid at the A-bis oracle: key=2 (the index) → phantom bass at 234 Hz.
      key = track.key;
    }
    toneType = subType;
    tonePanSweep = rdU8(subToneOff + 3);
    toneLength = rdU8(subToneOff + 2);
    toneWav = rdU32(subToneOff + 4);
    toneAttack = rdU8(subToneOff + 8);
    toneDecay = rdU8(subToneOff + 9);
    toneSustain = rdU8(subToneOff + 10);
    toneRelease = rdU8(subToneOff + 11);
  } else {
    key = track.key;
    toneType = track.tone.type;
    tonePanSweep = track.tone.pan_sweep;
    toneLength = track.tone.length;
    toneWav = track.tone.wav;
    toneAttack = track.tone.attack;
    toneDecay = track.tone.decay;
    toneSustain = track.tone.sustain;
    toneRelease = track.tone.release;
  }

  // effective priority = player priority + track priority (sat. 255).
  let priority = mplayInfo.priority + track.priority;
  if (priority > 0xff) priority = 0xff;

  const cgbType = toneType & TONEDATA_TYPE_CGB;
  let chan: SoundChannel | CgbChannel | null = null;

  if (cgbType !== 0) {
    // Fixed PSG channel cgbChans[type-1] — busy and not released: stolen
    // only if its priority is lower, or equal with a track
    // at an address ≥ ours (1:1 cmp/bcs of m4a_1.s:1658-1668).
    if (soundInfo.cgbChans === null) return;
    const cgbChan = soundInfo.cgbChans[cgbType - 1];
    if ((cgbChan.statusFlags & SOUND_CHANNEL_SF_ON) && !(cgbChan.statusFlags & SOUND_CHANNEL_SF_STOP)) {
      if (cgbChan.priority > priority) return;
      if (cgbChan.priority === priority && trackAddr(cgbChan.track) < track.addrOrder) return;
    }
    chan = cgbChan;
  } else {
    // DirectSound (1:1 m4a_1.s:1669-1718): first free channel → taken directly.
    // Otherwise steal: initial baselines = ours (priority, track); the first
    // released channel becomes the direct candidate and RESETS the baselines; as soon as
    // a release exists, the active channels no longer compete. A channel
    // steals the candidate if its priority is lower, or equal with track ≥ baseline.
    let bestPriority = priority;
    let bestTrackOrder = track.addrOrder;
    let candidate: SoundChannel | null = null;
    let foundReleasing = 0;
    for (let i = 0; i < soundInfo.maxChans; i++) {
      const c = soundInfo.chans[i];
      if (!(c.statusFlags & SOUND_CHANNEL_SF_ON)) { chan = c; break; } // free
      if (c.statusFlags & SOUND_CHANNEL_SF_STOP) {
        if (foundReleasing === 0) {
          foundReleasing = 1;
          bestPriority = c.priority;
          bestTrackOrder = trackAddr(c.track);
          candidate = c;
          continue;
        }
      } else if (foundReleasing !== 0) {
        continue; // active channel ignored as soon as a release is pending
      }
      if (c.priority < bestPriority) {
        bestPriority = c.priority;
        bestTrackOrder = trackAddr(c.track);
        candidate = c;
      } else if (c.priority === bestPriority) {
        if (trackAddr(c.track) >= bestTrackOrder) {
          bestTrackOrder = trackAddr(c.track);
          candidate = c;
        }
      }
    }
    if (chan === null) {
      if (candidate === null) return; // nothing to steal (1:1 r8 == 0)
      chan = candidate;
    }
  }

  // Chaining the channel to the track (list head).
  RealClearChain(chan); // 1:1 ClearChain
  chan.prevChannelPointer = null;
  const head = track.chan;
  chan.nextChannelPointer = head;
  if (head !== null) head.prevChannelPointer = chan;
  track.chan = chan;
  chan.track = track;

  track.lfoDelayC = track.lfoDelay;
  if (track.lfoDelay !== 0) clear_modM(mplayInfo, track);
  TrkVolPitSet(mplayInfo, track);

  chan.gateTime = track.gateTime;
  chan.midiKey = track.key;
  chan.velocity = track.velocity;
  chan.priority = priority;
  chan.key = key;
  chan.rhythmPan = rhythmPan;
  chan.type = toneType;
  chan.attack = toneAttack;
  chan.decay = toneDecay;
  chan.sustain = toneSustain;
  chan.release = toneRelease;
  chan.pseudoEchoVolume = track.pseudoEchoVolume;
  chan.pseudoEchoLength = track.pseudoEchoLength;
  ChnVolSetAsm(chan, track);

  let key2 = chan.key + s8(track.keyM);
  if (key2 < 0) key2 = 0;

  if (cgbType !== 0) {
    const cgbChan = chan as CgbChannel;
    cgbChan.length = toneLength;
    // sweep: real NRx0 if (pan_sweep & 0x80) == 0 and (pan_sweep & 0x70) != 0,
    // otherwise 8 (= no sweep).
    if (!(tonePanSweep & 0x80) && (tonePanSweep & 0x70)) {
      cgbChan.sweep = tonePanSweep;
    } else {
      cgbChan.sweep = 8;
    }
    // wavePointer (channel 3): the « wave pointer » = the wav offset of the tone.
    cgbChan.wavePointer = toneWav;
    cgbChan.frequency = ((soundInfo.MidiKeyToCgbFreq as (c: number, k: number, p: number) => number)(
      cgbType, key2, track.pitM,
    )) >>> 0;
  } else {
    const dsChan = chan as SoundChannel;
    dsChan.wav = toneWav;
    dsChan.count = track.unk_3C >>> 0; // XCMD 0D (playback progress, cries)
    dsChan.frequency = MidiKeyToFreq(toneWav, key2, track.pitM) >>> 0;
  }

  chan.statusFlags = SOUND_CHANNEL_SF_START;
  track.flags = track.flags & 0xf0;
}

// ─── ply_endtie ───────────────────────────────────────────────────────────────

/** 1:1: EOT — stops the held channel (TIE) whose midiKey == key. */
export function ply_endtie(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  let key: number;
  const b = rdU8(track.cmdPtr);
  if (b < 0x80) {
    key = b;
    track.key = b;
    track.cmdPtr = (track.cmdPtr + 1) >>> 0;
  } else {
    key = track.key;
  }
  let chan = track.chan;
  while (chan !== null) {
    if (
      (chan.statusFlags & (SOUND_CHANNEL_SF_START | SOUND_CHANNEL_SF_ENV))
      && !(chan.statusFlags & SOUND_CHANNEL_SF_STOP)
      && chan.midiKey === key
    ) {
      chan.statusFlags |= SOUND_CHANNEL_SF_STOP;
      return;
    }
    chan = chan.nextChannelPointer;
  }
}

// ─── clear_modM / ply_lfos / ply_mod ─────────────────────────────────────────

/** 1:1 `clear_modM` (.s version — sets modM=0, lfoSpeedC=0 + flag). */
export function clear_modM(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  void mplayInfo;
  track.modM = 0;
  track.lfoSpeedC = 0;
  track.flags = (track.flags | (track.modT === 0 ? MPT_FLG_PITCHG : MPT_FLG_VOLCHG)) & 0xff;
}

/** 1:1 `ply_lfos`. */
export function ply_lfos(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  track.lfoSpeed = ld_r3_tp_adr_i(track);
  if (track.lfoSpeed === 0) clear_modM(mplayInfo, track);
}

/** 1:1 `ply_mod`. */
export function ply_mod(mplayInfo: MusicPlayerInfo, track: MusicPlayerTrack): void {
  track.mod = ld_r3_tp_adr_i(track);
  if (track.mod === 0) clear_modM(mplayInfo, track);
}

// ═════════════════════════════════════════════════════════════════════════════
// batch 2 — PCM MIXER (m4a_1.s:20-86 SoundMain, 88-466 SoundMainRAM,
// 469-709 SoundMainRAM_Unk1/_Unk2, 1070-1127 m4aSoundVSync).
//
// Model: the « 4 samples per rotating 32-bit word » accumulations of the ARM
// (add r6, r1, r6 ror 8 + counter in bits 30-31 of r5) are transcribed
// PER BYTE: each byte of the product (vol*sample)>>8 adds up modulo 256
// in pcmBuffer (Int8Array) — inter-byte carries are lost in the
// ARM word (the accumulated byte is always in position 24-31, the carry goes out at
// bit 32), so the memory effect is STRICTLY identical; the « partial flush
// of the word » of the _081DD174/_081DD4F4 exits becomes a no-op. The duff-device stm
// of the NoReverb zero-fill (lsrs/bcc + 4×stm) writes exactly samplesPerVBlank
// bytes per half → equivalent buf.fill. Same spirit as « registers →
// gSoundIoRam » (file-header adaptations).
// ═════════════════════════════════════════════════════════════════════════════

// gba_constants.inc:51-52 (SoundMain scanline deadline — dead path while
// soundInfo.maxLines = 0, REG_VCOUNT never advances in gSoundIoRam).
const VCOUNT_VBLANK = 160;
const TOTAL_SCANLINES = 228;

/** sDecodingBuffer (EWRAM, m4a.c): the current decoded 64-sample DPCM block. */
const sDecodingBuffer = new Uint8Array(0x40);

/** 1:1 `SoundMain` (m4a_1.s:20-86): the driver's per-frame entry point —
 *  sequencer (MPlayMain on the chain head), CgbSound, then PCM mixing of
 *  the current slice of the double buffer (selected by pcmDmaCounter). */
export function SoundMain(): void {
  const soundInfo = SOUND_INFO_PTR();
  if (soundInfo.ident !== ID_NUMBER) return;
  soundInfo.ident++; // lock (SoundMainRAM releases it on exit, _081DD24A)

  // maxLines → deadline scanline ([sp,0x14]); 0 = no maximum.
  let deadline = soundInfo.maxLines;
  if (deadline !== 0) {
    let vcount = gSoundIoRam[REG_OFFSET_VCOUNT];
    if (vcount < VCOUNT_VBLANK) vcount += TOTAL_SCANLINES;
    deadline += vcount;
  }

  if (soundInfo.MPlayMainHead !== null) {
    soundInfo.MPlayMainHead(soundInfo.musicPlayerHead as MusicPlayerInfo);
  }
  // unconditional bx r3 (l.58-59): CgbSound is set by MPlayExtender before
  // any SoundMain — null ⇒ TypeError, faithful to the GBA crash.
  (soundInfo.CgbSound as () => void)();

  const samplesPerVBlank = soundInfo.pcmSamplesPerVBlank; // r8
  let cur = 0; // r5: offset of the current slice in pcmBuffer
  const dmaCounter = soundInfo.pcmDmaCounter; // r4
  if (dmaCounter - 1 > 0) {
    cur += samplesPerVBlank * ((soundInfo.pcmDmaPeriod - (dmaCounter - 1)) | 0);
  }
  SoundMainRAM(soundInfo, dmaCounter, cur, samplesPerVBlank, deadline);
}

/** 1:1 `SoundMainRAM` (m4a_1.s:88-466): reverb OR zero-fill of the slice,
 *  then per DirectSound channel: ADSR envelope + pseudo-echo, and mixing
 *  (fixed / interpolated resampling / DPCM / reverse via _Unk1). */
export function SoundMainRAM(
  soundInfo: SoundInfo,
  dmaCounter: number,
  cur: number,
  samplesPerVBlank: number,
  deadline: number,
): void {
  const buf = soundInfo.pcmBuffer;
  const reverbLvl = soundInfo.reverb; // r3

  if (reverbLvl !== 0) {
    // ── SoundMainRAM_Reverb (ARM, l.96-118): mixes the slice with the
    // « next » slice (or the start of the buffer when dmaCounter == 2).
    let r7 = dmaCounter === 2 ? 0 : cur + samplesPerVBlank;
    let r5 = cur;
    for (let n = samplesPerVBlank; n > 0; n--) {
      let s = buf[r5 + PCM_DMA_BUF_SIZE] + buf[r5] + buf[r7 + PCM_DMA_BUF_SIZE] + buf[r7];
      r7++;
      s = Math.imul(s, reverbLvl) >> 9;
      if (s & 0x80) s += 1; // asymmetric rounding of the .s (tst 0x80 / addne 1)
      buf[r5 + PCM_DMA_BUF_SIZE] = s;
      buf[r5] = s;
      r5++;
    }
  } else {
    // ── SoundMainRAM_NoReverb (l.120-145): zero-fill of both halves.
    buf.fill(0, cur, cur + samplesPerVBlank);
    buf.fill(0, cur + PCM_DMA_BUF_SIZE, cur + PCM_DMA_BUF_SIZE + samplesPerVBlank);
  }

  // _081DCF36
  const divFreq = soundInfo.divFreq; // r12
  const maxChans = soundInfo.maxChans;

  chanLoop:
  for (let chanIdx = 0; chanIdx < maxChans; chanIdx++) {
    const chan = soundInfo.chans[chanIdx]; // r4
    const wav = chan.wav; // r3

    // Scanline deadline (l.156-167) — dead while maxLines == 0.
    if (deadline !== 0) {
      let vcount = gSoundIoRam[REG_OFFSET_VCOUNT];
      if (vcount < VCOUNT_VBLANK) vcount += TOTAL_SCANLINES;
      if (vcount >= deadline) break; // b _081DD24A
    }

    let status = chan.statusFlags; // r6
    if (!(status & SOUND_CHANNEL_SF_ON)) continue; // _081DD240

    // ── ADSR envelope + pseudo-echo (l.177-263) ──
    let envVol: number; // r5
    let doAttack = false;
    if (status & SOUND_CHANNEL_SF_START) {
      if (status & SOUND_CHANNEL_SF_STOP) { // _081DCFB0: kill before start
        chan.statusFlags = 0;
        continue;
      }
      status = SOUND_CHANNEL_SF_ENV_ATTACK;
      chan.statusFlags = status;
      chan.currentPointer = (wav + WAVE_DATA_HEADER_SIZE + chan.count) >>> 0;
      chan.count = (rdU32(wav + WAVE_DATA_OFF_SIZE) - chan.count) | 0;
      envVol = 0;
      chan.envelopeVolume = 0;
      chan.fw = 0;
      if (rdU8(wav + WAVE_DATA_OFF_FLAGS) & WAVE_DATA_FLAG_LOOP) {
        status |= SOUND_CHANNEL_SF_LOOP;
        chan.statusFlags = status;
      }
      doAttack = true; // b _081DCFF8
    } else {
      envVol = chan.envelopeVolume;
      if (status & SOUND_CHANNEL_SF_IEC) {
        // pseudo-echo in progress (l.210-213): bhi on (length - 1).
        const before = chan.pseudoEchoLength;
        chan.pseudoEchoLength = (before - 1) & 0xff;
        if (before - 1 <= 0) { // _081DCFB0
          chan.statusFlags = 0;
          continue;
        }
      } else if (status & SOUND_CHANNEL_SF_STOP) {
        // release (l.218-227)
        envVol = (envVol * chan.release) >> 8;
        if (envVol <= chan.pseudoEchoVolume) {
          // _081DCFC8: switch to pseudo-echo
          envVol = chan.pseudoEchoVolume;
          if (envVol === 0) {
            chan.statusFlags = 0;
            continue;
          }
          status |= SOUND_CHANNEL_SF_IEC;
          chan.statusFlags = status;
        }
      } else if ((status & SOUND_CHANNEL_SF_ENV) === SOUND_CHANNEL_SF_ENV_DECAY) {
        // decay (l.236-251)
        envVol = (envVol * chan.decay) >> 8;
        const sustain = chan.sustain;
        if (envVol <= sustain) {
          envVol = sustain;
          if (envVol === 0) {
            // _081DCFC8: null sustain → direct pseudo-echo
            envVol = chan.pseudoEchoVolume;
            if (envVol === 0) {
              chan.statusFlags = 0;
              continue;
            }
            status |= SOUND_CHANNEL_SF_IEC;
            chan.statusFlags = status;
          } else {
            status = (status - 1) & 0xff; // DECAY → SUSTAIN
            chan.statusFlags = status;
          }
        }
      } else if ((status & SOUND_CHANNEL_SF_ENV) === SOUND_CHANNEL_SF_ENV_ATTACK) {
        doAttack = true; // _081DCFF8
      }
      // SUSTAIN: envVol unchanged.
    }
    if (doAttack) {
      envVol += chan.attack;
      if (envVol >= 0xff) {
        envVol = 0xff;
        status = (status - 1) & 0xff; // ATTACK → DECAY
        chan.statusFlags = status;
      }
    }

    // _081DD006: effective volumes. The .s reads [soundInfo +
    // o_SoundChannel_release(=7)] = o_SoundInfo_masterVolume (an offset coincidence
    // exploited by the asm) → masterVolume.
    chan.envelopeVolume = envVol & 0xff;
    envVol = ((soundInfo.masterVolume + 1) * envVol) >> 4;
    chan.envelopeVolumeRight = ((chan.rightVolume * envVol) >> 8) & 0xff;
    chan.envelopeVolumeLeft = ((chan.leftVolume * envVol) >> 8) & 0xff;

    // Loop info ([sp,0x10]/[sp,0xC], l.278-289).
    let loopLen = status & SOUND_CHANNEL_SF_LOOP;
    let loopStartPtr = 0;
    if (loopLen !== 0) {
      const ls = rdU32(wav + WAVE_DATA_OFF_LOOP_START);
      loopStartPtr = (wav + WAVE_DATA_HEADER_SIZE + ls) >>> 0;
      loopLen = (rdU32(wav + WAVE_DATA_OFF_SIZE) - ls) | 0;
    }

    // ── Mixing (ARM _081DD044-) ──
    let r5 = cur; // [sp,0x8]: slice base for this channel
    let count = chan.count | 0; // r2
    let ptr = chan.currentPointer >>> 0; // r3
    let fw = chan.fw >>> 0; // r9
    const volR = chan.envelopeVolumeRight; // r10
    const volL = chan.envelopeVolumeLeft; // r11

    if (chan.type & (TONEDATA_TYPE_CMP | TONEDATA_TYPE_REV)) {
      const r = SoundMainRAM_Unk1(
        chan, buf, cur, samplesPerVBlank, divFreq, loopLen, volR, volL, fw, count, ptr,
      );
      chan.fw = r.fw >>> 0; // b _081DD228: fw then count/currentPointer
      chan.count = r.count | 0;
      chan.currentPointer = r.ptr >>> 0;
      continue;
    }

    let r8local = samplesPerVBlank; // r8: samples remaining in the frame
    let sub = 0;
    const mix = (s: number): void => {
      buf[r5 + sub] += (volR * s) >> 8;
      buf[r5 + sub + PCM_DMA_BUF_SIZE] += (volL * s) >> 8;
    };

    if (chan.type & TONEDATA_TYPE_FIX) {
      // ── _081DD07C: fixed frequency (1 source sample = 1 output sample) ──
      fixedOuter:
      while (true) {
        if (count > 4) {
          count = (count - r8local) | 0;
          let rel = 0; // r9 reused: frame remainder after end of wave
          if (count <= 0) {
            rel = r8local;
            count = (count + r8local) | 0;
            r8local = count - 4;
            rel = rel - r8local;
            count &= 3;
            if (count === 0) count = 4;
          }
          do { // _081DD0A8: blocks of 4 samples without end test
            for (sub = 0; sub < 4; sub++) mix(s8(gSoundMemory[adr(ptr + sub)]));
            ptr = (ptr + 4) >>> 0;
            r5 += 4;
            r8local -= 4;
          } while (r8local > 0);
          r8local += rel;
          if (r8local === 0) break; // → _081DD22C
        }
        // _081DD0EC: tail sample by sample (end of wave possible)
        while (true) {
          for (sub = 0; sub < 4; sub++) {
            mix(s8(gSoundMemory[adr(ptr)]));
            ptr = (ptr + 1) >>> 0;
            count = (count - 1) | 0;
            if (count === 0) {
              if (loopLen !== 0) { // _081DD164: loop
                count = loopLen;
                ptr = loopStartPtr;
              } else { // _081DD174: stop (per-byte flush: no-op)
                chan.statusFlags = 0;
                continue chanLoop; // without stores (b _081DD234)
              }
            }
          }
          r5 += 4;
          r8local -= 4;
          if (r8local > 0) continue fixedOuter; // bgt _081DD07C
          break fixedOuter; // → _081DD22C
        }
      }
      chan.count = count | 0; // _081DD22C (fw not stored in fixed)
      chan.currentPointer = ptr >>> 0;
      continue;
    }

    // ── _081DD19C: resampling with linear interpolation ──
    const step = Math.imul(divFreq, chan.frequency) >>> 0; // mul r4, r12, r1
    let cur0 = s8(gSoundMemory[adr(ptr)]); // ldrsb r0, [r3]
    ptr = (ptr + 1) >>> 0;
    let delta = s8(gSoundMemory[adr(ptr)]) - cur0; // r1 = next - cur
    resampOuter:
    while (true) { // _081DD1B4
      for (sub = 0; sub < 4; sub++) { // _081DD1BC
        const interp = (cur0 + (Math.imul(fw, delta) >> 23)) | 0;
        mix(interp);
        fw = (fw + step) >>> 0;
        const adv = fw >>> 23;
        if (adv !== 0) {
          fw = (fw & ~0x3f800000) >>> 0; // bic bits 23-29
          count = (count - adv) | 0;
          if (count <= 0) {
            // _081DD134: end of wave
            if (loopLen === 0) { // _081DD158 → _081DD174 : stop
              chan.statusFlags = 0;
              continue chanLoop;
            }
            let lr = (0 - count) | 0; // rsb lr, r2, 0
            while (true) { // _081DD148
              count = (count + loopLen) | 0;
              if (count > 0) break;
              lr = (lr - loopLen) | 0;
            }
            // b _081DD1FC (Z=0 ⇒ ldrsbne executed):
            ptr = (loopStartPtr + lr) >>> 0;
            cur0 = s8(gSoundMemory[adr(ptr)]);
            ptr = (ptr + 1) >>> 0;
            delta = s8(gSoundMemory[adr(ptr)]) - cur0;
          } else {
            let a = adv - 1; // subs lr, 1
            if (a === 0) {
              cur0 = (cur0 + delta) | 0; // addeq r0, r0, r1 (ldrsbne skipped)
            } else { // _081DD1FC
              ptr = (ptr + a) >>> 0;
              cur0 = s8(gSoundMemory[adr(ptr)]);
            }
            ptr = (ptr + 1) >>> 0;
            delta = s8(gSoundMemory[adr(ptr)]) - cur0;
          }
        }
      }
      r5 += 4;
      r8local -= 4;
      if (r8local <= 0) break; // bgt _081DD1B4
    }
    ptr = (ptr - 1) >>> 0; // sub r3, 1 (r3 pointed at next)
    chan.fw = fw >>> 0; // _081DD228
    chan.count = count | 0; // _081DD22C
    chan.currentPointer = ptr >>> 0;
  }

  // _081DD24A : unlock.
  soundInfo.ident = ID_NUMBER;
}

/** 1:1 `SoundMainRAM_Unk1` (m4a_1.s:469-667): mixing of the DPCM
 *  compressed (TONEDATA_TYPE_CMP) and/or played backwards (TONEDATA_TYPE_REV).
 *  Returns the registers the caller stores (b _081DD228: fw/count/ptr). */
export function SoundMainRAM_Unk1(
  chan: SoundChannel,
  buf: Int8Array,
  cur: number,
  samplesPerVBlank: number,
  divFreq: number,
  loopLen: number,
  volR: number,
  volL: number,
  fw: number,
  count: number,
  ptr: number,
): { fw: number; count: number; ptr: number } {
  const wav = chan.wav; // ldr r6, [r4, wav]
  let status = chan.statusFlags;
  if (!(status & SOUND_CHANNEL_SF_SPECIAL)) {
    // First frame of the channel: pointer conversions (l.475-491).
    status |= SOUND_CHANNEL_SF_SPECIAL;
    chan.statusFlags = status;
    if (chan.type & TONEDATA_TYPE_REV) {
      // ptr mirrored from the end: wav*2 + size + 0x20 - ptr.
      ptr = ((rdU32(wav + WAVE_DATA_OFF_SIZE) + (wav << 1) + 0x20) - ptr) >>> 0;
      chan.currentPointer = ptr;
    }
    if (rdU16(wav + WAVE_DATA_OFF_TYPE) !== 0) {
      // compressed: the pointer becomes an OFFSET into the decoded samples.
      ptr = (ptr - wav - 0x10) >>> 0;
      chan.currentPointer = ptr;
    }
  }
  // push {r8,r12,lr}; the lsl 16 of the volumes are absorbed by the model
  // per-byte (cf. batch 2 banner).
  let step: number;
  if (chan.type & TONEDATA_TYPE_FIX) step = 0x800000;
  else step = Math.imul(divFreq, chan.frequency) >>> 0;

  let remaining = samplesPerVBlank; // [sp] (push slot): frame counter
  let r5 = cur;
  let sub = 0;
  const mix = (s: number): void => {
    buf[r5 + sub] += (volR * s) >> 8;
    buf[r5 + sub + PCM_DMA_BUF_SIZE] += (volL * s) >> 8;
  };
  const stop = (): { fw: number; count: number; ptr: number } => {
    // _081DD4F4: stop + partial flush (no-op per-byte).
    chan.statusFlags = 0;
    return { fw, count, ptr };
  };

  if (rdU16(wav + WAVE_DATA_OFF_TYPE) !== 0) {
    // ── COMPRESSED samples: reads via SoundMainRAM_Unk2 ──
    // 32-bit str on o_SoundChannel_xpi: covers xpi+xpc; xpi here carries the
    // whole u32 value (block number, 0xFF000000 = invalid cache).
    chan.xpi = 0xff000000;
    if (!(chan.type & TONEDATA_TYPE_REV)) {
      // _081DD308: forward
      let cur0 = SoundMainRAM_Unk2(chan, ptr);
      ptr = (ptr + 1) >>> 0;
      let delta = SoundMainRAM_Unk2(chan, ptr) - cur0;
      while (true) {
        for (sub = 0; sub < 4; sub++) { // _081DD310
          const interp = (cur0 + (Math.imul(fw, delta) >> 23)) | 0;
          mix(interp);
          fw = (fw + step) >>> 0;
          const adv = fw >>> 23;
          if (adv !== 0) {
            fw = (fw & ~0x3f800000) >>> 0;
            count = (count - adv) | 0;
            if (count <= 0) {
              // _081DD398: end of wave
              if (loopLen === 0) return stop(); // [sp,0x1C] == 0 → _081DD4F4
              let lr = (0 - count) | 0;
              while (true) { // _081DD3B0
                count = (count + loopLen) | 0;
                if (count > 0) break;
                lr = (lr - loopLen) | 0;
              }
              // → _081DD358: loopStart + lr offset, re-read cur/next.
              ptr = (rdU32(wav + WAVE_DATA_OFF_LOOP_START) + lr) >>> 0;
              cur0 = SoundMainRAM_Unk2(chan, ptr);
              ptr = (ptr + 1) >>> 0; // _081DD364
              delta = SoundMainRAM_Unk2(chan, ptr) - cur0;
            } else {
              const a = adv - 1; // subs lr, 1
              if (a === 0) {
                cur0 = (cur0 + delta) | 0; // add r0, r1 ; b _081DD364
              } else { // _081DD358
                ptr = (ptr + a) >>> 0;
                cur0 = SoundMainRAM_Unk2(chan, ptr);
              }
              ptr = (ptr + 1) >>> 0; // _081DD364
              delta = SoundMainRAM_Unk2(chan, ptr) - cur0;
            }
          }
        }
        r5 += 4;
        remaining -= 4;
        if (remaining <= 0) { // bgt _081DD308
          ptr = (ptr - 1) >>> 0; // sub r3, 1
          return { fw, count, ptr }; // _081DD4F0
        }
      }
    }
    // _081DD3C0: compressed reverse (no loop-back)
    ptr = (ptr - 1) >>> 0;
    let cur0 = SoundMainRAM_Unk2(chan, ptr);
    ptr = (ptr - 1) >>> 0;
    let delta = SoundMainRAM_Unk2(chan, ptr) - cur0;
    while (true) {
      for (sub = 0; sub < 4; sub++) { // _081DD3E0
        const interp = (cur0 + (Math.imul(fw, delta) >> 23)) | 0;
        mix(interp);
        fw = (fw + step) >>> 0;
        const adv = fw >>> 23;
        if (adv !== 0) {
          fw = (fw & ~0x3f800000) >>> 0;
          count = (count - adv) | 0;
          if (count <= 0) return stop(); // ble _081DD4F4
          const a = adv - 1;
          if (a === 0) {
            cur0 = (cur0 + delta) | 0; // add r0, r1 ; b _081DD434
          } else { // _081DD428
            ptr = (ptr - a) >>> 0;
            cur0 = SoundMainRAM_Unk2(chan, ptr);
          }
          ptr = (ptr - 1) >>> 0; // _081DD434
          delta = SoundMainRAM_Unk2(chan, ptr) - cur0;
        }
      }
      r5 += 4;
      remaining -= 4;
      if (remaining <= 0) { // bgt _081DD3D8
        ptr = (ptr + 2) >>> 0; // add r3, 2
        return { fw, count, ptr };
      }
    }
  }

  // _081DD468: uncompressed — only the reverse case arrives here (Unk1 ⇒ CMP|REV).
  if (!(chan.type & TONEDATA_TYPE_REV)) return { fw, count, ptr }; // beq _081DD4F0

  ptr = (ptr - 1) >>> 0; // ldrsb r0, [r3, -1]!
  let cur0 = s8(gSoundMemory[adr(ptr)]);
  let delta = s8(gSoundMemory[adr(ptr - 1)]) - cur0; // ldrsb r1, [r3, -1] (no wb)
  while (true) { // _081DD480
    for (sub = 0; sub < 4; sub++) { // _081DD488
      const interp = (cur0 + (Math.imul(fw, delta) >> 23)) | 0;
      mix(interp);
      fw = (fw + step) >>> 0;
      const adv = fw >>> 23;
      if (adv !== 0) {
        fw = (fw & ~0x3f800000) >>> 0;
        count = (count - adv) | 0;
        if (count <= 0) return stop(); // ble _081DD4F4
        ptr = (ptr - adv) >>> 0; // ldrsb r0, [r3, -lr]!
        cur0 = s8(gSoundMemory[adr(ptr)]);
        delta = s8(gSoundMemory[adr(ptr - 1)]) - cur0;
      }
    }
    r5 += 4;
    remaining -= 4;
    if (remaining <= 0) { // bgt _081DD480
      ptr = (ptr + 1) >>> 0; // add r3, 1
      return { fw, count, ptr };
    }
  }
}

/** 1:1 `SoundMainRAM_Unk2` (m4a_1.s:670-709): reads the DPCM sample at the offset
 *  `pos` — decodes the 64-sample block (1 raw sample + 63 nibble deltas via
 *  gDeltaEncodingTable, 0x21 bytes/block) into sDecodingBuffer if the cache
 *  (chan.xpi = block number) doesn't already hold it. */
export function SoundMainRAM_Unk2(chan: SoundChannel, pos: number): number {
  const blockNum = pos >>> 6;
  if (blockNum !== chan.xpi) {
    chan.xpi = blockNum;
    let src = (chan.wav + 0x10 + blockNum * 0x21) >>> 0;
    let out = 0;
    let acc = gSoundMemory[adr(src)]; // 1st raw sample
    src = (src + 1) >>> 0;
    sDecodingBuffer[out++] = acc;
    let byteVal = gSoundMemory[adr(src)];
    src = (src + 1) >>> 0;
    let n = 0x40; // r7
    while (true) { // b _081DD57C: LOW nibble of the 1st byte, then high/low
      acc = (acc + gDeltaEncodingTable[byteVal & 0xf]) & 0xff;
      sDecodingBuffer[out++] = acc;
      n -= 2;
      if (n <= 0) break; // bgt _081DD568
      byteVal = gSoundMemory[adr(src)];
      src = (src + 1) >>> 0;
      acc = (acc + gDeltaEncodingTable[byteVal >> 4]) & 0xff;
      sDecodingBuffer[out++] = acc;
    }
  }
  return s8(sDecodingBuffer[pos & 0x3f]); // ldrsb
}

/** 1:1 `m4aSoundVSync` (m4a_1.s:1070-1127): countdown of the DMA double buffer.
 *  Called on each VCount intr (main.c:386, VCountIntr) — when the counter
 *  reaches 0, reloads pcmDmaPeriod. The DMA1/DMA2 FIFO re-arm (REG_DMA*)
 *  is pure hardware: the worklet will consume pcmBuffer directly (worklet
 *  batch), nothing else to emulate here. */
export function m4aSoundVSync(): void {
  const soundInfo = _soundInfoPtr;
  if (!soundInfo) return;
  // ident ∈ {ID_NUMBER, ID_NUMBER+1}: accepts the lock set by SoundMain.
  if (((soundInfo.ident - ID_NUMBER) >>> 0) > 1) return;
  const before = soundInfo.pcmDmaCounter;
  soundInfo.pcmDmaCounter = (before - 1) & 0xff;
  if (before - 1 > 0) return; // bgt Done
  soundInfo.pcmDmaCounter = soundInfo.pcmDmaPeriod;
}
