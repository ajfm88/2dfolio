/**
 * scanline_effect.ts — 1:1 MIRROR port of the decomp `src/scanline_effect.c`.
 *
 * Source of truth: refs/pokeemeraude/src/scanline_effect.c
 *                  + include/scanline_effect.h
 *
 * Per-scanline effect system: on each HBlank, a DMA copies a value from
 * `gScanlineEffectRegBuffers[srcBuffer][line]` to a video register (e.g.
 * REG_BG3HOFS) → every screen line gets a different BG offset (the "sheared"
 * scroll of the battle intro, water waves, etc.).
 *
 * === HW adaptations (// HW-emu) — the LOGIC stays 1:1 ===
 *  - No hardware DMA. The "HBlank DMA" is emulated by `rt.gba.setHBlankCallback`
 *    which the compositor calls BEFORE drawing each scanline (= exactly the
 *    GBA's HBlank timing); the cb writes `gScanlineEffectRegBuffers[srcBuffer][y]`
 *    into the target register (= mutates `bg(n).config.hofs/vofs`).
 *  - `dmaDest` = REG_OFFSET of the register (0x10..0x1E) instead of a pointer.
 *  - Double-buffer (`srcBuffer ^= 1`) elided: no concurrent DMA in single-threaded JS
 *    (the buffer is filled in the main loop, then read at render time of the same
 *    frame). The visual result is identical. `srcBuffer` therefore stays fixed.
 *  - Runtime primitives (setHBlankCallback, bg config, CreateTask/gTasks) via the
 *    central runtime `globalThis.__rt` (lazy → avoids ESM cycles).
 */
import { gSineTable } from './trig';

// ─── Central runtime (HW-emu, lazy) ────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function rt(): any { return (globalThis as any).__rt; }

// ─── Constants (1:1 gba/io_reg.h + scanline_effect.h) ─────────────────────
// Exported: the consumers (Dig/Extrasensory/AcidArmor) build
// `dmaDest: REG_OFFSET_BG0HOFS + SCANLINE_EFFECT_REG_*` (= &REG_BGnHOFS of the C).
export const REG_OFFSET_BG0HOFS = 0x10;  // base ; +regOffset relative = BGnH/VOFS
const DISPLAY_HEIGHT = 160;
const TASK_NONE = 0xFF;

/** 1:1 `SCANLINE_EFFECT_DMACNT_16BIT/32BIT` (scanline_effect.h:5-6). HW-emu: only
 *  the 16/32-bit distinction is used (→ CopyValue16/32Bit). Marker values. */
export const SCANLINE_EFFECT_DMACNT_16BIT = 0x0016;
export const SCANLINE_EFFECT_DMACNT_32BIT = 0x0032;

/** 1:1 `SCANLINE_EFFECT_REG_*` (scanline_effect.h:8-15): RELATIVE offset (bytes)
 *  from REG_ADDR_BG0HOFS. */
export const SCANLINE_EFFECT_REG_BG0HOFS = 0x00;
export const SCANLINE_EFFECT_REG_BG0VOFS = 0x02;
export const SCANLINE_EFFECT_REG_BG1HOFS = 0x04;
export const SCANLINE_EFFECT_REG_BG1VOFS = 0x06;
export const SCANLINE_EFFECT_REG_BG2HOFS = 0x08;
export const SCANLINE_EFFECT_REG_BG2VOFS = 0x0A;
export const SCANLINE_EFFECT_REG_BG3HOFS = 0x0C;
export const SCANLINE_EFFECT_REG_BG3VOFS = 0x0E;

// ─── Types (1:1 scanline_effect.h:17-36) ────────────────────────────────────
export interface ScanlineEffectParams {
  dmaDest: number;     // HW-emu: REG_OFFSET (0x10..0x1E) instead of a pointer
  dmaControl: number;
  initState: number;
  unused9?: number;
}

interface ScanlineEffect {
  dmaSrcBuffers: [number, number];  // HW-emu: buffer index (0/1) instead of a pointer
  dmaDest: number;
  dmaControl: number;
  setFirstScanlineReg: () => void;
  srcBuffer: number;
  state: number;
  unused16: number;
  unused17: number;
  waveTaskId: number;
}

// ─── Globals (1:1 EWRAM_DATA scanline_effect.c:13-19) ───────────────────────
/** Per-scanline register values. Double-buffered (decomp). [2][0x3C0]. */
export const gScanlineEffectRegBuffers: [Uint16Array, Uint16Array] = [
  new Uint16Array(0x3C0),
  new Uint16Array(0x3C0),
];

