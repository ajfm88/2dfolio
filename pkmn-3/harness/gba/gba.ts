/**
 * Public API of the GBA-compat engine.
 *
 * Typical usage:
 *   const gba = new Gba();
 *   gba.palette.loadBgRange(0, [...]);          // palette init
 *   gba.bg(1).vram.set(charData);               // tileset (= write into the unified vram)
 *   gba.bg(1).tilemap.set(mapData);             // tilemap (= write into the unified vram)
 *   gba.bg(1).config.visible = true;
 *   gba.bg(1).config.priority = 0;
 *   gba.bg(1).config.charBaseIndex = 0;
 *   gba.bg(1).config.mapBaseIndex = 31;
 *   gba.bg(1).config.screenSize = 0;
 *   gba.bg(1).config.paletteMode = 0; // 4bpp
 *
 *   // In a loop (hook into the Phaser update at 60fps):
 *   gba.tick();                                  // run V-blank callbacks + compose frame
 *   const buffer = gba.getFrameBuffer();         // Uint8ClampedArray RGBA 240×160×4
 *
 * For Phaser integration: see GbaPhaserBridge in phaser-bridge.ts.
 *
 * VRAM 1:1 GBA hardware (refactor session 68 Phase 1 Action 2):
 *   - Unified VRAM 96KB (0x06000000-0x06017FFF, memory-mapped GBA)
 *   - BG charBase 0-3 = bytes 0/0x4000/0x8000/0xC000 (16KB per charBase)
 *   - BG screenBase 0-31 = bytes 0/0x800/.../0xF800 (2KB per screenBase)
 *   - bg(n).vram returns a VIEW Uint8Array of this BG's charBase
 *   - bg(n).tilemap returns a VIEW Uint16Array of this BG's mapBase
 *   - Writes via .set() go into the unified buffer → BGs with the same
 *     charBase/mapBase see the same data automatically (1:1 hardware
 *     shared VRAM). No more hack of "copying into 4 separate vrams".
 */
import {
  type AffineMatrix, type BgConfig, type BlendConfig, type HBlankCallback, type MosaicConfig,
  type OamEntry, type VBlankCallback, type Windows,
  defaultBgConfig, defaultBlendConfig, defaultMosaicConfig, defaultOamEntry, defaultWindows,
  identityAffineMatrix, SCREEN_W, SCREEN_H,
} from './types';
import { PaletteBanks } from './palette';
import { composeFrame } from './compositor';

/** Tilemap size in u16 entries by screenSize (1:1 GBA hardware) — TEXT BG mode. */
const TILEMAP_SIZES_BY_SCREEN_SIZE: Readonly<Record<0 | 1 | 2 | 3, number>> = {
  0: 1024,  // 32×32 tiles = 1 screen base = 0x800 bytes
  1: 2048,  // 64×32 tiles = 2 screen bases (TL, TR)
  2: 2048,  // 32×64 tiles = 2 screen bases (TL, BL)
  3: 4096,  // 64×64 tiles = 4 screen bases (TL, TR, BL, BR)
};
/** Tilemap size in u8 entries (but a u16 view for us) for AFFINE BG.
 *  GBATEK: affine BG = 1 byte per tile. ScreenSize 0/1/2/3 = 16²/32²/64²/128². */
const AFFINE_TILEMAP_ENTRIES: Readonly<Record<0 | 1 | 2 | 3, number>> = {
  0: 256,    // 16×16 = 256 entries
  1: 1024,   // 32×32 = 1024 entries
  2: 4096,   // 64×64 = 4096 entries
  3: 16384,  // 128×128 = 16384 entries
};

export interface GbaBg {
  config: BgConfig;
  /** Char data view into the unified VRAM at offset `charBaseIndex × 0x4000`. 16KB.
   *  4bpp = 32B/tile = 512 tiles max. 8bpp = 64B/tile = 256 tiles max. */
  readonly vram: Uint8Array;
  /** Tilemap u16 view into the unified VRAM at offset `mapBaseIndex × 0x800`.
   *  Size depends on screenSize (1024/2048/4096 entries). */
  readonly tilemap: Uint16Array;
}

