/**
 * dev-gfx-tools.ts — reusable GRAPHICS probes, exposed on `window.dev.gfx`.
 *
 * Born from the Pokédex diagnostic sessions (2026-07) where these probes were retyped by
 * hand in preview_eval at every bug: they become the standard tooling.
 * Repairing/extending the tooling is part of the job (WORKING-MODE).
 *
 * PRINCIPLE: read the LIVE state via `globalThis.__rt` (never dyn import() —
 * fresh Vite instance ≠ live runtime, known trap). Observe-only except film()
 * which puts a DOM overlay (removable via filmClear()).
 *
 *   dev.gfx.oam(all?)          → compact sprite dump (x,y,x2,y2,tile,pal,prio,SUB,cb)
 *   dev.gfx.tile(cb, id, bpp?) → a VRAM tile as ASCII (indices) + stats
 *   dev.gfx.objTile(id)        → same but OBJ VRAM
 *   dev.gfx.bgRow(bg, row)     → tilemap entries of a row (tileId:palette)
 *   dev.gfx.palBank(kind,bank) → 16 RGB15 hex colors of a bank ('bg'|'obj')
 *   dev.gfx.lum(x?,y?,w?,h?)   → average luminance of a canvas area (fades)
 *   dev.gfx.film(opts?)        → mosaic of N rAF frames as an overlay (transitions!)
 *   dev.gfx.filmClear()        → removes the film overlay
 *   dev.gfx.findColor(rgb,tol) → where a color appears on the canvas (geometry)
 *   dev.gfx.affineTest(start?) → AFFINE BG exerciser (mode 1 + animated SetBgAffine,
 *                                rotation+zoom; affineTest(false) stops + restores)
 *
 * Proven recipes:
 *   - Glitching transition → dev.gfx.film({frames: 12, every: 2}) THEN trigger
 *     the transition within ~a second; 1 screenshot reads the 12 frames at once.
 *   - Suspect fade → sample dev.gfx.lum() over time (0 = black).
 *   - Corrupt sprite → dev.gfx.oam() for tile/sub/prio, then dev.gfx.objTile(tile).
 *   - "What references these tiles?" → dev.gfx.bgRow(bg, row).
 */
import type { DecompRuntime } from '../runtime/decomp-runtime';

type Rt = DecompRuntime & {
  gba: {
    vram: Uint8Array;
    objVram: Uint8Array;
    bg(n: 0 | 1 | 2 | 3): { tilemap: Uint16Array; config: Record<string, unknown> };
    palette: {
      getBgRgba(bank: number, idx: number, mode: number): readonly [number, number, number, number];
      getObjRgba(bank: number, idx: number, mode: number): readonly [number, number, number, number];
    };
    oam: Array<Record<string, number | boolean> | undefined>;
  };
};

function rt(): Rt | null {
  return ((globalThis as { __rt?: Rt }).__rt) ?? null;
}

function gameCanvas(): HTMLCanvasElement | null {
  return (document.querySelector('#game canvas') ?? document.querySelector('canvas')) as HTMLCanvasElement | null;
}

/** Copies the game canvas (WebGL or 2d) into a readable 2d context. */
function snap2d(): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const src = gameCanvas();
  if (!src) return null;
  const oc = document.createElement('canvas');
  oc.width = src.width; oc.height = src.height;
  const ctx = oc.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(src, 0, 0);
  return { ctx, w: oc.width, h: oc.height };
}

// ─── OAM dump ─────────────────────────────────────────────────────────────────

function oam(all = false): Array<Record<string, unknown>> {
  const r = rt();
  if (!r) return [];
  const out: Array<Record<string, unknown>> = [];
  for (let i = 0; i < r.gSprites.length; i++) {
    const s = r.gSprites[i] as unknown as Record<string, unknown> | undefined;
    if (!s || !s.inUse) continue;
    if (!all && s.invisible) continue;
    const o = r.gba.oam[(s.oamIndex as number) ?? -1];
    out.push({
      id: i, x: s.x, y: s.y, x2: s.x2, y2: s.y2,
      tile: o?.tileId ?? '—', pal: o?.paletteBank ?? '—',
      prio: o?.priority ?? '—', sub: s.subpriority,
      aff: s.affineMode || undefined, mtx: s.affineMode ? s.matrixNum : undefined,
      inv: s.invisible || undefined,
      cb: (s.callback as { name?: string } | undefined)?.name ?? '—',
    });
  }
  return out;
}

