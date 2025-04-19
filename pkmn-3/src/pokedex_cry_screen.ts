/**
 * pokedex_cry_screen.ts — 1:1 mirror of `src/pokedex_cry_screen.c` (580 lines).
 *
 * The Pokédex CRY screen: waveform of the cry in real time (window WIN_CRY_WAVE,
 * BG0, 32×7 tiles) + affine-needle VU meter (window WIN_VU_METER + sprite
 * needle 64×64).
 *
 * 1:1 audio source (since the native sound wiring): like the C, we read
 * `gSoundInfo.pcmBuffer` (the engine's LIVE DirectSound mix) at the slice
 * being played (gPcmDmaCounter, main.c:353) — the old WAV adaptation
 * (getCryWaveformSamples of the shim) is dead.
 *
 * Drawing adaptation: the C writes the window's 4bpp tiledata via precomputed
 * offsets (sWaveformOffsets) + nybble masks — our window = pixelBuffer
 * 1 byte/pixel → direct pixel write (x, y), same geometry, same gradient
 * (sWaveformColor: blue 8 at the centre → white 15 at the peaks), same BG0HOFS scroll.
 */
import { getRuntime, LoadPalette, FreeAllSpritePalettes } from '../harness/runtime/decomp-globals';
import { DestroySprite, SetOamMatrix } from './sprite';
import { gSineTable } from './trig';
import { loadTileBin, loadGbaPal } from '../harness/gba/png-loader';
import { BG_PLTT_ID } from '../harness/runtime/decomp-runtime';
import { CopyToWindowPixelBuffer, CopyWindowToVram, GetWindowAttribute, GetWindowPixelBuffer, WINDOW_BG } from './window';
import { IsCryPlaying, StopCry, PlayCry_NormalNoDucking } from './sound';
import { CRY_VOLUME_RS, CRY_PRIORITY_NORMAL } from '../include/constants/sound';
import { gSoundInfo } from './m4a';
import { gPcmDmaCounter } from './main';
import { PCM_DMA_BUF_SIZE } from '../include/gba/m4a_internal';

const MIN_NEEDLE_POS = 32;
const MAX_NEEDLE_POS = -32;
const NEEDLE_MOVE_INCREMENT = 5;
const WAVEFORM_WINDOW_HEIGHT = 56;

export interface CryScreenWindow {
  unk0: number;
  unk2?: number;
  paletteNo: number;
  yPos: number;
  xPos: number;
}

interface PokedexCryScreen {
  cryWaveformBuffer: Int8Array;   // s8[16] (×2 already applied, see Buffer…)
  cryState: number;
  playhead: number;
  waveformPreviousY: number;
  playStartPos: number;
  species: number;
  cryOverrideCountdown: number;
  cryRepeatDelay: number;
}

interface PokedexCryMeterNeedle {
  rotation: number;
  targetRotation: number;
  moveIncrement: number;
  spriteId: number;
}

/** 1:1 `gDexCryScreenState` (extern, reset to 0 by the caller before each Load*). */
export let gDexCryScreenState = 0;
export function setDexCryScreenState(v: number): void { gDexCryScreenState = v; }

let sDexCryScreen: PokedexCryScreen | null = null;
let sCryMeterNeedle: PokedexCryMeterNeedle | null = null;
let _waveWindowId = 2;

// 1:1 sWaveformColor: blue (8) at the centre, white (15) at the peaks — pixel version
// (direct colour index; the C's nybble packing is a 4bpp detail).
const sWaveformColorFlat: readonly number[] = [15, 14, 13, 12, 11, 10, 9, 8, 8, 9, 10, 11, 12, 13, 14, 15];

