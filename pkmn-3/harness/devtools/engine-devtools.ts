/**
 * engine-devtools.ts (= ex-birch-devtools.ts, generalized runtime-wide)
 * ===================================================================
 * Debug tools exposed on `window.dev` for ALL runtime scenes
 * (= GameScene, BirchRuntimeScene, and any future scene using
 *  `DecompRuntime`). Not called in prod — console / preview_eval usage.
 *
 * ╔══════════════════════════════════════════════════════════════════════╗
 * ║ MINI DOC — quick reference (= "type `dev.help()` in console" too)    ║
 * ╠══════════════════════════════════════════════════════════════════════╣
 * ║                                                                      ║
 * ║ FRAME CONTROL                                                        ║
 * ║   dev.pause()        : suspend runtime (paused = true)               ║
 * ║   dev.resume()       : resume runtime                                ║
 * ║   dev.step(N)        : execute N frames then pause                   ║
 * ║   dev.frame()        : current frame counter                         ║
 * ║   dev.speed(mult)    : speedMultiplier (= 0.25 = quarter speed)      ║
 * ║   dev.seek(F)        : forward step to frame F                       ║
 * ║   dev.back(N)        : reload + replay to frame (current-N)          ║
 * ║                                                                      ║
 * ║ AUTO-PAUSE                                                           ║
 * ║   dev.pauseAt(rt => rt.gSprites.filter(Boolean).length === 21, 'release')              ║
 * ║     → fires once when condition met, sets paused=true                ║
 * ║   dev.clearPauseAt() : disarm                                        ║
 * ║                                                                      ║
 * ║ INPUT AUTOMATION (= if the scene passed { setHeldKeys })             ║
 * ║   await dev.skipUntil(rt => rt.gSprites.filter(Boolean).length > 10, 30000)            ║
 * ║     → toggles A button until predicate returns true (or timeout)     ║
 * ║                                                                      ║
 * ║ SAVESTATES (= bonus for runtime scenes; incomplete for closures)     ║
 * ║   dev.savestate('name')  : snapshot full rt state                    ║
 * ║   dev.loadstate('name')  : restore                                   ║
 * ║   dev.savestates()       : list                                      ║
 * ║   Usage: drive once → savestate → tweak code → reload → loadstate    ║
 * ║   WARN: sprites/tasks created mid-flow with closure-captured callbacks║
 * ║         ARE NOT saved correctly.                                     ║
 * ║                                                                      ║
 * ║ INSPECTION                                                           ║
 * ║   dev.info()              : { frame, cb2, taskCount, spriteCount }   ║
 * ║   dev.fade()              : palette fade state                       ║
 * ║   dev.sprites()           : OAM sprites dump                         ║
 * ║   dev.tasks()             : gTasks dump                              ║
 * ║   dev.bgs()               : BG configs                               ║
 * ║   dev.windows()/blend()   : window+blend state                       ║
 * ║   dev.affineMat()         : BG affine matrices                       ║
 * ║   dev.printers()          : active text printers (async)             ║
 * ║                                                                      ║
 * ║ MEMORY DUMPS                                                         ║
 * ║   dev.vram(addr, len)     : BG VRAM hex dump                         ║
 * ║   dev.ovram(addr, len)    : OBJ VRAM hex dump                        ║
 * ║   dev.palBank(b, mode, faded?) : 16 colors of palette bank           ║
 * ║   dev.palDiff(count?)     : compare unfaded vs faded palette         ║
 * ║                                                                      ║
 * ║ PIXEL TRACE                                                          ║
 * ║   dev.pixelTrace(80, 50)                                             ║
 * ║     → { pixel, blendState, paletteFade, bgsVisible,                  ║
 * ║         overlappingSprites: [{ oamIdx, palBank, tileId, ... }] }     ║
 * ║                                                                      ║
 * ║ VISIBILITY ISOLATION                                                 ║
 * ║   dev.bgVisible(idx, true|false)  : toggle BG layer                  ║
 * ║   dev.objHide(true|false)         : hide all sprites                 ║
 * ║                                                                      ║
 * ║ FUNCTION HOOKS                                                       ║
 * ║   dev.hookFn('BlendPalette', { budget: 100 })                        ║
 * ║     → logs each call with args [HOOK BlendPalette](416, 16, 16, ...) ║
 * ║   dev.unhookFn('BlendPalette')                                       ║
 * ║                                                                      ║
 * ║ TYPICAL DEBUG SESSION                                                ║
 * ║   1. await dev.skipUntil(rt => rt.gSprites.filter(Boolean).length > 10) // get to flash║
 * ║   2. dev.savestate('flash-start')                     // checkpoint  ║
 * ║   3. dev.pause()                                      // freeze      ║
 * ║   4. dev.pixelTrace(80, 50)                           // inspect     ║
 * ║   5. dev.step(1) → re-inspect, identify issue                        ║
 * ║   6. Apply fix in code → reload → dev.loadstate('flash-start')       ║
 * ║   7. dev.step(N) → verify fix                                        ║
 * ║                                                                      ║
 * ╚══════════════════════════════════════════════════════════════════════╝
 *
 * ENGINE-LEVEL INTEGRATION:
 *   The auto-pause poll (= __enginePauseCondition) is called at the end of
 *   `DecompRuntime.runOneFrame`, so it works for any scene that boots
 *   a runtime — no scene-side wiring needed.
 *
 * No circular dependency with decomp-globals/runtime — accesses `rt`
 * via the reference passed to installEngineDevtools(rt, opts).
 */