// ─── Tiles VRAM ───────────────────────────────────────────────────────────────

function tileAscii(vram: Uint8Array, tileId: number, bpp: 4 | 8): { ascii: string; nonZero: number; indices: number[] } {
  const HEXC = '0123456789ABCDEF';
  const rows: string[] = [];
  const idxSet = new Set<number>();
  let nonZero = 0;
  if (bpp === 4) {
    const off = tileId * 32;
    for (let y = 0; y < 8; y++) {
      let row = '';
      for (let bx = 0; bx < 4; bx++) {
        const b = vram[off + y * 4 + bx];
        const lo = b & 0xf, hi = (b >> 4) & 0xf;
        row += (lo ? HEXC[lo] : '.') + (hi ? HEXC[hi] : '.');
        if (lo) { nonZero++; idxSet.add(lo); }
        if (hi) { nonZero++; idxSet.add(hi); }
      }
      rows.push(row);
    }
  } else {
    const off = tileId * 64;
    for (let y = 0; y < 8; y++) {
      let row = '';
      for (let x = 0; x < 8; x++) {
        const v = vram[off + y * 8 + x];
        row += v ? HEXC[v & 0xf] : '.';
        if (v) { nonZero++; idxSet.add(v); }
      }
      rows.push(row);
    }
  }
  return { ascii: rows.join('\n'), nonZero, indices: [...idxSet].sort((a, b) => a - b) };
}

/** BG VRAM tile: charBase (0-3) + tileId relative to the charBase. */
function tile(charBase: number, tileId: number, bpp: 4 | 8 = 4): { ascii: string; nonZero: number; indices: number[] } | null {
  const r = rt();
  if (!r) return null;
  const base = (charBase & 3) * 0x4000;
  const res = tileAscii(r.gba.vram.subarray(base), tileId, bpp);
  console.log(`charBase ${charBase} tile ${tileId} (${bpp}bpp) — ${res.nonZero} px non-0, indices [${res.indices}]\n${res.ascii}`);
  return res;
}

/** OBJ VRAM tile (tileId in 32-byte units, like 4bpp oam.tileId). */
function objTile(tileId: number, bpp: 4 | 8 = 4): { ascii: string; nonZero: number; indices: number[] } | null {
  const r = rt();
  if (!r) return null;
  const res = tileAscii(r.gba.objVram, tileId, bpp);
  console.log(`OBJ tile ${tileId} (${bpp}bpp) — ${res.nonZero} px non-0, indices [${res.indices}]\n${res.ascii}`);
  return res;
}

/** Tilemap row of a BG: "tileId:pal" ×32 (spot the ghost tiles). */
function bgRow(bg: 0 | 1 | 2 | 3, row: number): string[] {
  const r = rt();
  if (!r) return [];
  const tm = r.gba.bg(bg).tilemap;
  const out: string[] = [];
  for (let x = 0; x < 32; x++) {
    const e = tm[row * 32 + x];
    out.push(`${e & 0x3ff}${(e >> 12) ? ':' + (e >> 12) : ''}`);
  }
  return out;
}

// ─── Palettes ─────────────────────────────────────────────────────────────────

function palBank(kind: 'bg' | 'obj', bank: number): string[] {
  const r = rt();
  if (!r) return [];
  const out: string[] = [];
  for (let i = 0; i < 16; i++) {
    const [rr, gg, bb] = kind === 'bg'
      ? r.gba.palette.getBgRgba(bank, i, 0)
      : r.gba.palette.getObjRgba(bank, i, 0);
    out.push(`#${((rr << 16) | (gg << 8) | bb).toString(16).padStart(6, '0')}`);
  }
  return out;
}

// ─── Luminance (fades) ────────────────────────────────────────────────────────

/** Average luminance (0-765) of an area of the native 240×160 canvas. Default: central band. */
function lum(x = 0, y = 40, w = 240, h = 80): number {
  const s = snap2d();
  if (!s) return -1;
  const img = s.ctx.getImageData(x, y, Math.min(w, s.w - x), Math.min(h, s.h - y));
  let sum = 0, n = 0;
  for (let i = 0; i < img.data.length; i += 16) { sum += img.data[i] + img.data[i + 1] + img.data[i + 2]; n++; }
  return Math.round(sum / n);
}