// Assets (async, gates in the Load*).
let _bgTile: Uint8Array | null = null;        // cry_screen_bg.png tile 0 (grid background)
let _bgPal: Uint16Array | null = null;
let _meterTiles: Uint8Array | null = null;    // cry_meter.png (dial, VU window)
let _meterPal: Uint16Array | null = null;
let _needleChar: Uint8Array | null = null;    // cry_meter_needle.4bpp.bin (64 tiles)
let _needlePal: Uint16Array | null = null;
// Tiles 896-959: OUTSIDE the mon slots (256-767) and the trainer SIZE (768-895) — the
// needle @384 was being overwritten by the pic of the slot-1 mon (= "black disc" A/B).
const NEEDLE_TILE_BASE = 896;                 // slot OBJ 64×64 (64 tiles)
const NEEDLE_PAL_BANK = 5;                    // banks 0-3 = mons, 4 = trainer SIZE
let _assetsLoading = false;
let _assetsReady = false;

function _loadCryAssets(rt: NonNullable<ReturnType<typeof getRuntime>>): void {
  if (_assetsReady || _assetsLoading) return;
  _assetsLoading = true;
  void (async () => {
    try {
      const [bgTiles, bgPal, meterTiles, meterPal, needleChar, needlePal] = await Promise.all([
        loadTileBin('/decomp/em/pokedex/cry_screen_bg.png', 4),
        // sCryScreenBg_Pal = cry_screen_bg (BINARY gbapal 16×u16 — contains the
        // blue→white gradient of the waveform; the PNG's PLTE does NOT have it).
        fetch('/decomp/em/pokedex/cry_screen_bg').then((r) => r.arrayBuffer()).then((b) => new Uint16Array(b))
          .catch(() => import('../harness/gba/png-loader').then((m) => m.loadIndexedPngStrict('/decomp/em/pokedex/cry_screen_bg.png', 4)).then((p) => p.palette)),
        loadTileBin('/decomp/em/pokedex/cry_meter.png', 4),
        loadGbaPal('/decomp/em/pokedex/cry_meter.gbapal'),
        loadTileBin('/decomp/em/pokedex/cry_meter_needle.png', 4),
        loadGbaPal('/decomp/em/pokedex/cry_meter_needle.gbapal'),
      ]);
      _bgTile = bgTiles.subarray(0, 32);
      _bgPal = bgPal;
      _meterTiles = meterTiles;
      _meterPal = meterPal;
      _needleChar = needleChar;
      _needlePal = needlePal;
    } catch (e) {
      console.error('[pokedex_cry] assets load failed:', e);
    }
    _assetsReady = true;
  })();
}

// ─── Waveform (pixelBuffer drawing, 1:1 geometry) ────────────────────────────

function _winPixels(): { buf: Uint8Array; widthPx: number } | null {
  // Equivalent of the C's WINDOW_TILE_DATA pointer: the window's pixelBuffer
  // (existing GetWindowPixelBuffer + width in px via the WIDTH attribute).
  const buf = GetWindowPixelBuffer(_waveWindowId);
  if (!buf) return null;
  return { buf, widthPx: GetWindowAttribute(_waveWindowId, 3 /* WINDOW_WIDTH */) * 8 };
}

/** Sets the background tile (8×8) at tile column tx, row ty of the pixelBuffer. */
function _stampBgTile(tx: number, ty: number): void {
  const w = _winPixels();
  if (!w || !_bgTile) return;
  for (let py = 0; py < 8; py++) {
    for (let px = 0; px < 4; px++) {
      const byte = _bgTile[py * 4 + px];
      const off = (ty * 8 + py) * w.widthPx + tx * 8 + px * 2;
      w.buf[off] = byte & 0xf;
      w.buf[off + 1] = (byte >> 4) & 0xf;
    }
  }
}

/** 1:1 `DrawWaveformSegment(position, amplitude)` (pokedex_cry_screen.c:~460):
 *  y = (amplitude+127)*256/1152 clamped, draws the vertical line from the previous
 *  point, sWaveformColor gradient according to y. Position = pixel column. */