export const gScanlineEffect: ScanlineEffect = {
  dmaSrcBuffers: [0, 1],
  dmaDest: 0,
  dmaControl: 0,
  setFirstScanlineReg: () => { /* set by SetParams */ },
  srcBuffer: 0,
  state: 0,
  unused16: 0,
  unused17: 0,
  waveTaskId: TASK_NONE,
};

let sShouldStopWaveTask = false;

// ─── HW-emu: writes `value` to the video register at offset dmaDest ───────
// (= what the HBlank DMA does to REG_ADDR_<reg>). dmaDest is an absolute REG_OFFSET
// (io_reg.h). It routes through the SAME switch as SetGpuReg (the GetGpuReg/SetGpuReg
// wrapper of the runtime, decomp-runtime.ts:707/782) → 1:1 routing for
// ALL registers, not only BGnH/VOFS:
//   0x10..0x1E BGnH/VOFS · 0x20..0x3E BG2/BG3 affine (PA-PD + ref X/Y) ·
//   0x40 WIN0H · 0x42 WIN1H · 0x44 WIN0V · 0x46 WIN1V · 0x48 WININ · 0x4A WINOUT ·
//   0x50 BLDCNT · 0x52 BLDALPHA · 0x54 BLDY (io_reg.h:15-52).
// Before: any dmaDest ≠ BGnH/VOFS (e.g. REG_WIN0H=0x40) fell into the BG-offset branch
// (off=0x30 → bg(3).hofs) = SILENT CORRUPTION. Scanline effects can now animate
// windows (PokéNav glow, Flash in caves, battle curtains) and per-line blending.
// SetGpuReg applies the exact mask per register
// (WIN0H → win0.x1/x2, BLDALPHA → alpha1/2 [identical to the old 0x52 case],
// BGnHOFS → &0x1FF [≡ &0xFFFF after the compositor's positive modulo]).
function _applyRegFromValue(dmaDest: number, value: number): void {
  rt()?.SetGpuReg?.(dmaDest, value);
}

// ─── ScanlineEffect_Stop (1:1 scanline_effect.c:21-30) ──────────────────────
export function ScanlineEffect_Stop(): void {
  gScanlineEffect.state = 0;
  try { rt()?.gba?.setHBlankCallback(null); } catch { /* runtime missing */ }  // DmaStop(0)
  if (gScanlineEffect.waveTaskId !== TASK_NONE) {
    try { rt()?.DestroyTask?.(gScanlineEffect.waveTaskId); } catch { /* */ }
    gScanlineEffect.waveTaskId = TASK_NONE;
  }
}

// ─── ScanlineEffect_Clear (1:1 scanline_effect.c:32-44) ─────────────────────
export function ScanlineEffect_Clear(): void {
  gScanlineEffectRegBuffers[0].fill(0);
  gScanlineEffectRegBuffers[1].fill(0);
  gScanlineEffect.dmaSrcBuffers[0] = 0;
  gScanlineEffect.dmaSrcBuffers[1] = 0;
  gScanlineEffect.dmaDest = 0;
  gScanlineEffect.dmaControl = 0;
  gScanlineEffect.srcBuffer = 0;
  gScanlineEffect.state = 0;
  gScanlineEffect.unused16 = 0;
  gScanlineEffect.unused17 = 0;
  gScanlineEffect.waveTaskId = TASK_NONE;
}

// ─── CopyValue16/32Bit (1:1 scanline_effect.c:101-115) ──────────────────────
// Manual copy of the 1st scanline (the HBlank DMA only activates after).
function CopyValue16Bit(): void {
  _applyRegFromValue(gScanlineEffect.dmaDest, gScanlineEffectRegBuffers[gScanlineEffect.srcBuffer][0]);
}
function CopyValue32Bit(): void {
  // 1:1: `*(vu32*)dest = *(vu32*)src` = writes the TWO adjacent registers
  // (e.g. BG2HOFS+BG2VOFS) from the interleaved buffer [0]=HOFS, [1]=VOFS.
  const buf = gScanlineEffectRegBuffers[gScanlineEffect.srcBuffer];
  _applyRegFromValue(gScanlineEffect.dmaDest, buf[0]);
  _applyRegFromValue(gScanlineEffect.dmaDest + 2, buf[1]);
}