/** Locates a color on the canvas: average x per row (geometry of a line/shape).
 *  rgb = [r,g,b], tol = tolerance per channel. */
function findColor(rgb: readonly [number, number, number], tol = 30): Array<{ y: number; xAvg: number; n: number }> {
  const s = snap2d();
  if (!s) return [];
  const rows = new Map<number, number[]>();
  const img = s.ctx.getImageData(0, 0, s.w, s.h);
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const o = (y * s.w + x) * 4;
      if (Math.abs(img.data[o] - rgb[0]) <= tol && Math.abs(img.data[o + 1] - rgb[1]) <= tol && Math.abs(img.data[o + 2] - rgb[2]) <= tol) {
        let a = rows.get(y); if (!a) { a = []; rows.set(y, a); }
        a.push(x);
      }
    }
  }
  return [...rows.entries()].map(([y, xs]) => ({ y, xAvg: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length), n: xs.length }));
}

// ─── Transition film (frame mosaic) ───────────────────────────────────────────

const FILM_ID = '__devGfxFilm';

/** Captures `frames` images (1 every `every` rAF) as a full-screen mosaic.
 *  Launch THEN trigger the transition. 1 screenshot = the whole sequence.
 *  Precise mode: `seconds` replaces `frames` → captures for S seconds at 1/every rAF
 *  (e.g. film({every:15, seconds:2}) = every 15 frames for 2 s ≈ 8 thumbnails). */
function film(opts: { frames?: number; every?: number; cols?: number; seconds?: number } = {}): string {
  const every = opts.every ?? 2;
  const frames = opts.seconds !== undefined
    ? Math.max(1, Math.ceil((opts.seconds * 60) / every))
    : (opts.frames ?? 12);
  const cols = opts.cols ?? 4;
  filmClear();
  const src = gameCanvas();
  if (!src) return 'canvas not found';
  const rows = Math.ceil(frames / cols);
  // Wrapper (id = FILM_ID for filmClear): canvas + ✕ cross at the TOP RIGHT of the
  // mosaic (the devtools panel is hidden behind it — the cross must be on top).
  const wrap = document.createElement('div');
  wrap.id = FILM_ID;
  wrap.style.cssText = 'position:fixed;top:0;left:0;z-index:2147483001;width:100vw;max-height:100vh;overflow:auto;';
  const mc = document.createElement('canvas');
  mc.width = 240 * cols; mc.height = 160 * rows;
  mc.style.cssText = 'display:block;background:#222;image-rendering:pixelated;width:100vw;';
  const closeBtn = document.createElement('button');
  closeBtn.textContent = '✕';
  closeBtn.title = 'Close the mosaic';
  closeBtn.style.cssText = 'position:fixed;top:8px;right:14px;z-index:2147483002;background:#c0392b;color:#fff;'
    + 'border:none;border-radius:4px;width:32px;height:32px;font-size:18px;cursor:pointer;box-shadow:0 1px 4px #000;';
  closeBtn.onclick = filmClear;
  wrap.appendChild(mc);
  wrap.appendChild(closeBtn);
  const ctx = mc.getContext('2d');
  if (!ctx) return '2d ctx unavailable';
  let raf = 0, f = 0;
  const t0 = performance.now();
  const tick = (): void => {
    if (raf % every === 0 && f < frames) {
      const x = (f % cols) * 240, y = Math.floor(f / cols) * 160;
      ctx.drawImage(src, x, y);
      ctx.strokeStyle = '#444';
      ctx.strokeRect(x + 0.5, y + 0.5, 239, 159);
      // SECONDS timestamp since launch (readable on each thumbnail).
      const sec = ((performance.now() - t0) / 1000).toFixed(2) + 's';
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(x + 2, y + 2, ctx.measureText(sec).width + 6, 14);
      ctx.fillStyle = '#ffe200';
      ctx.fillText(sec, x + 5, y + 13);
      f++;
    }
    raf++;
    if (f < frames) requestAnimationFrame(tick);
    else { document.body.appendChild(wrap); console.log(`[dev.gfx.film] ${frames} frames placed (1/${every} rAF) — ✕ cross or dev.gfx.filmClear() to remove`); }
  };
  requestAnimationFrame(tick);
  return `capture of ${frames} frames (1/${every} rAF) started — trigger the transition NOW`;
}