function DrawWaveformSegment(position: number, amplitude: number): void {
  const w = _winPixels();
  if (!w || !sDexCryScreen) return;
  const x = ((position % 256) + 256) % 256;
  let y = Math.trunc(((amplitude + 127) * 256) / 1152);
  if (y > WAVEFORM_WINDOW_HEIGHT - 1) y = WAVEFORM_WINDOW_HEIGHT - 1;
  const currentPointY = y;
  const putPixel = (yy: number): void => {
    w.buf[yy * w.widthPx + x] = sWaveformColorFlat[((Math.trunc(yy / 3)) - 1) & 0x0f];
  };
  if (y > sDexCryScreen.waveformPreviousY) {
    do { putPixel(y); y--; } while (y > sDexCryScreen.waveformPreviousY);
  } else {
    do { putPixel(y); y++; } while (y < sDexCryScreen.waveformPreviousY);
  }
  sDexCryScreen.waveformPreviousY = currentPointY;
}

/** 1:1 `DrawWaveformWindow`: pushes the window to VRAM. */
function DrawWaveformWindow(windowId: number): void {
  CopyWindowToVram(windowId, 2 /* COPYWIN_GFX */);
}

/** 1:1 `ShiftWaveformOver`: horizontal scroll of the window's BG (BG0HOFS). */
function ShiftWaveformOver(windowId: number, offset: number, rsVertical: boolean): void {
  if (!rsVertical) {
    const rt = getRuntime();
    if (!rt) return;
    const bg = Number(GetWindowAttribute(windowId, WINDOW_BG));
    const HOFS_BY_BG = [0x10, 0x14, 0x18, 0x1c];
    rt.SetGpuReg(HOFS_BY_BG[bg & 3], offset & 0xffff);
  }
}

/** 1:1 `AdvancePlayhead`: scroll + clears the tile column in front of the playhead. */
function AdvancePlayhead(windowId: number): void {
  if (!sDexCryScreen) return;
  ShiftWaveformOver(windowId, sDexCryScreen.playhead, false);
  sDexCryScreen.playhead = (sDexCryScreen.playhead + 2) & 0xff;
  const offset = (Math.trunc(sDexCryScreen.playhead / 8) + sDexCryScreen.playStartPos + 1) % 32;
  for (let i = 0; i < 7; i++) _stampBgTile(offset, i);
}

/** 1:1 `BufferCryWaveformSegment` (pokedex_cry_screen.c:353-367): reads the
 *  slice being played from the ENGINE's pcmBuffer (left half @+PCM_DMA_BUF_SIZE,
 *  1 sample out of 2, ×2 — the Int8Array wraps like the C's s8). */
function BufferCryWaveformSegment(): void {
  if (!sDexCryScreen) return;
  let baseBuffer: number;
  if (gPcmDmaCounter < 2)
    baseBuffer = 0;
  else
    baseBuffer = (gSoundInfo.pcmDmaPeriod + 1 - gPcmDmaCounter) * gSoundInfo.pcmSamplesPerVBlank;

  const buffer = baseBuffer + PCM_DMA_BUF_SIZE;
  for (let i = 0; i < sDexCryScreen.cryWaveformBuffer.length; i++)
    sDexCryScreen.cryWaveformBuffer[i] = gSoundInfo.pcmBuffer[buffer + i * 2] * 2;
}

function DrawWaveformFlatline(): void {
  if (!sDexCryScreen) return;
  DrawWaveformSegment(sDexCryScreen.playStartPos * 8 + sDexCryScreen.playhead - 2, 0);
  DrawWaveformSegment(sDexCryScreen.playStartPos * 8 + sDexCryScreen.playhead - 1, 0);
}

// ─── Public API (pokedex.c contract) ────────────────────────────────────────