// ─── ScanlineEffect_SetParams (1:1 scanline_effect.c:46-70) ─────────────────
export function ScanlineEffect_SetParams(params: ScanlineEffectParams): void {
  if (params.dmaControl === SCANLINE_EFFECT_DMACNT_16BIT) {
    // HW-emu: dmaSrcBuffers = index (the decomp points at [buf]+1 for the 2nd
    // scanline because the 1st DMA happens after the 1st scanline; here the cb handles y directly).
    gScanlineEffect.dmaSrcBuffers[0] = 0;
    gScanlineEffect.dmaSrcBuffers[1] = 1;
    gScanlineEffect.setFirstScanlineReg = CopyValue16Bit;
  } else {
    gScanlineEffect.dmaSrcBuffers[0] = 0;
    gScanlineEffect.dmaSrcBuffers[1] = 1;
    gScanlineEffect.setFirstScanlineReg = CopyValue32Bit;
  }
  gScanlineEffect.dmaControl = params.dmaControl;
  gScanlineEffect.dmaDest = params.dmaDest;
  gScanlineEffect.state = params.initState;
  gScanlineEffect.unused16 = params.unused9 ?? 0;
  gScanlineEffect.unused17 = params.unused9 ?? 0;
}

// ─── ScanlineEffect_InitHBlankDmaTransfer (1:1 scanline_effect.c:72-96) ──────
// Called every VBlank (runtime via __scanlineEffectTick).
export function ScanlineEffect_InitHBlankDmaTransfer(): void {
  if (gScanlineEffect.state === 0) {
    return;
  } else if (gScanlineEffect.state === 3) {
    gScanlineEffect.state = 0;
    try { rt()?.gba?.setHBlankCallback(null); } catch { /* */ }  // DmaStop(0)
    sShouldStopWaveTask = true;
  } else {
    // DmaSet(0, &buffer[srcBuffer], dmaDest, HBLANK|REPEAT) HW-emu: installs an
    // HBlank cb that writes buffer[srcBuffer][y] into the dmaDest register on each scanline.
    // 32BIT mode (1:1 DMA_32BIT): 4 bytes/HBlank = the TWO adjacent registers
    // (HOFS+VOFS) from the interleaved buffer [y*2]/[y*2+1] (cf. AcidArmor).
    const r = rt();
    if (!r?.gba?.setHBlankCallback) return;
    r.gba.setHBlankCallback((y: number) => {
      if (gScanlineEffect.state === 0) return;
      if (y >= 0 && y < DISPLAY_HEIGHT) {
        const buf = gScanlineEffectRegBuffers[gScanlineEffect.srcBuffer];
        if (gScanlineEffect.dmaControl === SCANLINE_EFFECT_DMACNT_32BIT) {
          _applyRegFromValue(gScanlineEffect.dmaDest, buf[y * 2]);
          _applyRegFromValue(gScanlineEffect.dmaDest + 2, buf[y * 2 + 1]);
        } else {
          _applyRegFromValue(gScanlineEffect.dmaDest, buf[y]);
        }
      }
    });
    gScanlineEffect.setFirstScanlineReg();  // manual 1st scanline (1:1)
    // gScanlineEffect.srcBuffer ^= 1;  // HW double-buffer elided (cf. header)
  }
}

// The runtime calls this tick every frame (= VBlankCB → ScanlineEffect_InitHBlankDmaTransfer).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(globalThis as any).__scanlineEffectTick = ScanlineEffect_InitHBlankDmaTransfer;

// ─── Wave effect (1:1 scanline_effect.c:117-254) ────────────────────────────
// Task data fields (1:1 #define scanline_effect.c:117-124).
const T_START_LINE = 0, T_END_LINE = 1, T_WAVE_LENGTH = 2, T_SRC_BUFFER_OFFSET = 3;
const T_FRAMES_UNTIL_MOVE = 4, T_DELAY_INTERVAL = 5, T_REG_OFFSET = 6, T_APPLY_BATTLE_BG_OFFSETS = 7;

/** HW-emu: gBattle_BGn_X/Y (battle_main.c globals) exposed on globalThis. */
function _battleBgOffset(regOffset: number): number {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const g = globalThis as any;
  switch (regOffset) {
    case SCANLINE_EFFECT_REG_BG0HOFS: return g.gBattle_BG0_X | 0;
    case SCANLINE_EFFECT_REG_BG0VOFS: return g.gBattle_BG0_Y | 0;
    case SCANLINE_EFFECT_REG_BG1HOFS: return g.gBattle_BG1_X | 0;
    case SCANLINE_EFFECT_REG_BG1VOFS: return g.gBattle_BG1_Y | 0;
    case SCANLINE_EFFECT_REG_BG2HOFS: return g.gBattle_BG2_X | 0;
    case SCANLINE_EFFECT_REG_BG2VOFS: return g.gBattle_BG2_Y | 0;
    case SCANLINE_EFFECT_REG_BG3HOFS: return g.gBattle_BG3_X | 0;
    case SCANLINE_EFFECT_REG_BG3VOFS: return g.gBattle_BG3_Y | 0;
    default: return 0;
  }
}