function filmClear(): void {
  document.getElementById(FILM_ID)?.remove();
}

// ─── AFFINE BG exercise test — dev.gfx.affineTest(start?) ────────────────────
// TOOLING (not 1:1): exercises the engine's COMPLETE AFFINE chain as
// the game takes it: real SetBgMode(1) (RMW DISPCNT bits 0-2) → BG2CNT 8bpp
// wraparound → 8bpp pattern + affine tilemap generated in code → rotation+zoom
// animation pushed EVERY frame by the REAL `SetBgAffine` (src/window.ts,
// bg.c:772) = video mode gate + BgAffineSet BIOS + 8× SetGpuReg BG2PA..BG2Y_H →
// affine branch of the compositor (internal reference registers GBATEK).
// Usage: launch on a stable screen (overworld idle), film via dev.gfx.film,
// then dev.gfx.affineTest(false) restores EVERYTHING (DISPCNT, BG2 config, VRAM,
// BG palette, matrix + refs). ⚠️ a scene change during the test can
// rewrite VRAM/palette under the pattern — relaunch on a calm screen.

interface AffineTestSaved {
  dispcnt: number;
  bg2cfg: Record<string, unknown>;
  refX: number;
  refY: number;
  matrix: { pa: number; pb: number; pc: number; pd: number };
  vramChar: Uint8Array;   // 16 KB @ charBase AT_CHAR_BASE
  vramMap: Uint8Array;    // 2 KB @ screenbase AT_MAP_BASE
  palFaded: Uint16Array;  // gPlttBufferFaded BG 0..255
  palUnfaded: Uint16Array;
}

const AT_CHAR_BASE = 1;    // charBase 1 = VRAM 0x4000 (16 KB = exactly 256 8bpp tiles of 64 B)
const AT_MAP_BASE = 30;    // screenbase 30 = VRAM 0xF000 (2 KB)
const AT_SCREEN_SIZE = 1;  // affine size 1 = 32×32 tiles = 256×256 px (GBATEK BGxCNT bits 14-15)

let _affineTestCb: (() => void) | null = null;
let _affineTestSaved: AffineTestSaved | null = null;
let _affineTestFrame = 0;
let _affineTestStarting = false;

function affineTest(start = true): string {
  const r = rt();
  if (!r) return 'runtime not found (__rt) — game not booted?';
  if (!start) return _affineTestStop(r);
  if (_affineTestCb || _affineTestStarting) return 'already active — dev.gfx.affineTest(false) to stop';
  _affineTestStarting = true;
  // LAZY resolution of the REAL src/window.ts: no early static import edge
  // from the devtools (TDZ bombs), the module is already in the graph → same
  // canonical instance. We READ no state from it (pure functions on getRuntime()).
  import('../../src/window')
    .then((win) => { _affineTestStart(r, win); })
    .catch((e) => console.error('[affineTest] import src/window failed:', e))
    .finally(() => { _affineTestStarting = false; });
  return 'starting… ([affineTest] logs to follow; dev.gfx.affineTest(false) = stop+restore)';
}