/** 1:1 `bool8 LoadCryWaveformWindow(struct CryScreenWindow *window, u8 windowId)`. */
export function LoadCryWaveformWindow(window: CryScreenWindow, windowId: number): boolean {
  const rt = getRuntime();
  if (!rt) return false;
  let finished = false;
  switch (gDexCryScreenState) {
    case 0:
      _loadCryAssets(rt);
      if (!_assetsReady) return false;   // async gate (the C decompresses synchronously)
      if (!sDexCryScreen) {
        sDexCryScreen = {
          cryWaveformBuffer: new Int8Array(16),
          cryState: 0,
          playhead: 0,
          waveformPreviousY: WAVEFORM_WINDOW_HEIGHT / 2,
          playStartPos: 0,
          species: 0,
          cryOverrideCountdown: 0,
          cryRepeatDelay: 0,
        };
        _waveWindowId = windowId;
      }
      sDexCryScreen.playStartPos = window.yPos;
      sDexCryScreen.cryOverrideCountdown = 0;
      sDexCryScreen.cryRepeatDelay = 0;
      sDexCryScreen.cryState = 0;
      sDexCryScreen.waveformPreviousY = WAVEFORM_WINDOW_HEIGHT / 2;
      sDexCryScreen.playhead = 0;
      ShiftWaveformOver(windowId, -8 * window.xPos, true);   // no-op (1:1)
      for (let i = 0; i < 224; i++) {
        if (_bgTile) CopyToWindowPixelBuffer(windowId, _bgTile, 32, i);
      }
      gDexCryScreenState++;
      break;
    case 1:
      for (let i = 0; i < sDexCryScreen!.playStartPos * 8; i++)
        DrawWaveformSegment(i, 0);
      gDexCryScreenState++;
      break;
    case 2:
      DrawWaveformWindow(windowId);
      if (_bgPal) LoadPalette(_bgPal.subarray(0, 16), BG_PLTT_ID(window.paletteNo), 32);
      finished = true;
      break;
  }
  return finished;
}

/** 1:1 `void UpdateCryWaveformWindow(u8 windowId)` — called every input frame. */
export function UpdateCryWaveformWindow(windowId: number): void {
  if (!sDexCryScreen) return;
  DrawWaveformWindow(windowId);
  AdvancePlayhead(windowId);
  if (sDexCryScreen.cryRepeatDelay) sDexCryScreen.cryRepeatDelay--;
  if (sDexCryScreen.cryOverrideCountdown) {
    sDexCryScreen.cryOverrideCountdown--;
    if (!sDexCryScreen.cryOverrideCountdown) {
      PlayCryScreenCry(sDexCryScreen.species);
      DrawWaveformFlatline();
      return;
    }
  }
  if (sDexCryScreen.cryState === 0) {
    DrawWaveformFlatline();
    return;
  }
  if (sDexCryScreen.cryState === 1) {
    BufferCryWaveformSegment();
  } else if (sDexCryScreen.cryState > 8) {
    // Adaptation: the WAV decodes ASYNC (~2-6 frames) — the C plays instantly.
    // Grace period while playback actually starts (otherwise cryState
    // falls back to 0 before the first sample and the curve never draws).
    if (!IsCryPlaying()) {
      if (_cryStartGrace > 0) {
        _cryStartGrace--;
        sDexCryScreen.cryState = 1;
        BufferCryWaveformSegment();
      } else {
        DrawWaveformFlatline();
        sDexCryScreen.cryState = 0;
        return;
      }
    } else {
      _cryStartGrace = 0;
      BufferCryWaveformSegment();
      sDexCryScreen.cryState = 1;
    }
  }
  const waveformIdx = 2 * (sDexCryScreen.cryState - 1);
  DrawWaveformSegment(sDexCryScreen.playStartPos * 8 + sDexCryScreen.playhead - 2, sDexCryScreen.cryWaveformBuffer[waveformIdx]);
  DrawWaveformSegment(sDexCryScreen.playStartPos * 8 + sDexCryScreen.playhead - 1, sDexCryScreen.cryWaveformBuffer[waveformIdx + 1]);
  sDexCryScreen.cryState++;
}

/** 1:1 `void CryScreenPlayButton(u16 species)` — A button. (The C's BGM-paused gate
 *  (MUSICPLAYER_STATUS_PAUSE) is implicit: the screen has stopped the BGM.) */