import type { DecompRuntime } from '../runtime/decomp-runtime';
import { MAX_SPRITES } from '../runtime/decomp-runtime';
// DIRECT sprite.ts imports (Phase B __sprite elimination): primary 1:1 decomp arrays.
import {
  sSpritePaletteTags as _sSpritePaletteTags,
  sSpriteTileRangeTags as _sSpriteTileRangeTags,
  sSpriteTileRanges as _sSpriteTileRanges,
  sSpriteTileAllocBitmap as _sSpriteTileAllocBitmap,
} from '../../src/sprite';

interface SaveState {
  vram: Uint8Array;
  objVram: Uint8Array;
  pltUnfaded: Uint16Array;
  pltFaded: Uint16Array;
  oam: Array<Record<string, unknown>>;
  affineParams: Array<{ pa: number; pb: number; pc: number; pd: number }>;
  bgConfigs: Array<Record<string, unknown>>;
  blend: Record<string, unknown>;
  windows: unknown;
  gSprites: Array<[number, Record<string, unknown>]>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  gTasks: Array<[number, { taskId: number; data: number[]; func: ((task: any) => void) | null; isActive: boolean; prev: number; next: number; priority: number; followupFunc: ((task: any) => void) | null }]>;
  gPaletteFade: Record<string, unknown>;
  gMain: { callback2: ((rt: DecompRuntime) => void) | null; state: number; heldKeys: number; newKeys: number };
  // STRICT 1:1 primary arrays snapshot (Phase A3 cleanup: secondary Maps
  // removed, single sources = sSprite{Palette,TileRange}Tags + ranges + bitmap).
  sSpritePaletteTags: Uint16Array;
  sSpriteTileRangeTags: Uint16Array;
  sSpriteTileRanges: Uint16Array;
  sSpriteTileAllocBitmap: Uint8Array;
  frameCounter: number;
}

const savestates = new Map<string, SaveState>();

// Auto-pause condition (= polled every frame from runOneFrame via globalThis hook).
let pauseCondition: ((rt: DecompRuntime) => boolean) | null = null;
let pauseLabel = '';

// Hooked functions for tracing (= preserved originals so we can unhook).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const hookedFns = new Map<string, (...args: any[]) => any>();

/** Options to customize the install per scene. */
export interface EngineDevtoolsOptions {
  /** If provided, enables `dev.skipUntil` (= input automation). The scene receives
   *  the key mask via this callback (see heldKeys in GameScene/Birch). */
  setHeldKeys?: (mask: number) => void;
  /** Optional: scene name to log at boot. */
  sceneName?: string;
}

/** Sets up the devtools on `globalThis.dev`. To call from scene.create() of
 *  any scene based on DecompRuntime. */