export class Gba {
  readonly palette = new PaletteBanks();
  /** Unified VRAM 96KB (1:1 GBA hardware 0x06000000-0x06017FFF). All
   *  BG reads/writes go through this memory — bg(n).vram and bg(n).tilemap
   *  are Uint8Array/Uint16Array views onto this buffer. */
  readonly vram = new Uint8Array(0x18000);
  /** BgConfig per BG (0-3). 1:1 GBA. */
  private readonly bgConfigs: BgConfig[] = [
    defaultBgConfig(), defaultBgConfig(), defaultBgConfig(), defaultBgConfig(),
  ];
  /** OAM: 128 sprites, all invisible by default. */
  readonly oam: OamEntry[] = Array.from({ length: 128 }, () => defaultOamEntry());
  /** OBJ char data (sprite tile pixels). 32 KB in modes 0-2 (= text/affine, what
   *  Pokemon Emerald uses). In modes 3-5 (= bitmap, unused Emerald), only 16 KB
   *  would be available (the bitmap BG eats the first half). 1:1 GBATEK OBJ_VRAM0_SIZE. */
  readonly objVram = new Uint8Array(32768);
  /** Blend (BLDCNT/BLDALPHA/BLDY): mode 0 by default = off. */
  readonly blend: BlendConfig = defaultBlendConfig();
  /** Windows (WIN0/WIN1 + WININ/WINOUT): disabled by default = full bypass. */
  readonly windows: Windows = defaultWindows();
  /** 32 affine matrix slots for OAM rotscale (mode 1/3) and BG2/BG3 affine.
   *  All initialized to identity (pa=256, pb=0, pc=0, pd=256 = 1.0 scale, 0 rotation). */
  readonly affineParams: AffineMatrix[] = Array.from({ length: 32 }, () => identityAffineMatrix());
  /** 2 affine matrix slots dedicated to BG2/BG3 affine (separate from the OAM ones). */
  readonly bgAffineMatrices: [AffineMatrix, AffineMatrix] = [identityAffineMatrix(), identityAffineMatrix()];
  /** Global mosaic config (REG_MOSAIC). */
  readonly mosaic: MosaicConfig = defaultMosaicConfig();
  /** Frame buffer 240×160 RGBA. */
  private frameBuffer = new Uint8ClampedArray(SCREEN_W * SCREEN_H * 4);
  private hblankCb: HBlankCallback | null = null;
  private vblankCbs: Set<VBlankCallback> = new Set();
  /** Global frame counter since creation. Useful for the decomp state machines. */
  private frameCounter = 0;

  /** Cache of the GbaBg objects so a new wrapper is not recreated on each
   *  bg(n) call (= avoid alloc). The internal vram/tilemap getters recreate
   *  their views on each access (to reflect the current charBase/mapBase). */
  private readonly bgWrappers: GbaBg[] = (() => {
    const arr: GbaBg[] = [];
    return arr;
  })();

  constructor() {
    // Init bgWrappers: the getters read bgConfigs[i] and vram dynamically.
    for (let i = 0; i < 4; i++) {
      const cfg = this.bgConfigs[i];
      const vramBuf = this.vram;
      this.bgWrappers.push({
        config: cfg,
        get vram(): Uint8Array {
          // View of up to 32KB into the unified VRAM at the current charBaseIndex.
          // 1:1 GBA: charBase 0-3 = byte offset 0/0x4000/0x8000/0xC000. In 4bpp
          // a BG can reference tiles 0-1023 (= 32KB, i.e. 2 charBase blocks).
          // We expose 32KB max, capped by the remaining VRAM size.
          const off = (cfg.charBaseIndex & 3) * 0x4000;
          const len = Math.min(0x8000, vramBuf.byteLength - off);
          return new Uint8Array(vramBuf.buffer, vramBuf.byteOffset + off, len);
        },
        get tilemap(): Uint16Array {
          // u16 view into the unified VRAM at the current mapBaseIndex.
          // 1:1 GBA: screenBase 0-31 = byte offset 0/0x800/.../0xF800.
          // Size differs between Text (u16 entries) and Affine (u8 entries;
          // our u16 view reads 2 u8 entries per u16 → we must double the
          // number of entries to cover the original bytes).
          const off = (cfg.mapBaseIndex & 31) * 0x800;
          // Affine: the tilemap is u8 in VRAM but our u16 view holds
          // each source u8 as a separate entry (loadAffineTilemapBin has already
          // expanded u8 → u16). So numEntries = the number of tiles directly.
          const numEntries = cfg.isAffine
            ? (AFFINE_TILEMAP_ENTRIES[cfg.screenSize] ?? 256)
            : (TILEMAP_SIZES_BY_SCREEN_SIZE[cfg.screenSize] ?? 1024);
          // Cap by the remaining VRAM size (avoids out-of-bounds if mapBase is high + screenSize 3)
          const remainingBytes = vramBuf.byteLength - off;
          const cappedEntries = Math.min(numEntries, Math.floor(remainingBytes / 2));
          return new Uint16Array(vramBuf.buffer, vramBuf.byteOffset + off, cappedEntries);
        },
      });
    }
  }

