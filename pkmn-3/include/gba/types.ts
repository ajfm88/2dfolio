/**
 * types.ts — STRICT 1:1 port of decomp `include/gba/types.h` (subset).
 *
 * Source of truth: refs/pokeemeraude/include/gba/types.h.
 *
 * For now: `struct OamData` (types.h:55-72) + the shape constants
 * ST_OAM_SQUARE/H_RECTANGLE/V_RECTANGLE (types.h:93-95). To be extended as we go
 * (the other GBA types arrive when their consumers are ported).
 *
 * NB: `OamEntry` (harness/gba/types.ts) is a packed HARDWARE representation,
 * DISTINCT (= live OAM buffer, 8 bytes bitfield). `OamData` here = the non-packed
 * struct used by the `base_oam.h` templates + `graphicsInfo->oam`.
 */

/** 1:1 STRICT decomp `struct OamData` (include/gba/types.h:55-72).
 *  All fields encoded as they exist in the GBA OAM hardware (= 8 bytes per sprite,
 *  bitfield-packed). The `base_oam.h` templates set shape/size/priority and leave
 *  the others at 0 (= default C aggregate init).
 *
 *  Our TS represents the struct as an object with all fields explicit (= no TS
 *  bitfield-packing; the GPU rendering engine deserialises from the JS values).
 *  Field ranges 1:1 with the decomp via the bitfield widths:
 *    y:8       → 0..255
 *    affineMode:2 → 0..3
 *    objMode:2 → 0..3
 *    mosaic:1  → 0|1
 *    bpp:1     → 0|1
 *    shape:2   → 0|1|2 (3 reserved)
 *    x:9       → 0..511
 *    matrixNum:5 → 0..31 (or flip bits outside affine)
 *    size:2    → 0..3
 *    tileNum:10 → 0..1023
 *    priority:2 → 0..3
 *    paletteNum:4 → 0..15
 *    affineParam:16 → 0..65535 */
export interface OamData {
  /*0x00*/ y: number;             // u32:8
  /*0x01*/ affineMode: 0 | 1 | 2 | 3;  // u32:2 — ST_OAM_AFFINE_OFF/NORMAL/HIDDEN/DOUBLE
           objMode: 0 | 1 | 2;          // u32:2 — ST_OAM_OBJ_NORMAL/BLEND/WINDOW
           mosaic: 0 | 1;               // u32:1
           bpp: 0 | 1;                  // u32:1 — ST_OAM_4BPP / ST_OAM_8BPP
           shape: 0 | 1 | 2;            // u32:2 — ST_OAM_SQUARE/H_RECTANGLE/V_RECTANGLE
  /*0x02*/ x: number;             // u32:9
           matrixNum: number;     // u32:5 (= bit 3-4 = h/v flip if !affineMode)
           size: 0 | 1 | 2 | 3;   // u32:2
  /*0x04*/ tileNum: number;       // u16:10
           priority: 0 | 1 | 2 | 3;  // u16:2
           paletteNum: number;    // u16:4 — 0..15
  /*0x06*/ affineParam: number;   // u16:16
}

// ─── Constants SPRITE_SHAPE / SPRITE_SIZE 1:1 decomp types.h:93-95 ──────────

export const ST_OAM_SQUARE = 0;        // 1:1 decomp
export const ST_OAM_H_RECTANGLE = 1;
export const ST_OAM_V_RECTANGLE = 2;

// GBA hardware encoding: (shape, size) → pixel dimensions:
//   shape=SQUARE      : size 0=8x8,    1=16x16,  2=32x32,  3=64x64
//   shape=H_RECTANGLE : size 0=16x8,   1=32x8,   2=32x16,  3=64x32
//   shape=V_RECTANGLE : size 0=8x16,   1=8x32,   2=16x32,  3=32x64