export function CryScreenPlayButton(species: number): void {
  if (!sDexCryScreen) return;
  if (!sDexCryScreen.cryOverrideCountdown) {
    if (!sDexCryScreen.cryRepeatDelay) {
      sDexCryScreen.cryRepeatDelay = 4;
      if (IsCryPlaying()) {
        StopCry();
        sDexCryScreen.species = species;
        sDexCryScreen.cryOverrideCountdown = 2;
      } else {
        PlayCryScreenCry(species);
      }
    }
  }
}

let _cryStartGrace = 0;

/** 1:1 `PlayCryScreenCry` (pokedex_cry_screen.c:347-351):
 *  PlayCry_NormalNoDucking(species, 0, CRY_VOLUME_RS, CRY_PRIORITY_NORMAL) +
 *  cryState=1. Cry via the native ENGINE → writes gSoundInfo.pcmBuffer (read by
 *  BufferCryWaveformSegment): the waveform works ONLY through this path. */
function PlayCryScreenCry(species: number): void {
  PlayCry_NormalNoDucking(species, 0, CRY_VOLUME_RS, CRY_PRIORITY_NORMAL);
  sDexCryScreen!.cryState = 1;
}

/** Re-export for pokedex.ts (the C's IsCryPlaying). */
export { IsCryPlaying };

/** 1:1 `bool8 LoadCryMeter(struct CryScreenWindow *window, u8 windowId)`. */
export function LoadCryMeter(window: CryScreenWindow, windowId: number): boolean {
  const rt = getRuntime();
  if (!rt) return false;
  let finished = false;
  switch (gDexCryScreenState) {
    case 0:
      if (!_assetsReady) return false;   // async gate
      if (!sCryMeterNeedle) {
        sCryMeterNeedle = { rotation: 0, targetRotation: 0, moveIncrement: 0, spriteId: 0xffff };
      }
      //!< French Difference (the dial comes from gCryMeter_Gfx)
      if (_meterTiles) CopyToWindowPixelBuffer(windowId, _meterTiles, 0, 0);
      if (_meterPal) LoadPalette(_meterPal.subarray(0, 16), BG_PLTT_ID(window.paletteNo), 32);
      gDexCryScreenState++;
      break;
    case 1: {
      if (!_needleChar || !_needlePal || !sCryMeterNeedle) return false;
      // 1:1 LoadSpriteSheets(sCryMeterNeedleSpriteSheets) + LoadSpritePalettes:
      // the C reloads the gfx on EVERY screen entry — mandatory here
      // too (the OBJ tiles are shared; a previous screen may have overwritten them).
      rt._writeToObjVram(_needleChar, NEEDLE_TILE_BASE * 32);
      rt._markTilesInBitmap(NEEDLE_TILE_BASE * 32, _needleChar.length);
      LoadPalette(_needlePal.subarray(0, 16), 0x100 + NEEDLE_PAL_BANK * 16, 32);
      const { spriteId } = rt.CreateSpriteAtOam({
        tileId: NEEDLE_TILE_BASE, paletteBank: NEEDLE_PAL_BANK,
        x: 40 + window.xPos * 8, y: 56 + window.yPos * 8,
        shape: 0, size: 3 /* 64×64 */, priority: 1,
        affineMode: 1, affineParamIndex: 0,
        subpriority: 1,   // 1:1 CreateSprite(&sCryMeterNeedleSpriteTemplate, …, 1)
      });
      const s = rt.gSprites[spriteId];
      if (s) {
        s.affineMode = 1;
        s.matrixNum = 0;
        s.callback = SpriteCB_CryMeterNeedle as unknown as typeof s.callback;
      }
      sCryMeterNeedle.spriteId = spriteId;
      sCryMeterNeedle.rotation = MIN_NEEDLE_POS;
      sCryMeterNeedle.targetRotation = MIN_NEEDLE_POS;
      sCryMeterNeedle.moveIncrement = 0;
      finished = true;
      break;
    }
  }
  return finished;
}