// 1:1 scanline_effect.c:126-195
function TaskFunc_UpdateWavePerFrame(taskId: number): void {
  const r = rt();
  // rt.gTasks is an indexed ARRAY (1:1 gTasks[taskId], as InitWave:306 and the whole
  // repo do). The old `.get?.(taskId)` assumed a Map → silent undefined →
  // the wave task NEVER updated the buffers = scanline waves FROZEN
  // (the lava/bubble background of the legendary intro stayed motionless, user bug 2026-07-10).
  const task = r?.gTasks?.[taskId];
  if (!task) return;
  const data: number[] = task.data;
  let value = 0;
  let i: number;
  let offset: number;

  if (sShouldStopWaveTask) {
    r.DestroyTask(taskId);
    gScanlineEffect.waveTaskId = TASK_NONE;
    return;
  }

  if (data[T_APPLY_BATTLE_BG_OFFSETS]) {
    value = _battleBgOffset(data[T_REG_OFFSET]);
  }

  const sBuf = gScanlineEffectRegBuffers[gScanlineEffect.srcBuffer];
  if (data[T_FRAMES_UNTIL_MOVE] !== 0) {
    data[T_FRAMES_UNTIL_MOVE]--;
    offset = data[T_SRC_BUFFER_OFFSET] + 320;
    for (i = data[T_START_LINE]; i < data[T_END_LINE]; i++) {
      sBuf[i] = (gScanlineEffectRegBuffers[0][offset] + value) & 0xFFFF;
      offset++;
    }
  } else {
    data[T_FRAMES_UNTIL_MOVE] = data[T_DELAY_INTERVAL];
    offset = data[T_SRC_BUFFER_OFFSET] + 320;
    for (i = data[T_START_LINE]; i < data[T_END_LINE]; i++) {
      sBuf[i] = (gScanlineEffectRegBuffers[0][offset] + value) & 0xFFFF;
      offset++;
    }
    data[T_SRC_BUFFER_OFFSET]++;
    if (data[T_SRC_BUFFER_OFFSET] === data[T_WAVE_LENGTH]) data[T_SRC_BUFFER_OFFSET] = 0;
  }
}

// 1:1 scanline_effect.c:197-208
function GenerateWave(buffer: Uint16Array, base: number, frequency: number, amplitude: number): void {
  let i = 0;
  let theta = 0;
  while (i < 256) {
    buffer[base + i] = ((gSineTable[theta] * amplitude) / 256) & 0xFFFF;
    theta = (theta + frequency) & 0xFF;
    i++;
  }
}

// 1:1 scanline_effect.c:214-254
export function ScanlineEffect_InitWave(
  startLine: number, endLine: number, frequency: number, amplitude: number,
  delayInterval: number, regOffset: number, applyBattleBgOffsets: boolean,
): number {
  let i: number;
  let offset: number;

  ScanlineEffect_Clear();

  ScanlineEffect_SetParams({
    dmaDest: REG_OFFSET_BG0HOFS + regOffset,   // HW-emu: REG_ADDR_BG0HOFS + regOffset
    dmaControl: SCANLINE_EFFECT_DMACNT_16BIT,
    initState: 1,
    unused9: 0,
  });

  const r = rt();
  // HW-emu: the task func receives the DecompTask object → wrap to pass task.taskId.
  const taskId: number = r.CreateTask((tk: { taskId: number }) => TaskFunc_UpdateWavePerFrame(tk.taskId), 0);
  const data: number[] = r.gTasks[taskId].data;  // HW-emu : rt.gTasks = Map

  data[T_START_LINE] = startLine;
  data[T_END_LINE] = endLine;
  data[T_WAVE_LENGTH] = (256 / frequency) | 0;
  data[T_SRC_BUFFER_OFFSET] = 0;
  data[T_FRAMES_UNTIL_MOVE] = delayInterval;
  data[T_DELAY_INTERVAL] = delayInterval;
  data[T_REG_OFFSET] = regOffset;
  data[T_APPLY_BATTLE_BG_OFFSETS] = applyBattleBgOffsets ? 1 : 0;

  gScanlineEffect.waveTaskId = taskId;
  sShouldStopWaveTask = false;

  // GenerateWave writes into gScanlineEffectRegBuffers[0][320..320+256] (source area).
  GenerateWave(gScanlineEffectRegBuffers[0], 320, frequency, amplitude);

  offset = 320;
  for (i = startLine; i < endLine; i++) {
    gScanlineEffectRegBuffers[0][i] = gScanlineEffectRegBuffers[0][offset];
    gScanlineEffectRegBuffers[1][i] = gScanlineEffectRegBuffers[0][offset];
    offset++;
  }

  return taskId;
}