function _affineTestStart(r: Rt, win: typeof import('../../src/window')): void {
  const gba = r.gba;
  const cfg = gba.bg(2).config as unknown as Record<string, unknown> & {
    affineRefX: number; affineRefY: number;
  };

  // 1. COMPLETE backup of what we are going to touch.
  const palFaded = new Uint16Array(256);
  const palUnfaded = new Uint16Array(256);
  for (let i = 0; i < 256; i++) {
    palFaded[i] = r.gPlttBufferFaded.get(i);
    palUnfaded[i] = r.gPlttBufferUnfaded.get(i);
  }
  _affineTestSaved = {
    dispcnt: r.GetGpuReg(0x00),
    bg2cfg: { ...cfg },
    refX: cfg.affineRefX,
    refY: cfg.affineRefY,
    matrix: { ...(gba as { bgAffineMatrices: Array<{ pa: number; pb: number; pc: number; pd: number }> }).bgAffineMatrices[0] },
    vramChar: gba.vram.slice(AT_CHAR_BASE * 0x4000, AT_CHAR_BASE * 0x4000 + 0x4000),
    vramMap: gba.vram.slice(AT_MAP_BASE * 0x800, AT_MAP_BASE * 0x800 + 0x800),
    palFaded,
    palUnfaded,
  };

  // 2. Video mode 1 via the game's REAL SetBgMode (RMW DISPCNT bits 0-2, bg.c) —
  //    it is THE persistence test: the following RMWs must NOT lose it.
  win.SetBgMode(1);
  // BG2CNT (GBATEK "BGxCNT"): priority 0 (bits 0-1) · charBase (bits 2-3) ·
  // 8bpp (bit 7, mandatory in affine) · screenbase (bits 8-12) · wraparound
  // (bit 13 "Display Area Overflow") · size (bits 14-15).
  r.SetGpuReg(0x0C, (AT_CHAR_BASE << 2) | 0x80 | (AT_MAP_BASE << 8) | 0x2000 | (AT_SCREEN_SIZE << 14));
  // DISPCNT RMW: BG2 ON, BG0/1/3 OFF (pattern readability), OBJ/windows
  // unchanged. This RMW re-reads GetGpuReg(0) → it RE-TESTS that mode 1 held.
  r.SetGpuReg(0x00, (r.GetGpuReg(0x00) & ~(0x100 | 0x200 | 0x800)) | 0x400);

  // 3. 256-color BG test palette, via the game-visible path (gPlttBuffer*;
  //    immediate flush to gba.palette in case vblankCallback is NULL).
  const pal = new Uint16Array(256);
  for (let i = 0; i < 256; i++) {
    const r5 = (i & 0xF) * 2;          // red gradient on the macro-block's x
    const g5 = ((i >> 4) & 0xF) * 2;   // green gradient on y
    pal[i] = r5 | (g5 << 5) | (20 << 10); // constant blue (RGB15)
  }
  pal[0] = 0;         // index 0 = transparent (backdrop)
  pal[254] = 0;       // black diagonal (angle readability)
  pal[255] = 0x7FFF;  // white grid (tile edges = zoom readability)
  r.gPlttBufferFaded.setRange(0, pal);
  r.gPlttBufferUnfaded.setRange(0, pal);
  gba.palette.loadBgRange(0, pal);

  // 4. 256 generated 8bpp tiles: tile t = flat color t + white edge (255)
  //    + black diagonal (254). 64 B/tile (8bpp), 256 × 64 = 16 KB = whole charBase.
  const tiles = new Uint8Array(0x4000);
  for (let t = 0; t < 256; t++) {
    const off = t * 64;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        tiles[off + y * 8 + x] = (x === 0 || y === 0) ? 255 : (x === y ? 254 : t);
      }
    }
  }
  gba.vram.set(tiles, AT_CHAR_BASE * 0x4000);

  // 5. AFFINE 32×32 tilemap (= 256×256 px): entry = 8-bit tile number
  //    (port convention: 1 u8 entry per u16 of the view, see renderBgAffineScanline
  //    `& 0xFF` + gba.ts AFFINE_TILEMAP_ENTRIES). 16×16 2D gradient repeated 2×2 →
  //    rotation, zoom AND wraparound readable at a glance.
  const tm = gba.bg(2).tilemap;
  for (let ty = 0; ty < 32; ty++) {
    for (let tx = 0; tx < 32; tx++) {
      tm[ty * 32 + tx] = ((ty & 15) << 4) | (tx & 15);
    }
  }

  // 6. Rotation+zoom animation: frame hook (engine vblank) that pushes EVERY
  //    frame through the REAL SetBgAffine (the game's complete chain, no direct poke).
  _affineTestFrame = 0;
  const step = (): void => {
    const f = _affineTestFrame++;
    const angle = (f * 128) & 0xFFFF; // u16: 0x10000 = 1 turn → 1 turn / 512 frames ≈ 8.5 s
    // Q8.8 zoom: 256 = 1:1; animates 128..384 (±50 %), period 240 frames = 4 s.
    const scale = 256 + Math.round(128 * Math.sin((f * Math.PI) / 120));
    // srcCenter = center of the 256×256 map in 28.8 (128 px << 8); dispCenter = screen center.
    win.SetBgAffine(2, 128 << 8, 128 << 8, 120, 80, scale, scale, angle);
    if ((f % 120) === 0 && (r.GetGpuReg(0x00) & 7) !== 1) {
      console.error(`[affineTest] video mode LOST (DISPCNT=0x${r.GetGpuReg(0x00).toString(16).toUpperCase()}) — the SetBgMode RMW does not hold!`);
    }
  };
  _affineTestCb = step;
  gba.addVBlankCallback(step);
  step(); // sets PA..PD + X/Y before the next render (no identity frame)
  console.log(
    `[affineTest] ACTIVE — mode 1, BG2 affine 256×256 wraparound; rotation 1 turn/8.5 s + zoom ±50 %/4 s. `
    + `DISPCNT=0x${r.GetGpuReg(0x00).toString(16).toUpperCase()} (expected bits 0-2 = 1). `
    + `Film: dev.gfx.film({every:15, seconds:2}). Stop+restore: dev.gfx.affineTest(false)`,
  );
}