/** 1:1 `void FreeCryScreen(void)`. */
export function FreeCryScreen(): void {
  if (sCryMeterNeedle && sCryMeterNeedle.spriteId !== 0xffff) {
    try { DestroySprite(sCryMeterNeedle.spriteId); } catch { /* already destroyed */ }
  }
  void FreeAllSpritePalettes;   // FreeSpritePaletteByTag : fixed slots here
  sDexCryScreen = null;
  sCryMeterNeedle = null;
  StopCry();
}

/** 1:1 `SpriteCB_CryMeterNeedle`: affine rotation toward the target (amplitude). */
function SpriteCB_CryMeterNeedle(sprite: { x2: number; y2: number }): void {
  if (!sCryMeterNeedle || !sDexCryScreen) return;
  switch (sDexCryScreen.cryState) {
    case 0:
      sCryMeterNeedle.targetRotation = MIN_NEEDLE_POS;
      if (sCryMeterNeedle.rotation > 0) {
        if (sCryMeterNeedle.moveIncrement !== 1) sCryMeterNeedle.moveIncrement--;
      } else {
        sCryMeterNeedle.moveIncrement = NEEDLE_MOVE_INCREMENT;
      }
      break;
    case 2: {
      let peak = 0;
      for (let i = 0; i < 16; i++) {
        if (peak < sDexCryScreen.cryWaveformBuffer[i]) peak = sDexCryScreen.cryWaveformBuffer[i];
      }
      SetCryMeterNeedleTarget(Math.trunc((peak * 208) / 256));
      break;
    }
    case 6: {
      const amplitude = sDexCryScreen.cryWaveformBuffer[10] & 0xff;
      SetCryMeterNeedleTarget(Math.trunc((amplitude * 208) / 256));
      break;
    }
  }
  if (sCryMeterNeedle.rotation === sCryMeterNeedle.targetRotation) {
    // needle arrived
  } else if (sCryMeterNeedle.rotation < sCryMeterNeedle.targetRotation) {
    sCryMeterNeedle.rotation += sCryMeterNeedle.moveIncrement;
    if (sCryMeterNeedle.rotation > sCryMeterNeedle.targetRotation) {
      sCryMeterNeedle.rotation = sCryMeterNeedle.targetRotation;
      sCryMeterNeedle.targetRotation = 0;
    }
  } else {
    sCryMeterNeedle.rotation -= sCryMeterNeedle.moveIncrement;
    if (sCryMeterNeedle.rotation < sCryMeterNeedle.targetRotation) {
      sCryMeterNeedle.rotation = sCryMeterNeedle.targetRotation;
      sCryMeterNeedle.targetRotation = 0;
    }
  }
  // ObjAffineSet(xScale=256, yScale=256, rotation×256) → pure rotation matrix:
  // a = cos, b = -sin, c = sin, d = cos (gSineTable, period 256).
  const angle = sCryMeterNeedle.rotation & 0xff;
  const sin = gSineTable[angle];
  const cos = gSineTable[(angle + 64) & 0xff];
  SetOamMatrix(0, cos, -sin, sin, cos);
  const x = gSineTable[(sCryMeterNeedle.rotation + 0x7f) & 0xff];
  const y = gSineTable[(((sCryMeterNeedle.rotation + 0x7f) & 0xff) + 64)];
  sprite.x2 = Math.trunc((x * 24) / 256);
  sprite.y2 = Math.trunc((y * 24) / 256);
}

/** 1:1 `SetCryMeterNeedleTarget(s8 offset)`. */
function SetCryMeterNeedleTarget(offset: number): void {
  if (!sCryMeterNeedle) return;
  let rotation = (MIN_NEEDLE_POS - offset) & 0xff;
  // Min positive, max negative (u8): clamp if out of range.
  if (rotation > MIN_NEEDLE_POS && rotation < (MAX_NEEDLE_POS & 0xff)) rotation = MAX_NEEDLE_POS & 0xff;
  sCryMeterNeedle.targetRotation = (rotation << 24) >> 24;   // s8
  sCryMeterNeedle.moveIncrement = NEEDLE_MOVE_INCREMENT;
}