export function installEngineDevtools(rt: DecompRuntime, opts: EngineDevtoolsOptions = {}): void {
  // MERGE (not RESET) — each scene re-installs its tools on its own rt
  // but we PRESERVE the extensions installed as a side effect (= dev.audit
  // from dev-audit-tools.ts, dev.dex, etc.). Before: `dev = {}` wiped
  // window.dev.audit at each scene boot → audit tools unavailable.
  // 1:1 decomp parallel: not applicable, it is our infra. But a 1:1 impl
  // must be 100% testable → audit tools must survive.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = globalThis as any;
  const dev = (w.dev ??= {}) as Record<string, unknown>;

  dev._rt = rt;
  dev._scene = opts.sceneName ?? '(unknown)';

  // ─── Frame control ────────────────────────────────────────────────────────
  dev.pause = (): string => { rt.paused = true; rt.stepBudget = 0; return `paused @ frame ${rt.gIntroFrameCounter}`; };
  dev.resume = (): string => { rt.paused = false; rt.stepBudget = 0; return `resumed @ frame ${rt.gIntroFrameCounter}`; };
  dev.step = (n = 1): string => { rt.paused = true; rt.stepBudget = (rt.stepBudget ?? 0) + n; return `step ${n} frames`; };
  dev.frame = (): number => rt.gIntroFrameCounter;
  dev.speed = (mult: number): string => { rt.speedMultiplier = mult; return `speed = ${mult}x`; };
  dev.seek = (frame: number): string => {
    if (frame <= rt.gIntroFrameCounter) return `cannot seek backward (would need full reset). current=${rt.gIntroFrameCounter}`;
    rt.paused = true; rt.stepBudget = frame - rt.gIntroFrameCounter;
    return `seeking ${rt.stepBudget} frames forward to ${frame}`;
  };
  dev.back = (n = 1): string => {
    const target = Math.max(0, rt.gIntroFrameCounter - n);
    const url = new URL(window.location.href);
    url.searchParams.set('pause', '1');
    url.searchParams.set('seekTo', String(target));
    window.location.href = url.toString();
    return `reloading + seeking back to frame ${target}`;
  };

  // ─── Savestate / loadstate ────────────────────────────────────────────────
  // WARN: sprites/tasks created mid-flow (= sparkles spawn task) ARE NOT
  // saved correctly (= closure-captured callbacks not serializable).
  // Useful for stable states (= before a scripted flow).
  dev.savestate = (name = 'default'): string => {
    const ss: SaveState = {
      vram: new Uint8Array(rt.gba.vram),
      objVram: new Uint8Array(rt.gba.objVram),
      pltUnfaded: new Uint16Array(512),
      pltFaded: new Uint16Array(512),
      oam: rt.gba.oam.map(o => ({ ...o })),
      affineParams: rt.gba.affineParams.map(m => ({ ...m })),
      bgConfigs: [0, 1, 2, 3].map(i => ({ ...rt.gba.bg(i as 0 | 1 | 2 | 3).config })),
      blend: { ...rt.gba.blend },
      windows: JSON.parse(JSON.stringify(rt.gba.windows)),
      gSprites: ((): [number, Record<string, unknown>][] => {
        const o: [number, Record<string, unknown>][] = [];
        for (let i = 0; i < MAX_SPRITES; i++) {
          const s = rt.gSprites[i];
          if (s !== undefined) o.push([i, { ...s, data: Array.from(s.data || []) }]);
        }
        return o;
      })(),
      gTasks: Array.from(rt.gTasks.entries()).map(([id, t]) => [id, { taskId: t.taskId, data: Array.from(t.data || []), func: t.func, isActive: t.isActive, prev: t.prev, next: t.next, priority: t.priority, followupFunc: t.followupFunc }]),
      gPaletteFade: { ...rt.gPaletteFade },
      gMain: { callback2: rt.gMain.callback2, state: rt.gMain.state, heldKeys: rt.gMain.heldKeys, newKeys: rt.gMain.newKeys },
      // STRICT 1:1 primary arrays snapshot (direct sprite.ts imports).
      sSpritePaletteTags: new Uint16Array(16),
      sSpriteTileRangeTags: new Uint16Array(64),
      sSpriteTileRanges: new Uint16Array(128),
      sSpriteTileAllocBitmap: new Uint8Array(128),
      frameCounter: rt.gIntroFrameCounter,
    };
    for (let i = 0; i < 512; i++) {
      ss.pltUnfaded[i] = rt.gPlttBufferUnfaded.get(i);
      ss.pltFaded[i] = rt.gPlttBufferFaded.get(i);
    }
    // STRICT 1:1 capture of the primary arrays via DIRECT sprite.ts imports (ex-`__sprite`).
    ss.sSpritePaletteTags.set(_sSpritePaletteTags);
    ss.sSpriteTileRangeTags.set(_sSpriteTileRangeTags);
    ss.sSpriteTileRanges.set(_sSpriteTileRanges);
    ss.sSpriteTileAllocBitmap.set(_sSpriteTileAllocBitmap);
    savestates.set(name, ss);
    return `saved '${name}' (frame=${ss.frameCounter}, sprites=${ss.gSprites.length}, tasks=${ss.gTasks.length})`;
  };

  dev.loadstate = (name = 'default'): string => {
    const ss = savestates.get(name);
    if (!ss) return `no savestate '${name}'`;
    rt.gba.vram.set(ss.vram);
    rt.gba.objVram.set(ss.objVram);
    for (let i = 0; i < 512; i++) {
      rt.gPlttBufferUnfaded.set(i, ss.pltUnfaded[i]);
      rt.gPlttBufferFaded.set(i, ss.pltFaded[i]);
    }
    rt.gPlttBufferFaded.flushTo();
    for (let i = 0; i < ss.oam.length && i < rt.gba.oam.length; i++) {
      Object.assign(rt.gba.oam[i], ss.oam[i]);
    }
    for (let i = 0; i < ss.affineParams.length && i < rt.gba.affineParams.length; i++) {
      Object.assign(rt.gba.affineParams[i], ss.affineParams[i]);
    }
    for (let i = 0; i < 4; i++) {
      Object.assign(rt.gba.bg(i as 0 | 1 | 2 | 3).config, ss.bgConfigs[i]);
    }
    Object.assign(rt.gba.blend, ss.blend);
    Object.assign(rt.gba.windows, ss.windows);
    rt.gSprites.fill(undefined);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const [id, s] of ss.gSprites) rt.gSprites[id] = s as any;
    rt.ResetTasks();
    // 1:1 gTasks[16] array: we copy the saved fields INTO the existing slot
    // (preserves the slot object + its data Int16Array). Fixed gTasks[16] → id ∈ 0..15.
    for (const [id, t] of ss.gTasks) {
      const slot = rt.gTasks[id];
      if (!slot) continue;
      slot.taskId = t.taskId; slot.func = t.func; slot.isActive = t.isActive;
      slot.prev = t.prev; slot.next = t.next; slot.priority = t.priority;
      slot.followupFunc = t.followupFunc ?? null;
      for (let k = 0; k < t.data.length && k < slot.data.length; k++) slot.data[k] = t.data[k];
    }
    Object.assign(rt.gPaletteFade, ss.gPaletteFade);
    rt.gMain.callback2 = ss.gMain.callback2;
    rt.gMain.state = ss.gMain.state;
    // STRICT 1:1 restore of the primary arrays via DIRECT sprite.ts imports (ex-`__sprite`).
    _sSpritePaletteTags.set(ss.sSpritePaletteTags);
    _sSpriteTileRangeTags.set(ss.sSpriteTileRangeTags);
    _sSpriteTileRanges.set(ss.sSpriteTileRanges);
    _sSpriteTileAllocBitmap.set(ss.sSpriteTileAllocBitmap);
    rt.gIntroFrameCounter = ss.frameCounter;
    return `loaded '${name}' (frame=${ss.frameCounter}, sprites=${ss.gSprites.length}, tasks=${ss.gTasks.length})`;
  };

  dev.savestates = (): string[] => Array.from(savestates.keys());

  // ─── Pause-on-condition ───────────────────────────────────────────────────
  dev.pauseAt = (predicate: (rt: DecompRuntime) => boolean, label = 'condition'): string => {
    pauseCondition = predicate;
    pauseLabel = label;
    return `armed pauseAt '${label}'`;
  };

  dev.clearPauseAt = (): string => {
    pauseCondition = null;
    pauseLabel = '';
    return 'cleared pauseAt';
  };

  // ─── Skip dialogues / drive A button (= scene-supplied) ───────────────────
  if (opts.setHeldKeys) {
    const setHeld = opts.setHeldKeys;
    dev.skipUntil = async (predicate: (rt: DecompRuntime) => boolean, maxFrames = 600): Promise<string> => {
      let i = 0;
      while (i < maxFrames) {
        // Toggle A: 1 frame on, 1 frame off (= front edge each cycle)
        setHeld(0);
        await new Promise(r => setTimeout(r, 16));
        setHeld(1);
        await new Promise(r => setTimeout(r, 32));
        i += 3;
        if (predicate(rt)) {
          setHeld(0);
          return `condition met at frame ${rt.gIntroFrameCounter} (skipped ${i} ms)`;
        }
      }
      setHeld(0);
      return `timeout after ${maxFrames}ms`;
    };
  } else {
    dev.skipUntil = async (): Promise<string> => 'skipUntil unavailable: no setHeldKeys passed to installEngineDevtools';
  }

  // ─── Pixel inspector — tells which sprite/BG covers (x,y) ─────────────────
  dev.pixelTrace = (x: number, y: number): unknown => {
    const fb = rt.gba.getFrameBuffer();
    const idx = (y * 240 + x) * 4;
    const pixel = { r: fb[idx], g: fb[idx + 1], b: fb[idx + 2], a: fb[idx + 3] };

    // Sprite OAM_SHAPE table (= width, height in tiles per shape/size combo).
    const SHAPES: number[][][] = [
      [[1, 1], [2, 2], [4, 4], [8, 8]],   // shape 0 = square
      [[2, 1], [4, 1], [4, 2], [8, 4]],   // shape 1 = wide
      [[1, 2], [1, 4], [2, 4], [4, 8]],   // shape 2 = tall
    ];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const overlapping: any[] = [];
    for (let oi = 0; oi < 128; oi++) {
      const o = rt.gba.oam[oi];
      if (!o.visible) continue;
      const shapeArr = SHAPES[o.shape & 3] ?? SHAPES[0];
      const [wTiles, hTiles] = shapeArr[o.size & 3] ?? [1, 1];
      const wPx = wTiles * 8;
      const hPx = hTiles * 8;
      const isDouble = o.affineMode === 3;
      const bboxW = isDouble ? wPx * 2 : wPx;
      const bboxH = isDouble ? hPx * 2 : hPx;
      if (x >= o.x && x < o.x + bboxW && y >= o.y && y < o.y + bboxH) {
        overlapping.push({
          oamIdx: oi,
          x: o.x, y: o.y, wPx, hPx, bboxW, bboxH,
          tileId: o.tileId, palBank: o.paletteBank,
          affineMode: o.affineMode, objMode: o.objMode,
          shape: o.shape, size: o.size, priority: o.priority,
          paletteMode: o.paletteMode,
          palBankColor1: rt.gba.palette.getObjRgba(o.paletteBank, 1, o.paletteMode),
        });
      }
    }

    // BG layers covering this pixel
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bgs: any[] = [];
    for (let bg = 0; bg < 4; bg++) {
      const cfg = rt.gba.bg(bg as 0 | 1 | 2 | 3).config;
      if (!cfg.visible) continue;
      bgs.push({ bg, priority: cfg.priority, charBase: cfg.charBaseIndex, mapBase: cfg.mapBaseIndex, hofs: cfg.hofs, vofs: cfg.vofs });
    }

    return {
      pixel,
      blendState: { mode: rt.gba.blend.mode, brightness: rt.gba.blend.brightness, target1: rt.gba.blend.target1, target2: rt.gba.blend.target2, alpha1: rt.gba.blend.alpha1, alpha2: rt.gba.blend.alpha2 },
      paletteFade: { active: rt.gPaletteFade.active, brightness: rt.gPaletteFade.brightness, selectedPalettes: '0x' + rt.gPaletteFade.selectedPalettes.toString(16) },
      bgsVisible: bgs,
      overlappingSprites: overlapping,
    };
  };

  // ─── Hook a globalThis function for arg/result tracing ────────────────────
  dev.hookFn = (name: string, fnOpts?: { logArgs?: boolean; logResult?: boolean; budget?: number }): string => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const orig = (globalThis as any)[name];
    if (typeof orig !== 'function') return `no fn '${name}'`;
    if (hookedFns.has(name)) return `'${name}' already hooked`;
    hookedFns.set(name, orig);
    let budget = fnOpts?.budget ?? 50;
    const logArgs = fnOpts?.logArgs ?? true;
    const logResult = fnOpts?.logResult ?? false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any)[name] = function (...args: any[]) {
      const ret = orig.apply(this, args);
      if (budget > 0) {
        budget--;
        const argStr = logArgs ? args.map(a => {
          if (typeof a === 'number') return a.toString();
          if (typeof a === 'string') return `'${a}'`;
          if (Array.isArray(a)) return `[${a.length}]`;
          if (typeof a === 'object' && a !== null) return '{...}';
          return String(a);
        }).join(', ') : '';
        const retStr = logResult ? ` → ${typeof ret === 'object' ? JSON.stringify(ret).slice(0, 60) : ret}` : '';
        console.warn(`[HOOK ${name}](${argStr})${retStr}`);
      }
      return ret;
    };
    return `hooked '${name}' (budget=${budget})`;
  };

  dev.unhookFn = (name: string): string => {
    const orig = hookedFns.get(name);
    if (!orig) return `'${name}' not hooked`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any)[name] = orig;
    hookedFns.delete(name);
    return `unhooked '${name}'`;
  };

  // ─── Inspection helpers ───────────────────────────────────────────────────
  dev.fade = (): unknown => ({
    active: rt.gPaletteFade.active,
    brightness: rt.gPaletteFade.brightness,
    currentFrame: rt.gPaletteFade.currentFrame,
    totalFrames: rt.gPaletteFade.totalFrames,
    endY: rt.gPaletteFade.endY,
    startY: rt.gPaletteFade.startY,
  });
  dev.printers = async (): Promise<unknown> => {
    const m = await import('../../src/text');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return m._debugGetTextPrinters().map((e: any) => ({
      windowId: e.windowId, active: e.active,
      state: e.printer.state, fontId: e.printer.fontId, currentChar: e.printer.currentChar,
      encodedLen: e.printer.encodedString?.length,
    }));
  };
  dev.sprites = (): unknown => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out: any[] = [];
    for (let id = 0; id < MAX_SPRITES; id++) {
      const s = rt.gSprites[id];
      if (s === undefined) continue;
      const oam = rt.gba.oam[s.oamIndex];
      out.push({
        id, x: s.x, y: s.y, x2: s.x2, y2: s.y2, invisible: s.invisible,
        tileId: oam?.tileId, paletteBank: oam?.paletteBank,
        shape: oam?.shape, size: oam?.size, bpp: oam?.paletteMode,
        objMode: oam?.objMode, cb: s.callback?.name || null,
        animNum: s.animNum, visible: !!oam?.visible && !s.invisible,
        data: Array.from(s.data || []).slice(0, 8),
      });
    }
    return out;
  };

  // ─── A/B anim tracing (= "freeze one frame → see if it moves") ────────────
  // _spriteRow: compact row = rendered OAM truth (tile/pal/vis) + cb name.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const _spriteRow = (id: number, s: any): unknown => {
    const o = rt.gba.oam[s.oamIndex];
    return {
      id, cb: s.callback?.name || null,
      x: Math.round(s.x + s.x2), y: Math.round(s.y + s.y2),
      tile: o?.tileId, pal: o?.paletteBank, anim: s.animNum,
      objMode: o?.objMode, affine: o?.affineMode,
      vis: !!o?.visible && !s.invisible,
    };
  };
  // dev.find('ball') → sprites whose callback.name matches (substring, case-insensitive).
  //   Used to IDENTIFY a sprite (e.g. the capture ball) before watching it.
  dev.find = (sub = ''): unknown => {
    const ql = sub.toLowerCase();
    const out: unknown[] = [];
    for (let id = 0; id < MAX_SPRITES; id++) {
      const s = rt.gSprites[id];
      if (s === undefined) continue;
      if (ql && !(s.callback?.name || '').toLowerCase().includes(ql)) continue;
      out.push(_spriteRow(id, s));
    }
    return out;
  };
  // dev.watch(target, frames=30) → ADVANCES `frames` frames in step (rt.paused) and
  //   returns the TIMELINE of the targeted sprite(s), one entry per frame:
  //   [{ f, sprites:[{ tile, x, y, anim, vis, ... }] }]. target = id | substr cb | predicate.
  //   USAGE #1 (ball not open): await dev.watch('ball', 40) then see whether `tile`
  //   changes (4↔8 = open anim is running) or stays stuck (= anim not ticked / empty gfx).
  //   ASYNC: call it via `(async()=>await dev.watch(...))()` in preview_eval.
  dev.watch = async (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    target: number | string | ((s: any, id: number) => boolean),
    frames = 30,
  ): Promise<unknown> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pick: (id: number, s: any) => boolean =
      typeof target === 'number' ? (id): boolean => id === target
        : typeof target === 'string' ? (_id, s): boolean => (s.callback?.name || '').toLowerCase().includes(target.toLowerCase())
          : (id, s): boolean => target(s, id);
    rt.paused = true;
    const timeline: unknown[] = [];
    for (let i = 0; i < frames; i++) {
      rt.stepBudget += 1;
      let guard = 0;
      // waits until the Phaser loop has consumed the step (= 1 logic frame advanced)
      while (rt.stepBudget > 0 && guard++ < 250) await new Promise(r => setTimeout(r, 4));
      const rows: unknown[] = [];
      for (let id = 0; id < MAX_SPRITES; id++) {
        const s = rt.gSprites[id];
        if (s === undefined) continue;
        if (pick(id, s)) rows.push(_spriteRow(id, s));
      }
      timeline.push({ f: rt.gIntroFrameCounter, sprites: rows });
    }
    return timeline;
  };

  dev.tasks = (): unknown => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out: any[] = [];
    for (const [id, t] of rt.gTasks.entries()) {
      out.push({ id, hasFunc: !!t.func, data: Array.from(t.data || []).slice(0, 8) });
    }
    return out;
  };
  dev.bgs = (): unknown => [0, 1, 2, 3].map(i => ({ idx: i, ...rt.gba.bg(i as 0 | 1 | 2 | 3).config }));
  dev.windows = (): unknown => rt.gba.windows;
  dev.blend = (): unknown => rt.gba.blend;
  dev.affineMat = (): unknown => ({
    bg2: rt.gba.bgAffineMatrices[0],
    bg3: rt.gba.bgAffineMatrices[1],
  });
  dev.info = (): unknown => ({
    frame: rt.gIntroFrameCounter,
    cb2: rt.gMain.callback2?.name || 'anon',
    taskCount: rt.GetTaskCount(),
    spriteCount: ((): number => {
      let n = 0;
      for (let i = 0; i < MAX_SPRITES; i++) { const s = rt.gSprites[i]; if (s !== undefined && !s.invisible) n++; }
      return n;
    })(),
    bg2: rt.gba.bg(2).config,
    blend: { mode: rt.gba.blend.mode, br: rt.gba.blend.brightness },
    paletteFade: { active: rt.gPaletteFade.active, current: rt.gPaletteFade.currentFrame, total: rt.gPaletteFade.totalFrames },
  });

  // ─── Memory dumps ─────────────────────────────────────────────────────────
  dev.vram = (addr: number, len = 32): string => {
    const buf = rt.gba.vram.subarray(addr, Math.min(addr + len, rt.gba.vram.length));
    return Array.from(buf).map(b => b.toString(16).padStart(2, '0')).join(' ');
  };
  dev.ovram = (addr: number, len = 32): string => {
    const buf = rt.gba.objVram.subarray(addr, Math.min(addr + len, rt.gba.objVram.length));
    return Array.from(buf).map(b => b.toString(16).padStart(2, '0')).join(' ');
  };
  dev.palBank = (bank: number, mode: 'bg' | 'obj' = 'bg', faded = true): unknown => {
    const out: { idx: number; rgb15: string; rgb8: string }[] = [];
    const buf = faded ? rt.gPlttBufferFaded : rt.gPlttBufferUnfaded;
    const offset = mode === 'bg' ? 0 : 256;
    for (let i = 0; i < 16; i++) {
      const flat = offset + bank * 16 + i;
      const v = buf.get(flat);
      const r5 = v & 0x1F, g5 = (v >> 5) & 0x1F, b5 = (v >> 10) & 0x1F;
      out.push({ idx: i, rgb15: '0x' + v.toString(16).padStart(4, '0'), rgb8: `${r5 * 8},${g5 * 8},${b5 * 8}` });
    }
    return out;
  };
  dev.palDiff = (count = 32): unknown => {
    const out: { idx: number; unfaded: string; faded: string; same: boolean }[] = [];
    for (let i = 0; i < count; i++) {
      const u = rt.gPlttBufferUnfaded.get(i);
      const f = rt.gPlttBufferFaded.get(i);
      out.push({ idx: i, unfaded: '0x' + u.toString(16).padStart(4, '0'), faded: '0x' + f.toString(16).padStart(4, '0'), same: u === f });
    }
    return out;
  };

  // ─── Visibility isolation ─────────────────────────────────────────────────
  dev.bgVisible = (idx: 0 | 1 | 2 | 3, visible?: boolean): unknown => {
    const cfg = rt.gba.bg(idx).config;
    const prev = cfg.visible;
    if (visible !== undefined) cfg.visible = visible;
    return { idx, prev, current: cfg.visible };
  };
  dev.objHide = (hide = true): string => {
    const stash: Set<number> = ((window as unknown as { __objHideStash?: Set<number> }).__objHideStash ??= new Set());
    for (let i = 0; i < 128; i++) {
      if (hide) {
        if (rt.gba.oam[i].visible) stash.add(i);
        rt.gba.oam[i].visible = false;
      } else if (stash.has(i)) {
        rt.gba.oam[i].visible = true;
        stash.delete(i);
      }
    }
    return hide ? 'all sprites hidden' : 'sprites restored';
  };

  // ─── Battle test helpers (Phase 5.6) ──────────────────────────────────────
  // dev.battle.startBirchTutorial() → trigger Birch tutorial wild battle inline.
  // Useful to test without chaining the complete ChooseStarter → script flow.
  // The flow is ticked every frame via the script engine (= ScriptContext_RunScript
  // called by OverworldScene.update). We use ScriptContext_SetupInlineNative
  // which creates a native-mode script ctx → tickFn polled until TRUE.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const battleNs = (dev.battle as Record<string, unknown> | undefined) ?? {};
  battleNs.startBirchTutorial = async (): Promise<string> => {
    // PATH L (path V removed): StartFirstBattle = 1:1 CB2_StartFirstBattle.
    const helpers = await import('../../src/battle_setup');
    const sbsMod = await import('../../src/engine/save/save-block-state');
    if (sbsMod.gSaveBlock1Ptr.playerPartyCount === 0) {
      const pokeMod = await import('../../src/pokemon');           // home file (numeric CreateMon)
      const psMod = await import('../../src/engine/battle/party-storage');
      const cMod = await import('../runtime/decomp-constants');
      const starter = pokeMod.createEmptyPokemon();
      pokeMod.CreateMon(starter, (cMod.resolveDecompConstant('SPECIES_TREECKO') as number | undefined) ?? 0, 5, 32, false, 0, 0, 0);
      psMod.GiveMonToPlayer(starter);
    }
    (helpers as unknown as { StartFirstBattle?: () => void }).StartFirstBattle?.();
    return 'Birch tutorial (path L) started';
  };
  battleNs.startWild = async (species?: string | number, level?: number): Promise<string> => {
    // PATH L (path V removed): scripted wild 1:1.
    // `CreateScriptedWildMon` expects a numeric SPECIES (reverseDecompConstant → name).
    // Here we accept a name ("SPECIES_PIKACHU"/"PIKACHU") OR a number, and resolve to a
    // number. Default Pikachu Lv1 (valid mon instead of SPECIES_NONE = "????").
    const constMod = await import('../runtime/decomp-constants');
    const lvl = level ?? 1;
    let speciesId: number;
    if (typeof species === 'number') {
      speciesId = species;
    } else if (typeof species === 'string') {
      speciesId = constMod.resolveDecompConstant(species)
        ?? constMod.resolveDecompConstant('SPECIES_' + species.toUpperCase())
        ?? 0;
    } else {
      speciesId = constMod.resolveDecompConstant('SPECIES_PIKACHU') ?? 0;
    }
    const helpers = await import('../../src/battle_setup');
    const sbsMod2 = await import('../../src/engine/save/save-block-state');
    if (sbsMod2.gSaveBlock1Ptr.playerPartyCount === 0) {
      const pokeMod = await import('../../src/pokemon');           // home file (numeric CreateMon)
      const psMod = await import('../../src/engine/battle/party-storage');
      const starter = pokeMod.createEmptyPokemon();
      pokeMod.CreateMon(starter, (constMod.resolveDecompConstant('SPECIES_TREECKO') as number | undefined) ?? 0, Math.max(5, lvl - 1), 32, false, 0, 0, 0);
      psMod.GiveMonToPlayer(starter);
    }
    const h = helpers as unknown as { CreateScriptedWildMon?: (s: number, l: number, i: number) => void; BattleSetup_StartScriptedWildBattle?: () => void };
    h.CreateScriptedWildMon?.(speciesId, lvl, 0);
    h.BattleSetup_StartScriptedWildBattle?.();
    const name = constMod.reverseDecompConstant(speciesId, 'SPECIES_') ?? String(speciesId);
    return `wild battle (path L) vs ${name} Lv${lvl} started`;
  };
  battleNs.state = (): string => {
    const bmf = (globalThis as { __battleMainFunctions?: { getBattleMainFunc?: () => { name?: string } } }).__battleMainFunctions?.getBattleMainFunc?.();
    return bmf?.name ?? '(path L inactive)';
  };
  battleNs.outcome = (): number => {
    return (globalThis as { __gBattleOutcome?: number }).__gBattleOutcome ?? 0;
  };
  dev.battle = battleNs;

  // ─── Starter test helpers (Phase 5.1) ─────────────────────────────────────
  // dev.starter.choose() → trigger ChooseStarter UI inline (= 1:1 decomp
  // CB2_ChooseStarter). Useful to test the Birch BG scene switch without
  // navigating to the complete Mom + Birch flow.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const starterNs = (dev.starter as Record<string, unknown> | undefined) ?? {};
  starterNs.choose = async (): Promise<string> => {
    const flowMod = await import('../../src/starter_choose');
    const scriptMod = await import('../../src/script');
    const flow = flowMod.startChooseStarterFlow();
    scriptMod.ScriptContext_SetupInlineNative(flow.tick);
    return 'starter choose UI triggered — Birch BG should appear after async loads';
  };
  dev.starter = starterNs;

  // ─── Engine-level pause condition poll ────────────────────────────────────
  // Hook set on globalThis; called at the end of runOneFrame (= any scene).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).__enginePauseCondition = () => {
    if (pauseCondition && pauseCondition(rt)) {
      rt.paused = true;
      console.warn(`[pauseAt] '${pauseLabel}' fired @ frame ${rt.gIntroFrameCounter}`);
      pauseCondition = null;
    }
  };

  // ─── Help ─────────────────────────────────────────────────────────────────
  dev.help = (): string => {
    return [
      `engine dev tools (window.dev) — scene='${opts.sceneName ?? '?'}':`,
      '  FRAME : pause()/resume()/step(N)/seek(F)/back(N)/speed(x)/frame()',
      '  AUTO  : pauseAt(pred, label?)/clearPauseAt()',
      '  INPUT : skipUntil(pred, maxFrames?) [if scene supports it]',
      '  STATE : savestate(name?)/loadstate(name?)/savestates()',
      '  PIXEL : pixelTrace(x, y)',
      '  HOOKS : hookFn(name, opts?)/unhookFn(name)',
      '  INSP  : info()/fade()/sprites()/tasks()/bgs()/windows()/blend()/affineMat()/printers()',
      '  TRACE : find(cbSubstr) / await watch(target, frames?)  [target = id|cbSubstr|pred]',
      '  DUMPS : vram(addr,len)/ovram(addr,len)/palBank(b,mode,faded?)/palDiff(count?)',
      '  ISOLT : bgVisible(idx, visible?)/objHide(hide?)',
    ].join('\n');
  };

  // ─── Query param helpers (= dev.back() reload + ?seekTo + ?pause + ?slow) ──
  // To call ONCE at scene boot (= idempotent: skip if already done).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (!(globalThis as any).__engineDevtoolsQueryParamsApplied) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).__engineDevtoolsQueryParamsApplied = true;
    const params = new URLSearchParams(window.location.search);
    if (params.has('pause')) {
      rt.paused = true;
      console.log('[devtools] startup paused — call dev.resume() or dev.step(N)');
    }
    const slow = params.get('slow');
    if (slow) {
      rt.speedMultiplier = Number(slow);
      console.log(`[devtools] speed = ${slow}x`);
    }
    const seekTo = params.get('seekTo');
    if (seekTo) {
      const target = Number(seekTo);
      console.log(`[devtools] seekTo=${target} requested, will burst when ready`);
      const checkAndSeek = (): void => {
        if (rt.gIntroFrameCounter > 0 || rt.gMain.callback2) {
          rt.paused = true;
          rt.stepBudget = target;
          console.log(`[devtools] seekTo ${target}: burst ${target} frames`);
        } else {
          setTimeout(checkAndSeek, 100);
        }
      };
      setTimeout(checkAndSeek, 500);
    }
  }

  console.log(`[engine-devtools] window.dev installed for '${opts.sceneName ?? '?'}' — type dev.help() for usage`);
}