function _affineTestStop(r: Rt): string {
  if (!_affineTestCb) return 'affineTest not active';
  const gba = r.gba;
  gba.removeVBlankCallback(_affineTestCb);
  _affineTestCb = null;
  const s = _affineTestSaved;
  _affineTestSaved = null;
  if (!s) return 'stopped (no saved state?)';
  // Reverse restoration: VRAM, palettes, BG2 config, DISPCNT (mode/visibilities/
  // forced blank re-derived by applyDispCnt), then matrix + refs THROUGH THE REGISTERS
  // (keeps the runtime shadows _bgRefXL/H… consistent with the restored state).
  gba.vram.set(s.vramChar, AT_CHAR_BASE * 0x4000);
  gba.vram.set(s.vramMap, AT_MAP_BASE * 0x800);
  r.gPlttBufferFaded.setRange(0, s.palFaded);
  r.gPlttBufferUnfaded.setRange(0, s.palUnfaded);
  gba.palette.loadBgRange(0, s.palFaded);
  Object.assign(gba.bg(2).config, s.bg2cfg);
  r.SetGpuReg(0x00, s.dispcnt);
  r.SetGpuReg(0x20, s.matrix.pa & 0xFFFF);
  r.SetGpuReg(0x22, s.matrix.pb & 0xFFFF);
  r.SetGpuReg(0x24, s.matrix.pc & 0xFFFF);
  r.SetGpuReg(0x26, s.matrix.pd & 0xFFFF);
  r.SetGpuReg(0x28, s.refX & 0xFFFF);
  r.SetGpuReg(0x2A, (s.refX >> 16) & 0xFFFF);
  r.SetGpuReg(0x2C, s.refY & 0xFFFF);
  r.SetGpuReg(0x2E, (s.refY >> 16) & 0xFFFF);
  return `[affineTest] stopped — state restored (DISPCNT=0x${r.GetGpuReg(0x00).toString(16).toUpperCase()})`;
}

// ─── Installation on window.dev.gfx ──────────────────────────────────────────

export function installGfxTools(): void {
  const w = globalThis as unknown as { dev?: Record<string, unknown> };
  w.dev ??= {};
  w.dev.gfx = {
    oam, tile, objTile, bgRow, palBank, lum, findColor, film, filmClear, affineTest,
    help(): string {
      return [
        'dev.gfx — graphics probes (see the dev-gfx-tools.ts header for the recipes)',
        '  oam(all?)            dump active sprites (+invisible ones if all)',
        '  tile(charBase, id)   BG VRAM tile as ASCII',
        '  objTile(id)          OBJ VRAM tile as ASCII',
        '  bgRow(bg, row)       32 tilemap entries "tile:pal"',
        '  palBank(kind, bank)  16 hex colors (kind = bg|obj)',
        '  lum(x?,y?,w?,h?)     average canvas luminance (fades)',
        '  findColor([r,g,b])   geometry of a color (xAvg per row)',
        '  film({frames,every}) mosaic of rAF frames (transitions)',
        '  film({every,seconds}) precise mode: 1/every rAF for S seconds',
        '  filmClear()          removes the mosaic',
        '  affineTest(start?)   AFFINE BG exerciser: mode 1 + rotation/zoom via',
        '                       the REAL SetBgAffine — affineTest(false) = restore',
      ].join('\n');
    },
  };
}
