/**
 * dev-audio-tools.ts — LIVE diagnostics for the NATIVE m4a sound engine (devtools v2).
 *
 * Born of the "no more sound" debugging (2026-07-11): when the sound drops at the user's,
 * the cause is INVISIBLE without tooling (ctx suspended? arbiter muted? worklet
 * dead? fallback clock?). This module shows EVERYTHING in real time in the
 * F2 sidebar (Audio category) and provides the rescue button 🚑.
 *
 * Console (dev.cmd parity): dev.cmd('audio.unmute') · dev.cmd('audio.status')
 * · dev.cmd('audio.test') · dev.cmd('audio.psgGain', {v: 16}) · __m4aLog().
 */
import { registerCommands, registerView } from './registry';
import { getAudioDebugState } from '../m4a/audio-context';
import { forceClaimFocus, forceMute, isArbiterMuted } from '../m4a/audio-arbiter';
import { getAudioLog } from '../m4a/audio-log';
import { gMPlayInfo_BGM, gMPlayInfo_SE1, gMPlayInfo_SE2, gMPlayInfo_SE3 } from '../../src/m4a';
import { M4A_NATIVE } from '../m4a/native';

interface M4aStats {
  wr: number; rd: number; underruns: number;
  psgEnergy: number; dsEnergy: number; triggers: number;
}

interface NativeState {
  node: AudioWorkletNode | null;
  fallbackDriving: boolean;
  framesProduced?: number;
  pumpErrors?: number;
  lastPumpError?: string;
}

function nativeState(): NativeState | null {
  return ((globalThis as Record<string, unknown>).__m4aNativeState as NativeState) ?? null;
}