  /** Access to a BG layer (0-3). Returns the wrapper that exposes `config`,
   *  `vram` (view Uint8Array), `tilemap` (view Uint16Array). */
  bg(index: 0 | 1 | 2 | 3): GbaBg {
    return this.bgWrappers[index];
  }

  /** Set HBLANK callback (only one at a time, replaces the previous one).
   *  Called for each scanline 0-159 BEFORE its rendering. */
  setHBlankCallback(cb: HBlankCallback | null): void {
    this.hblankCb = cb;
  }

  /** Adds a VBLANK callback (multiple are possible, called in add order). */
  addVBlankCallback(cb: VBlankCallback): void {
    this.vblankCbs.add(cb);
  }
  removeVBlankCallback(cb: VBlankCallback): void {
    this.vblankCbs.delete(cb);
  }

  /** 1:1 GBA DISPCNT bit 12 (DISPCNT_OBJ_ON): OBJ rendering enabled. Set by
   *  applyDispCnt (decomp-runtime). Default true (state before the first SetGpuReg).
   *  Without this bit, SetGpuReg(DISPCNT, 0) left the stale OAM sprites visible
   *  during scene transitions (verdict A/B egg-hatch corruption). */
  objEnabled = true;

  /** 1:1 GBA DISPCNT bits 0-2 (BG Mode, GBATEK "DISPCNT - LCD Control"): video
   *  mode currently in use. SINGLE SOURCE OF TRUTH for the mode — set by applyDispCnt
   *  (decomp-runtime), INCLUDED in the GetGpuReg(DISPCNT) reconstruction so that
   *  the 1:1 RMW of SetBgMode (bg.c) preserves it. Emerald only uses 0/1/2
   *  (mode 1 = BG2 affine, mode 2 = BG2+BG3 affine — GBATEK; modes 3-5 bitmap
   *  never set by the game, decomp grep = 0). Default 0 (4 text BGs). */
  videoMode = 0;

  /** 1:1 GBA DISPCNT bit 7 (DISPCNT_FORCED_BLANK=0x80): when set, the PPU displays
   *  a WHITE screen and reads neither VRAM/Palette/OAM (fast access during the inits).
   *  Wired trigger: `applyDispCnt` (decomp-runtime.ts:983) sets
   *  `this.gba.forcedBlank = !!(value & 0x80)` and GetGpuReg(DISPCNT) reads it back (:815)
   *  so that the RMWs preserve it. See audit-reports/engine/fix-scanline-ppu.md (Fix 5). */
  forcedBlank = false;

  /** Renders a full frame + runs VBLANK callbacks.
   *  Call at 60fps. */
  tick(): void {
    // 1. Compose the frame (BG layers + OAM sprites + blend + windows + affine + mosaic).
    //    Forced blank (DISPCNT bit 7): the screen is WHITE, the PPU composites nothing
    //    (1:1 GBATEK "Forced Blank … screen becomes white"). We fill RGBA=255.
    if (this.forcedBlank) {
      this.frameBuffer.fill(255);
    } else {
      composeFrame(
        this.frameBuffer, this.bgWrappers, this.palette,
        this.objEnabled ? this.oam : undefined, this.objVram,
        this.blend, this.windows, this.affineParams,
        this.bgAffineMatrices, this.mosaic,
        this.hblankCb ?? undefined,
      );
    }

    // 2. Run VBLANK callbacks
    for (const cb of this.vblankCbs) {
      try { cb(); } catch (e) { console.error('[gba] vblank cb error:', e); }
    }

    this.frameCounter++;
  }

  /** Current frame buffer (RGBA 240×160). Read-only (do not mutate). */
  getFrameBuffer(): Uint8ClampedArray {
    return this.frameBuffer;
  }

  /** Frame counter since creation (useful for state machines based on frame count). */
  getFrameCount(): number {
    return this.frameCounter;
  }

  /** Full reset (palette, BG, OAM, frame buffer, callbacks). */
  reset(): void {
    this.palette.reset();
    this.vram.fill(0);
    for (const cfg of this.bgConfigs) {
      Object.assign(cfg, defaultBgConfig());
    }
    for (let i = 0; i < this.oam.length; i++) {
      Object.assign(this.oam[i], defaultOamEntry());
    }
    this.objVram.fill(0);
    Object.assign(this.blend, defaultBlendConfig());
    Object.assign(this.windows, defaultWindows());
    for (const m of this.affineParams) Object.assign(m, identityAffineMatrix());
    for (const m of this.bgAffineMatrices) Object.assign(m, identityAffineMatrix());
    Object.assign(this.mosaic, defaultMosaicConfig());
    this.frameBuffer.fill(0);
    this.hblankCb = null;
    this.vblankCbs.clear();
    this.frameCounter = 0;
    this.forcedBlank = false;
    this.videoMode = 0;
  }
}