function lastStats(): M4aStats | null {
  return ((globalThis as Record<string, unknown>).__m4aStats as M4aStats) ?? null;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

function playerLine(name: string, p: { status: number; songHeader: number }): string {
  const st = p.status >>> 0;
  const active = (st & 0xffff) !== 0 && !(st & 0x80000000);
  const paused = (st & 0x80000000) !== 0;
  const badge = active ? '▶' : paused ? '⏸' : '—';
  return `${name} ${badge} st=0x${st.toString(16)}${p.songHeader ? ` sh=0x${(p.songHeader >>> 0).toString(16)}` : ''}`;
}

/** Full dump (returned by audio.status — copyable for Claude). */
function audioStatus(): Record<string, unknown> {
  const dbg = getAudioDebugState();
  const ns = nativeState();
  const s = lastStats();
  return {
    mode: M4A_NATIVE ? 'native' : 'legacy (?m4a-legacy)',
    ctx: dbg.ctxState,
    sampleRate: dbg.sampleRate,
    arbiter: isArbiterMuted() ? 'MUTED' : 'audible',
    arbiterGain: +dbg.arbiterGain.toFixed(3),
    masterVolume: dbg.masterVolume,
    worklet: ns?.node ? 'mounted' : 'absent',
    clock: ns?.fallbackDriving ? 'FALLBACK (audio off)' : 'audio-drive',
    ring: s ? { level: s.wr - s.rd, underruns: s.underruns } : null,
    // frames no longer advancing between two dumps = dead pump; errors>0 = the
    // exact failure is in `failure` (and in the log "PUMP FAILURE").
    pump: {
      frames: ns?.framesProduced ?? 0,
      errors: ns?.pumpErrors ?? 0,
      ...(ns?.lastPumpError ? { failure: ns.lastPumpError } : {}),
    },
    energies: s ? { psg: Math.round(s.psgEnergy), ds: Math.round(s.dsEnergy) } : null,
    players: {
      bgm: { st: (gMPlayInfo_BGM.status >>> 0).toString(16), sh: (gMPlayInfo_BGM.songHeader >>> 0).toString(16) },
      se1: { st: (gMPlayInfo_SE1.status >>> 0).toString(16) },
      se2: { st: (gMPlayInfo_SE2.status >>> 0).toString(16) },
      se3: { st: (gMPlayInfo_SE3.status >>> 0).toString(16) },
    },
    log: getAudioLog().slice(-12).map((e) => `${e.wall} ${e.event}${e.detail ? ` — ${e.detail}` : ''}`),
  };
}

export function registerNativeAudioDevtools(): void {
  registerView({
    id: 'audio.native',
    category: 'audio',
    label: '🎛 Native engine (live)',
    description: 'Full state of the sound chain: context, arbiter, worklet, players, log.',
    mount: () => { /* entire rendering in update */ },
    update: (el) => {
      const dbg = getAudioDebugState();
      const ns = nativeState();
      const s = lastStats();
      ns?.node?.port.postMessage({ t: 'stats' }); // refreshes for the next tick

      const muted = isArbiterMuted();
      const ctxBad = dbg.ctxState !== 'running';
      const rows: string[] = [];
      rows.push(`<div class="dv2-kv">CTX <b style="color:${ctxBad ? '#f66' : '#6f6'}">${esc(dbg.ctxState)}</b>`
        + ` · ${dbg.sampleRate || '—'} Hz · worklet ${ns?.node ? '✓' : '<b style="color:#f66">absent</b>'}`
        + ` · clock ${ns?.fallbackDriving ? '<b style="color:#fa0">FALLBACK</b>' : 'audio'}</div>`);
      rows.push(`<div class="dv2-kv">Arbiter <b style="color:${muted ? '#f66' : '#6f6'}">${muted ? 'MUTED' : 'audible'}</b>`
        + ` · gain=${dbg.arbiterGain.toFixed(2)} · volume=${dbg.masterVolume.toFixed(2)}</div>`);
      if (s) {
        rows.push(`<div class="dv2-kv">Ring ${s.wr - s.rd}/64 · underruns=${s.underruns}`
          + ` · E psg=${Math.round(s.psgEnergy / 1000)}k ds=${Math.round(s.dsEnergy / 1000)}k</div>`);
      }
      rows.push(`<div class="dv2-kv dv2-dim">${esc(playerLine('BGM', gMPlayInfo_BGM))} · ${esc(playerLine('SE1', gMPlayInfo_SE1))}`
        + ` · ${esc(playerLine('SE2', gMPlayInfo_SE2))} · ${esc(playerLine('SE3', gMPlayInfo_SE3))}</div>`);
      const log = getAudioLog().slice(-8);
      rows.push(`<div class="dv2-kv dv2-dim" style="white-space:pre-line">${log.length
        ? log.map((e) => esc(`${e.wall.slice(3)} ${e.event}${e.detail ? ` — ${e.detail}` : ''}`)).join('\n')
        : '(log empty)'}</div>`);
      el.innerHTML = rows.join('');
    },
  });

  registerCommands([
    {
      id: 'audio.unmute',
      category: 'audio',
      label: '🚑 Restore sound (unmute + resume)',
      description: 'Rescue: unmutes the arbiter, takes back audio focus and resumes the context.',
      run: async () => {
        forceClaimFocus();
        const ns = nativeState();
        const ctx = ns?.node?.context as AudioContext | undefined;
        if (ctx && ctx.state === 'suspended') {
          try { await ctx.resume(); } catch { /* hangs without a gesture — the next click will take it */ }
        }
        return audioStatus();
      },
    },
    {
      id: 'audio.status',
      category: 'audio',
      label: '📋 Full state (dump)',
      description: 'JSON dump of the whole sound chain + log — to copy for Claude.',
      run: () => audioStatus(),
    },
    {
      id: 'audio.mute',
      category: 'audio',
      label: '🔇 Mute this instance',
      description: 'Cuts the output stage of THIS instance (the multi-instance arbiter).',
      run: () => { forceMute(); return audioStatus(); },
    },
    {
      id: 'audio.test',
      category: 'audio',
      label: '🎧 Guided listening test (20 s)',
      description: 'Plays each sound family spaced out: title, PSG blast, beep, cry, fanfare.',
      run: () => {
        const t = (globalThis as { __m4aTest?: () => void }).__m4aTest;
        if (!t) return 'native engine absent';
        t();
        return 'sequence started — watch the console for the steps';
      },
    },
    {
      id: 'audio.psgGain',
      category: 'audio',
      label: '🎚 PSG gain (default 16)',
      description: 'Level of the Game Boy channels (square/wave/noise). GBATEK strict=4, default=16.',
      args: [{ name: 'v', kind: 'number', label: 'gain', default: 16 }],
      run: (args) => {
        const v = Number(args.v ?? 16);
        const ns = nativeState();
        ns?.node?.port.postMessage({ t: 'psgGain', v });
        return `PSG_GAIN = ${v}`;
      },
    },
  ]);
}
