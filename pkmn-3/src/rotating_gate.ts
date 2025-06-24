/**
 * rotating_gate.ts — 1:1 mirror of `src/rotating_gate.c`.
 *
 * Source of truth (= NEVER diverge):
 *   - `refs/pokeemeraude/src/rotating_gate.c`
 *
 * Rotating gates puzzle = Fortree City Gym + Trick House Puzzle 6.
 * STRICT 1:1 port of the LOGIC (collision, rotation, arm layout, push) AND of the
 * RENDERING (LoadRotatingGatePics / RotatingGate_CreateGate / CreateGatesWithinViewport /
 * DestroyGatesOutsideViewport / SpriteCallback_RotatingGate / HideGatesOutsideViewport,
 * + OAM data / sprite templates / affine anim tables (20 anims) registered in
 * sprite-affine-extras.ts). The grids show up at Fortree (gym 6) + Trick House.
 *
 * Assets: the gate tiles (graphics/rotating_gates/{l1..t4}.png, 4bpp) are loaded
 * via the existing PNG pipeline (loadIndexedPngStrict → LoadSpriteSheets), preloaded
 * async at the 1st InitPuzzleAndGraphics. The palette (embedded in the PNGs) is loaded
 * under a dedicated tag: the decomp assumes OBJ slot 2 is already filled by the field (paletteNum=2,
 * paletteTag=TAG_NONE) — our engine does not preload this slot, so it resolves the bank
 * via IndexOfSpritePaletteTag (precedent: field_effect_helpers/fldeff_cut).
 */

import { gMapHeader, MapGridGetCollisionAt, MAP_OFFSET, MAP_OFFSET_W, MAP_OFFSET_H } from './fieldmap';
import { DIR_NORTH, DIR_SOUTH, DIR_WEST, DIR_EAST } from '../include/global.fieldmap';
import { TAG_NONE, ST_OAM_AFFINE_NORMAL } from '../include/sprite';
import { CreateSprite, DestroySprite, FreeSpriteOamMatrix, LoadSpriteSheets, LoadSpritePalette,
  IndexOfSpritePaletteTag, type SpriteTemplate } from './sprite';
import { StartSpriteAffineAnim } from './engine/decomp-impls/sprite-engine-impl';
import { loadIndexedPngStrict } from '../harness/gba/png-loader';
import { getRuntime, PlaySE } from '../harness/runtime/decomp-globals';
import type { DecompRuntime, DecompSprite } from '../harness/runtime/decomp-runtime';
import { gTotalCamera } from './field_camera';
import { gSaveBlock1Ptr } from './save';
import { GetPlayerSpeed } from './bike';
import { ENUM_PLAYER_0 } from '../include/bike';
import { SE_ROTATING_GATE } from '../include/constants/songs';
import { DISPLAY_WIDTH, DISPLAY_HEIGHT } from '../include/gba/defines';
import { _registerRotatingGatePuzzleCameraUpdate } from './engine/field/field-globals';

/** 1:1 decomp `PLAYER_SPEED_NORMAL` (include/bike.h). */
const PLAYER_SPEED_NORMAL = ENUM_PLAYER_0.PLAYER_SPEED_NORMAL;

// ─── Constants 1:1 decomp rotating_gate.c ──────────────────────────────────

/** 1:1 decomp `ROTATING_GATE_TILE_TAG 0x1300` (rotating_gate.c:11). Base of the sheet tags;
 *  the real tag = ROTATING_GATE_TILE_TAG + GATE_SHAPE_* (rotating_gate.c:273-280). */
const ROTATING_GATE_TILE_TAG = 0x1300;

/** Gate palette tag (renderer adaptation: the decomp uses paletteNum=2 + paletteTag=TAG_NONE
 *  = OBJ slot 2 pre-filled by the field; our engine loads the PNG's embedded palette under this
 *  tag and resolves the bank via IndexOfSpritePaletteTag). */
const ROTATING_GATE_PAL_TAG = 'ROTATING_GATE_PAL';

/** 1:1 decomp `ROTATING_GATE_PUZZLE_MAX` (rotating_gate.c:12). */
const ROTATING_GATE_PUZZLE_MAX = 12;

/** 1:1 decomp `GATE_ARM_MAX_LENGTH` (rotating_gate.c:13). */
const GATE_ARM_MAX_LENGTH = 2;

/** 1:1 decomp `GATE_ROT_NONE = 255` (rotating_gate.c:19). */
const GATE_ROT_NONE = 255;

/** MAX_SPRITES sentinel (= rotating_gate.c:621 sRotatingGate_GateSpriteIds default).
 *  Our impl: sentinel value "no sprite" for gateSpriteIds.
 *  Moved to an import from decomp-data sprite-data.ts (cleanup B7). */
import { MAX_SPRITES } from '../include/sprite';

/** 1:1 decomp `enum` (rotating_gate.c:25-121) GATE_SHAPE_*. */
const GATE_SHAPE_L1           = 0;
const GATE_SHAPE_L2           = 1;
const GATE_SHAPE_L3           = 2;
const GATE_SHAPE_L4           = 3;
const GATE_SHAPE_T1           = 4;
const GATE_SHAPE_T2           = 5;
const GATE_SHAPE_T3           = 6;
const GATE_SHAPE_T4           = 7;
// GATE_SHAPE_UNUSED_T1..T4 = 8..11 (= exist in sRotatingGate_ArmLayout
// but are not referenced by the puzzleConfigs).

/** 1:1 decomp `enum` (rotating_gate.c:123-156) GATE_ORIENTATION_*. */
const GATE_ORIENTATION_0      = 0;
const GATE_ORIENTATION_90     = 1;
const GATE_ORIENTATION_180    = 2;
const GATE_ORIENTATION_270    = 3;
const GATE_ORIENTATION_MAX    = 4;

/** 1:1 decomp `enum` (rotating_gate.c:160-166) GATE_ARM_*. */
const GATE_ARM_NORTH          = 0;
const GATE_ARM_EAST           = 1;
const GATE_ARM_SOUTH          = 2;
const GATE_ARM_WEST           = 3;

/** 1:1 decomp `enum` (rotating_gate.c:168-173) ROTATE_*. */
const ROTATE_NONE             = 0;
const ROTATE_ANTICLOCKWISE    = 1;
const ROTATE_CLOCKWISE        = 2;

/** 1:1 decomp `enum` (rotating_gate.c:175-180) PUZZLE_*. */
export const PUZZLE_NONE                       = 0;
export const PUZZLE_FORTREE_CITY_GYM           = 1;
export const PUZZLE_ROUTE110_TRICK_HOUSE_PUZZLE6 = 2;

/** 1:1 decomp `GATE_ROT(rotationDirection, arm, longArm)`
 *  (rotating_gate.c:15-16). Encodes rotation info in u8:
 *  bits 4-7 = rotationDirection (0/1/2 = NONE/ACW/CW)
 *  bits 1-3 = arm (0-7)
 *  bit 0    = longArm flag (0 or 1) */
function GATE_ROT(rotationDirection: number, arm: number, longArm: number): number {
  return (((rotationDirection & 15) << 4) | ((arm & 7) << 1) | (longArm & 1)) & 0xFF;
}
function GATE_ROT_CW(arm: number, longArm: number): number {
  return GATE_ROT(ROTATE_CLOCKWISE, arm, longArm);
}
function GATE_ROT_ACW(arm: number, longArm: number): number {
  return GATE_ROT(ROTATE_ANTICLOCKWISE, arm, longArm);
}

// ─── Puzzle configs 1:1 decomp ────────────────────────────────────────────

interface RotatingGatePuzzle {
  x: number;
  y: number;
  shape: number;
  orientation: number;
}

/** 1:1 decomp `sRotatingGate_FortreePuzzleConfig` (rotating_gate.c:191-201). */
const sRotatingGate_FortreePuzzleConfig: RotatingGatePuzzle[] = [
  { x:  6, y:  7, shape: GATE_SHAPE_T2, orientation: GATE_ORIENTATION_90 },
  { x:  9, y: 15, shape: GATE_SHAPE_T2, orientation: GATE_ORIENTATION_180 },
  { x:  3, y: 19, shape: GATE_SHAPE_T2, orientation: GATE_ORIENTATION_90 },
  { x:  2, y:  6, shape: GATE_SHAPE_T1, orientation: GATE_ORIENTATION_90 },
  { x:  9, y: 12, shape: GATE_SHAPE_T1, orientation: GATE_ORIENTATION_0 },
  { x:  6, y: 23, shape: GATE_SHAPE_T1, orientation: GATE_ORIENTATION_0 },
  { x: 12, y: 22, shape: GATE_SHAPE_T1, orientation: GATE_ORIENTATION_0 },
  { x:  6, y:  3, shape: GATE_SHAPE_L4, orientation: GATE_ORIENTATION_180 },
];

/** 1:1 decomp `sRotatingGate_TrickHousePuzzleConfig` (rotating_gate.c:204-217). */
const sRotatingGate_TrickHousePuzzleConfig: RotatingGatePuzzle[] = [
  { x: 14, y:  5, shape: GATE_SHAPE_T1, orientation: GATE_ORIENTATION_90 },
  { x: 10, y:  6, shape: GATE_SHAPE_L2, orientation: GATE_ORIENTATION_180 },
  { x:  6, y:  6, shape: GATE_SHAPE_L4, orientation: GATE_ORIENTATION_90 },
  { x: 14, y:  8, shape: GATE_SHAPE_T1, orientation: GATE_ORIENTATION_90 },
  { x:  3, y: 10, shape: GATE_SHAPE_L3, orientation: GATE_ORIENTATION_270 },
  { x:  9, y: 14, shape: GATE_SHAPE_L1, orientation: GATE_ORIENTATION_90 },
  { x:  3, y: 15, shape: GATE_SHAPE_T3, orientation: GATE_ORIENTATION_0 },
  { x:  2, y: 17, shape: GATE_SHAPE_L2, orientation: GATE_ORIENTATION_180 },
  { x: 12, y: 18, shape: GATE_SHAPE_T3, orientation: GATE_ORIENTATION_270 },
  { x:  5, y: 18, shape: GATE_SHAPE_L4, orientation: GATE_ORIENTATION_90 },
  { x: 10, y: 19, shape: GATE_SHAPE_L3, orientation: GATE_ORIENTATION_180 },
];

// ─── Rotation info tables 1:1 decomp ──────────────────────────────────────

/** 1:1 decomp `sRotatingGate_RotationInfoNorth[4 * 4]` (rotating_gate.c:494-500). */
const sRotatingGate_RotationInfoNorth: number[] = [
  GATE_ROT_NONE,                  GATE_ROT_NONE,                  GATE_ROT_NONE,                   GATE_ROT_NONE,
  GATE_ROT_CW(GATE_ARM_WEST, 1),  GATE_ROT_CW(GATE_ARM_WEST, 0),  GATE_ROT_ACW(GATE_ARM_EAST, 0),  GATE_ROT_ACW(GATE_ARM_EAST, 1),
  GATE_ROT_NONE,                  GATE_ROT_NONE,                  GATE_ROT_NONE,                   GATE_ROT_NONE,
  GATE_ROT_NONE,                  GATE_ROT_NONE,                  GATE_ROT_NONE,                   GATE_ROT_NONE,
];

/** 1:1 decomp `sRotatingGate_RotationInfoSouth[4 * 4]` (rotating_gate.c:502-508). */
const sRotatingGate_RotationInfoSouth: number[] = [
  GATE_ROT_NONE,                   GATE_ROT_NONE,                   GATE_ROT_NONE,                  GATE_ROT_NONE,
  GATE_ROT_NONE,                   GATE_ROT_NONE,                   GATE_ROT_NONE,                  GATE_ROT_NONE,
  GATE_ROT_ACW(GATE_ARM_WEST, 1),  GATE_ROT_ACW(GATE_ARM_WEST, 0),  GATE_ROT_CW(GATE_ARM_EAST, 0),  GATE_ROT_CW(GATE_ARM_EAST, 1),
  GATE_ROT_NONE,                   GATE_ROT_NONE,                   GATE_ROT_NONE,                  GATE_ROT_NONE,
];

/** 1:1 decomp `sRotatingGate_RotationInfoWest[4 * 4]` (rotating_gate.c:510-516). */
const sRotatingGate_RotationInfoWest: number[] = [
  GATE_ROT_NONE,  GATE_ROT_ACW(GATE_ARM_NORTH, 1),  GATE_ROT_NONE,  GATE_ROT_NONE,
  GATE_ROT_NONE,  GATE_ROT_ACW(GATE_ARM_NORTH, 0),  GATE_ROT_NONE,  GATE_ROT_NONE,
  GATE_ROT_NONE,  GATE_ROT_CW(GATE_ARM_SOUTH, 0),   GATE_ROT_NONE,  GATE_ROT_NONE,
  GATE_ROT_NONE,  GATE_ROT_CW(GATE_ARM_SOUTH, 1),   GATE_ROT_NONE,  GATE_ROT_NONE,
];

/** 1:1 decomp `sRotatingGate_RotationInfoEast[4 * 4]` (rotating_gate.c:518-524). */
const sRotatingGate_RotationInfoEast: number[] = [
  GATE_ROT_NONE,  GATE_ROT_NONE,  GATE_ROT_CW(GATE_ARM_NORTH, 1),   GATE_ROT_NONE,
  GATE_ROT_NONE,  GATE_ROT_NONE,  GATE_ROT_CW(GATE_ARM_NORTH, 0),   GATE_ROT_NONE,
  GATE_ROT_NONE,  GATE_ROT_NONE,  GATE_ROT_ACW(GATE_ARM_SOUTH, 0),  GATE_ROT_NONE,
  GATE_ROT_NONE,  GATE_ROT_NONE,  GATE_ROT_ACW(GATE_ARM_SOUTH, 1),  GATE_ROT_NONE,
];

// ─── Arm position tables 1:1 decomp ───────────────────────────────────────

interface Coords8 {
  x: number;
  y: number;
}

/** 1:1 decomp `sRotatingGate_ArmPositionsClockwiseRotation[]` (rotating_gate.c:528-530). */
const sRotatingGate_ArmPositionsClockwiseRotation: Coords8[] = [
  { x:  0, y: -1 }, { x:  1, y: -2 }, { x:  0, y:  0 }, { x:  1, y:  0 },
  { x: -1, y:  0 }, { x: -1, y:  1 }, { x: -1, y: -1 }, { x: -2, y: -1 },
];

/** 1:1 decomp `sRotatingGate_ArmPositionsAntiClockwiseRotation[]` (rotating_gate.c:532-534). */
const sRotatingGate_ArmPositionsAntiClockwiseRotation: Coords8[] = [
  { x: -1, y: -1 }, { x: -1, y: -2 }, { x:  0, y: -1 }, { x:  1, y: -1 },
  { x:  0, y:  0 }, { x:  0, y:  1 }, { x: -1, y:  0 }, { x: -2, y:  0 },
];

/** 1:1 decomp `sRotatingGate_ArmLayout[][4 * 2]` (rotating_gate.c:538-619).
 *  12 shapes × 8 bytes (= 4 arms × {short, long} = 8 entries).
 *  Order: L1, L2, L3, L4, T1, T2, T3, T4, UNUSED_T1..T4. */
const sRotatingGate_ArmLayout: number[][] = [
  // L-shape gates (shapes 0-3)
  [ 1, 0,  1, 0,  0, 0,  0, 0 ],  // L1
  [ 1, 1,  1, 0,  0, 0,  0, 0 ],  // L2
  [ 1, 0,  1, 1,  0, 0,  0, 0 ],  // L3
  [ 1, 1,  1, 1,  0, 0,  0, 0 ],  // L4
  // T-shape gates (shapes 4-7)
  [ 1, 0,  1, 0,  1, 0,  0, 0 ],  // T1
  [ 1, 1,  1, 0,  1, 0,  0, 0 ],  // T2
  [ 1, 0,  1, 1,  1, 0,  0, 0 ],  // T3
  [ 1, 0,  1, 0,  1, 1,  0, 0 ],  // T4
  // Unused T-shape gates (shapes 8-11)
  [ 1, 1,  1, 1,  1, 0,  0, 0 ],
  [ 1, 1,  1, 0,  1, 1,  0, 0 ],
  [ 1, 0,  1, 1,  1, 1,  0, 0 ],
  [ 1, 1,  1, 1,  1, 1,  0, 0 ],
];

// ─── State (= 1:1 decomp static EWRAM_DATA) ───────────────────────────────

/** 1:1 decomp `static EWRAM_DATA u8 sRotatingGate_GateSpriteIds[ROTATING_GATE_PUZZLE_MAX]`
 *  (rotating_gate.c:621). Sprite IDs of the gates, or MAX_SPRITES if not created.
 *  R4 debt: Phaser sprites not ported → all stay MAX_SPRITES. */
const sRotatingGate_GateSpriteIds: number[] = new Array(ROTATING_GATE_PUZZLE_MAX).fill(MAX_SPRITES);

/** 1:1 decomp `static EWRAM_DATA const struct RotatingGatePuzzle *sRotatingGate_PuzzleConfig`
 *  (rotating_gate.c:622). Pointer to the current config. */
let sRotatingGate_PuzzleConfig: RotatingGatePuzzle[] | null = null;

/** 1:1 decomp `static EWRAM_DATA u8 sRotatingGate_PuzzleCount` (rotating_gate.c:623). */
let sRotatingGate_PuzzleCount = 0;

/** Our impl: the VAR_TEMP_0 byte array is replaced by a local 32-byte buffer.
 *  1:1 decomp uses `GetVarPointer(VAR_TEMP_0)` which returns a `u16 *` cast to
 *  `u8 *` for byte-level access (= 16 vars × 2 bytes = 32 bytes). The gate
 *  orientations are stored here. STATIC_ASSERT guarantees MAX_GATES <= 32.
 *  Reset on map enter via `RotatingGate_ResetAllGateOrientations`. */
const sGateOrientationsBuffer: Uint8Array = new Uint8Array(32);

// ─── Visual data 1:1 decomp (OAM + templates) ─────────────────────────────

/** 1:1 decomp `sOamData_RotatingGateLarge` (rotating_gate.c:237-252) : 64×64, affine NORMAL,
 *  priority 2, paletteNum 2. (shape 0 = square, size 3 = 64×64.) */
const sOamData_RotatingGateLarge = {
  shape: 0 as const, size: 3 as const, priority: 2, paletteNum: 2,
  affineMode: ST_OAM_AFFINE_NORMAL as 1, paletteMode: 0 as const, objMode: 0 as const,
};

/** 1:1 decomp `sOamData_RotatingGateRegular` (rotating_gate.c:254-269) : 32×32 (L1/T1).
 *  (shape 0 = square, size 2 = 32×32.) */
const sOamData_RotatingGateRegular = {
  shape: 0 as const, size: 2 as const, priority: 2, paletteNum: 2,
  affineMode: ST_OAM_AFFINE_NORMAL as 1, paletteMode: 0 as const, objMode: 0 as const,
};

/** 1:1 decomp `sSpriteTemplate_RotatingGateLarge` (rotating_gate.c:466-475).
 *  ⚠️ paletteTag: decomp = TAG_NONE (paletteNum=2 direct); we point at the loaded gate tag
 *  (renderer adaptation, see header). affineAnims = table name (sprite-affine-extras.ts). */
const sSpriteTemplate_RotatingGateLarge: SpriteTemplate = {
  tileTag: ROTATING_GATE_TILE_TAG,
  paletteTag: ROTATING_GATE_PAL_TAG,   // decomp: TAG_NONE (= 65535) — see header
  oam: sOamData_RotatingGateLarge,
  anims: null,
  affineAnims: 'sSpriteAffineAnimTable_RotatingGate',
  callback: SpriteCallback_RotatingGate,
};
void TAG_NONE;  // documentary reference (decomp paletteTag value)

/** 1:1 decomp `sSpriteTemplate_RotatingGateRegular` (rotating_gate.c:477-486). */
const sSpriteTemplate_RotatingGateRegular: SpriteTemplate = {
  tileTag: ROTATING_GATE_TILE_TAG,
  paletteTag: ROTATING_GATE_PAL_TAG,
  oam: sOamData_RotatingGateRegular,
  anims: null,
  affineAnims: 'sSpriteAffineAnimTable_RotatingGate',
  callback: SpriteCallback_RotatingGate,
};

// ─── Assets (PNG preload → sheets) ──────────────────────────────────
// 1:1 decomp `sRotatingGatesGraphicsTable` (rotating_gate.c:271-282): 8 sheets
// {tiles, size, ROTATING_GATE_TILE_TAG + GATE_SHAPE_*}. Here the bytes come from the
// PNG pipeline (loadIndexedPngStrict). The order = shapes L1,L2,L3,L4,T1,T2,T3,T4.

const _gateGfxNames = ['l1', 'l2', 'l3', 'l4', 't1', 't2', 't3', 't4'];
const _gateGfxShapes = [
  GATE_SHAPE_L1, GATE_SHAPE_L2, GATE_SHAPE_L3, GATE_SHAPE_L4,
  GATE_SHAPE_T1, GATE_SHAPE_T2, GATE_SHAPE_T3, GATE_SHAPE_T4,
];
/** Sheets table built at preload (= 1:1 sRotatingGatesGraphicsTable, PNG data). */
const sRotatingGatesGraphicsTable: Array<{ data: Uint8Array; size: number; tag: number }> = [];
let _gatePalData: Uint16Array | null = null;
let _gateGfxLoaded = false;         // PNG bytes decoded (JS)
let _gatePicsLoaded = false;        // sheets + palette loaded into VRAM/pal-RAM (LoadRotatingGatePics)
let _gateGfxLoadPromise: Promise<void> | null = null;

/** Preloads the 8 gate PNGs + the embedded palette. Idempotent. */
function preloadRotatingGateGfx(): Promise<void> {
  if (_gateGfxLoaded) return Promise.resolve();
  if (_gateGfxLoadPromise) return _gateGfxLoadPromise;
  _gateGfxLoadPromise = (async () => {
    for (let i = 0; i < _gateGfxNames.length; i++) {
      const png = await loadIndexedPngStrict(`/decomp/em/rotating_gates/${_gateGfxNames[i]}.png`, 4);
      sRotatingGatesGraphicsTable[i] = {
        data: png.charData,
        size: png.charData.length,
        tag: ROTATING_GATE_TILE_TAG + _gateGfxShapes[i],
      };
      if (!_gatePalData) _gatePalData = png.palette;  // palette identical across the 8 shapes
    }
    _gateGfxLoaded = true;
  })();
  return _gateGfxLoadPromise;
}

// ─── 1:1 decomp public + static functions ─────────────────────────────────

/** 1:1 decomp `GetCurrentMapRotatingGatePuzzleType(void)` (rotating_gate.c:625-640).
 *  Checks current map vs Fortree Gym / Trick House Puzzle 6 via gMapHeader.id.
 *  Returns PUZZLE_NONE for demo maps (= early-return path). */
export function GetCurrentMapRotatingGatePuzzleType(): number {
  const mapId = gMapHeader?.id;
  if (mapId === 'FortreeCity_Gym') return PUZZLE_FORTREE_CITY_GYM;
  if (mapId === 'Route110_TrickHousePuzzle6') return PUZZLE_ROUTE110_TRICK_HOUSE_PUZZLE6;
  return PUZZLE_NONE;
}

/** 1:1 decomp `RotatingGate_ResetAllGateOrientations(void)` (rotating_gate.c:642-649).
 *  Inits the VAR_TEMP_0 byte array buffer with the initial orientations of the
 *  puzzle config. */
function RotatingGate_ResetAllGateOrientations(): void {
  if (!sRotatingGate_PuzzleConfig) return;
  for (let i = 0; i < sRotatingGate_PuzzleCount; i++) {
    sGateOrientationsBuffer[i] = sRotatingGate_PuzzleConfig[i].orientation;
  }
}

/** 1:1 decomp `RotatingGate_GetGateOrientation(u8 gateId)` (rotating_gate.c:651-654). */
function RotatingGate_GetGateOrientation(gateId: number): number {
  return sGateOrientationsBuffer[gateId];
}

/** 1:1 decomp `RotatingGate_SetGateOrientation(u8 gateId, u8 orientation)` (rotating_gate.c:656-659). */
function RotatingGate_SetGateOrientation(gateId: number, orientation: number): void {
  sGateOrientationsBuffer[gateId] = orientation;
}

/** 1:1 decomp `RotatingGate_RotateInDirection(u8 gateId, u32 rotationDirection)`
 *  (rotating_gate.c:661-678). Increment/decrement orientation modulo
 *  GATE_ORIENTATION_MAX = 4. */
function RotatingGate_RotateInDirection(gateId: number, rotationDirection: number): void {
  let orientation = RotatingGate_GetGateOrientation(gateId);
  if (rotationDirection === ROTATE_ANTICLOCKWISE) {
    if (orientation) orientation--;
    else orientation = GATE_ORIENTATION_270;
  } else {
    orientation++;
    orientation = orientation % GATE_ORIENTATION_MAX;
  }
  RotatingGate_SetGateOrientation(gateId, orientation);
}

/** 1:1 decomp `RotatingGate_LoadPuzzleConfig(void)` (rotating_gate.c:680-702).
 *  Set sRotatingGate_PuzzleConfig + sRotatingGate_PuzzleCount according to puzzle type
 *  + reset gateSpriteIds to MAX_SPRITES. */
function RotatingGate_LoadPuzzleConfig(): void {
  const puzzleType = GetCurrentMapRotatingGatePuzzleType();
  switch (puzzleType) {
    case PUZZLE_FORTREE_CITY_GYM:
      sRotatingGate_PuzzleConfig = sRotatingGate_FortreePuzzleConfig;
      sRotatingGate_PuzzleCount = sRotatingGate_FortreePuzzleConfig.length;
      break;
    case PUZZLE_ROUTE110_TRICK_HOUSE_PUZZLE6:
      sRotatingGate_PuzzleConfig = sRotatingGate_TrickHousePuzzleConfig;
      sRotatingGate_PuzzleCount = sRotatingGate_TrickHousePuzzleConfig.length;
      break;
    case PUZZLE_NONE:
    default:
      return;
  }
  for (let i = 0; i < ROTATING_GATE_PUZZLE_MAX - 1; i++) {
    sRotatingGate_GateSpriteIds[i] = MAX_SPRITES;
  }
}

/** 1:1 decomp `RotatingGate_CanRotate(u8 gateId, s32 rotationDirection)`
 *  (rotating_gate.c:850-893). Checks that no arm of the gate collides with
 *  an impassable map tile after rotation. BUGFIX decomp taken (= collision
 *  range 0-3, any value != 0 is impassable). */
function RotatingGate_CanRotate(gateId: number, rotationDirection: number): boolean {
  if (!sRotatingGate_PuzzleConfig) return false;
  let armPos: Coords8[];
  if (rotationDirection === ROTATE_ANTICLOCKWISE)
    armPos = sRotatingGate_ArmPositionsAntiClockwiseRotation;
  else if (rotationDirection === ROTATE_CLOCKWISE)
    armPos = sRotatingGate_ArmPositionsClockwiseRotation;
  else return false;

  const orientation = RotatingGate_GetGateOrientation(gateId);
  const shape = sRotatingGate_PuzzleConfig[gateId].shape;
  const x = sRotatingGate_PuzzleConfig[gateId].x + MAP_OFFSET;
  const y = sRotatingGate_PuzzleConfig[gateId].y + MAP_OFFSET;

  // Loop through the gate's "arms" clockwise (north, south, east, west).
  for (let i = GATE_ARM_NORTH; i <= GATE_ARM_WEST; i++) {
    for (let j = 0; j < GATE_ARM_MAX_LENGTH; j++) {
      const armIndex = 2 * ((orientation + i) % 4) + j;
      if (sRotatingGate_ArmLayout[shape][2 * i + j]) {
        // BUGFIX decomp: any non-zero collision = impassable.
        if (MapGridGetCollisionAt(x + armPos[armIndex].x, y + armPos[armIndex].y) !== 0) {
          return false;
        }
      }
    }
  }
  return true;
}

/** 1:1 decomp `RotatingGate_HasArm(u8 gateId, u8 armInfo)` (rotating_gate.c:895-903).
 *  Decodes armInfo (= arm number + longArm flag) and checks whether the gate has an arm
 *  at this position according to its shape + orientation. */
function RotatingGate_HasArm(gateId: number, armInfo: number): number {
  if (!sRotatingGate_PuzzleConfig) return 0;
  const arm = (armInfo / 2) | 0;
  const isLongArm = armInfo % 2;
  const armOrientation = ((arm - RotatingGate_GetGateOrientation(gateId) + 4) % 4);
  const shape = sRotatingGate_PuzzleConfig[gateId].shape;
  return sRotatingGate_ArmLayout[shape][armOrientation * 2 + isLongArm];
}

/** 1:1 decomp `RotatingGate_TriggerRotationAnimation(u8 gateId, s32 rotationDirection)`
 *  (rotating_gate.c:905-913). Sets sprite.data[1]=rotationDirection + data[2]=orientation;
 *  the SpriteCallback will read this data on the next tick to start the affine anim. No-op if the
 *  gate has no sprite (out of viewport = MAX_SPRITES sentinel). */
function RotatingGate_TriggerRotationAnimation(gateId: number, rotationDirection: number): void {
  if (sRotatingGate_GateSpriteIds[gateId] !== MAX_SPRITES) {
    const sprite = getRuntime().gSprites[sRotatingGate_GateSpriteIds[gateId]];
    if (sprite) {
      sprite.data[1] = rotationDirection;
      sprite.data[2] = RotatingGate_GetGateOrientation(gateId);
    }
  }
}

/** 1:1 decomp `RotatingGate_GetRotationInfo(u8 direction, s16 x, s16 y)`
 *  (rotating_gate.c:915-931). Looks up the direction-specific table by
 *  position (x, y) in a 4x4 grid centered on the gate. Returns
 *  encoded rotation info or GATE_ROT_NONE if no rotation. */
function RotatingGate_GetRotationInfo(direction: number, x: number, y: number): number {
  let ptr: number[];
  if (direction === DIR_NORTH) ptr = sRotatingGate_RotationInfoNorth;
  else if (direction === DIR_SOUTH) ptr = sRotatingGate_RotationInfoSouth;
  else if (direction === DIR_WEST) ptr = sRotatingGate_RotationInfoWest;
  else if (direction === DIR_EAST) ptr = sRotatingGate_RotationInfoEast;
  else return GATE_ROT_NONE;
  return ptr[y * 4 + x];
}

/** 1:1 decomp `RotatingGate_InitPuzzle(void)` (rotating_gate.c:933-940).
 *  Called on map enter (= ResumeMap / LoadMapInStepsLocal). Inits config +
 *  resets orientations if the current map has a rotating gate puzzle. */
export function RotatingGate_InitPuzzle(): void {
  if (GetCurrentMapRotatingGatePuzzleType()) {
    RotatingGate_LoadPuzzleConfig();
    RotatingGate_ResetAllGateOrientations();
  }
}

/** 1:1 decomp `GetMapCoordsFromSpritePos(s16 x, s16 y, s16 *destX, s16 *destY)`
 *  (event_object_movement.c:4793-4799). Converts MAP coords (INTERNAL) into sprite
 *  screen coords (the sprite `coordOffsetEnabled` then follows the camera via
 *  gSpriteCoordOffset). Ported here (and not in object-events.ts) for the same reason as
 *  `SetSpritePosToMapCoords` (field_camera.ts): avoid an import cycle + depends only on
 *  gSaveBlock1Ptr.pos + gTotalCamera. */
function GetMapCoordsFromSpritePos(x: number, y: number): { x: number; y: number } {
  const pos = gSaveBlock1Ptr.pos;
  return {
    x: ((x - pos.x) << 4) - gTotalCamera.pixelOffsetX,
    y: ((y - pos.y) << 4) - gTotalCamera.pixelOffsetY,
  };
}

/** 1:1 decomp `RotatingGate_CreateGatesWithinViewport(s16 deltaX, s16 deltaY)`
 *  (rotating_gate.c:704-726). Iterates the puzzle + creates the gates whose position is inside
 *  the camera's bounding box AND not yet created (== MAX_SPRITES). The `_gateGfxLoaded` guard
 *  (adaptation: async PNG loading) skips creation until the
 *  sheets are ready; InitPuzzleAndGraphics calls Create(0,0) again on load. */
function RotatingGate_CreateGatesWithinViewport(deltaX: number, deltaY: number): void {
  if (!_gatePicsLoaded || !sRotatingGate_PuzzleConfig) return;
  const pos = gSaveBlock1Ptr.pos;
  const x = pos.x - 2;
  const x2 = pos.x + MAP_OFFSET_W + 2;
  const y = pos.y - 2;
  const y2 = pos.y + MAP_OFFSET_H;

  for (let i = 0; i < sRotatingGate_PuzzleCount; i++) {
    const x3 = sRotatingGate_PuzzleConfig[i].x + MAP_OFFSET;
    const y3 = sRotatingGate_PuzzleConfig[i].y + MAP_OFFSET;
    if (y <= y3 && y2 >= y3 && x <= x3 && x2 >= x3 &&
        sRotatingGate_GateSpriteIds[i] === MAX_SPRITES) {
      sRotatingGate_GateSpriteIds[i] = RotatingGate_CreateGate(i, deltaX, deltaY);
    }
  }
}

/** 1:1 decomp `RotatingGate_CreateGate(u8 gateId, s16 deltaX, s16 deltaY)`
 *  (rotating_gate.c:728-760). Creates the gate sprite (template Large/Regular according to shape),
 *  set data[0]=gateId + coordOffsetEnabled, positions it via GetMapCoordsFromSpritePos, hides it
 *  if out of viewport, starts the static affine anim = current orientation. */
function RotatingGate_CreateGate(gateId: number, deltaX: number, deltaY: number): number {
  if (!sRotatingGate_PuzzleConfig) return MAX_SPRITES;
  const rt = getRuntime();
  const gate = sRotatingGate_PuzzleConfig[gateId];

  // 1:1: struct copy (template = sSpriteTemplate_RotatingGate{Regular,Large}) then override tileTag.
  const base = (gate.shape === GATE_SHAPE_L1 || gate.shape === GATE_SHAPE_T1)
    ? sSpriteTemplate_RotatingGateRegular
    : sSpriteTemplate_RotatingGateLarge;
  const template: SpriteTemplate = { ...base, oam: { ...base.oam } };
  template.tileTag = gate.shape + ROTATING_GATE_TILE_TAG;

  const spriteId = CreateSprite(template, 0, 0, 0x94);
  if (spriteId === MAX_SPRITES) return MAX_SPRITES;

  const x = gate.x + MAP_OFFSET;
  const y = gate.y + MAP_OFFSET;

  const sprite = rt.gSprites[spriteId];
  if (!sprite) return MAX_SPRITES;
  sprite.data[0] = gateId;
  sprite.coordOffsetEnabled = true;

  const world = GetMapCoordsFromSpritePos(x + deltaX, y + deltaY);
  sprite.x = world.x;
  sprite.y = world.y;
  RotatingGate_HideGatesOutsideViewport(sprite, rt);
  StartSpriteAffineAnim(sprite, RotatingGate_GetGateOrientation(gateId));

  return spriteId;
}

/** 1:1 decomp `SpriteCallback_RotatingGate(struct Sprite *sprite)` (rotating_gate.c:762-792).
 *  Every frame: hides the gate if out of viewport; if data[1] = ROTATE_ANTICLOCKWISE/CLOCKWISE
 *  (set by TriggerRotationAnimation), starts the matching affine anim (+8 if bike/dash =
 *  speed ≠ normal) + SE_ROTATING_GATE, then resets data[1] = ROTATE_NONE. */
function SpriteCallback_RotatingGate(sprite: DecompSprite, rt: DecompRuntime): void {
  let affineAnimation: number;
  const rotationDirection = sprite.data[1];
  const orientation = sprite.data[2];

  RotatingGate_HideGatesOutsideViewport(sprite, rt);

  if (rotationDirection === ROTATE_ANTICLOCKWISE) {
    affineAnimation = orientation + 4;
    if (GetPlayerSpeed() !== PLAYER_SPEED_NORMAL) affineAnimation += 8;
    PlaySE(SE_ROTATING_GATE);
    StartSpriteAffineAnim(sprite, affineAnimation);
  } else if (rotationDirection === ROTATE_CLOCKWISE) {
    affineAnimation = orientation + 8;
    if (GetPlayerSpeed() !== PLAYER_SPEED_NORMAL) affineAnimation += 8;
    PlaySE(SE_ROTATING_GATE);
    StartSpriteAffineAnim(sprite, affineAnimation);
  }

  sprite.data[1] = ROTATE_NONE;
}

/** 1:1 decomp `RotatingGate_HideGatesOutsideViewport(struct Sprite *sprite)`
 *  (rotating_gate.c:794-815). Sets sprite.invisible = TRUE if the gate (64×64) goes off-screen.
 *  Reproduces the C types: x/y = u16, x2/y2 = s16; comparison `(s16)x`. */
function RotatingGate_HideGatesOutsideViewport(sprite: DecompSprite, rt: DecompRuntime): void {
  const toU16 = (v: number): number => v & 0xFFFF;
  const toS16 = (v: number): number => (v << 16) >> 16;

  sprite.invisible = false;
  const xu = toU16(sprite.x + sprite.x2 + sprite.centerToCornerVecX + rt.gSpriteCoordOffsetX);
  const yu = toU16(sprite.y + sprite.y2 + sprite.centerToCornerVecY + rt.gSpriteCoordOffsetY);

  const x2 = toS16(xu + 64); // Dimensions of the rotating gate
  const y2 = toS16(yu + 64);

  if (toS16(xu) > DISPLAY_WIDTH + 16 - 1 || x2 < -16) {
    sprite.invisible = true;
  }

  if (toS16(yu) > DISPLAY_HEIGHT + 16 - 1 || y2 < -16) {
    sprite.invisible = true;
  }
}

/** 1:1 decomp `LoadRotatingGatePics(void)` (rotating_gate.c:817-820) :
 *  `LoadSpriteSheets(sRotatingGatesGraphicsTable)`. + loading the gate palette under the
 *  dedicated tag (renderer adaptation, see header; the decomp assumes OBJ slot 2 is pre-filled). */
function LoadRotatingGatePics(): void {
  if (!_gateGfxLoaded) {
    console.error('[LoadRotatingGatePics] gate gfx not yet preloaded — call ignored');
    return;
  }
  LoadSpriteSheets(sRotatingGatesGraphicsTable);
  if (_gatePalData) LoadSpritePalette({ data: _gatePalData, tag: ROTATING_GATE_PAL_TAG });
  else console.error('[LoadRotatingGatePics] gate palette missing');
  _gatePicsLoaded = true;
}

/** 1:1 decomp `RotatingGate_DestroyGatesOutsideViewport(void)` (rotating_gate.c:822-848).
 *  Destroys (FreeSpriteOamMatrix + DestroySprite) the gates whose position has left the
 *  camera bounding box, and resets their slot to MAX_SPRITES. */
function RotatingGate_DestroyGatesOutsideViewport(): void {
  if (!sRotatingGate_PuzzleConfig) return;
  const rt = getRuntime();
  const pos = gSaveBlock1Ptr.pos;
  const x = pos.x - 2;
  const x2 = pos.x + MAP_OFFSET_W + 2;
  const y = pos.y - 2;
  const y2 = pos.y + MAP_OFFSET_H;

  for (let i = 0; i < sRotatingGate_PuzzleCount; i++) {
    const xGate = sRotatingGate_PuzzleConfig[i].x + MAP_OFFSET;
    const yGate = sRotatingGate_PuzzleConfig[i].y + MAP_OFFSET;

    if (sRotatingGate_GateSpriteIds[i] === MAX_SPRITES) continue;

    if (xGate < x || xGate > x2 || yGate < y || yGate > y2) {
      const sprite = rt.gSprites[sRotatingGate_GateSpriteIds[i]];
      if (sprite) {
        FreeSpriteOamMatrix(sprite);
        DestroySprite(sprite);
      }
      sRotatingGate_GateSpriteIds[i] = MAX_SPRITES;
    }
  }
}

/** 1:1 decomp `RotatingGatePuzzleCameraUpdate(s16 deltaX, s16 deltaY)`
 *  (rotating_gate.c:942-949). Called at each camera tile-boundary (via field-globals
 *  bridge from CameraUpdate): creates the entering gates + destroys those leaving the viewport. */
export function RotatingGatePuzzleCameraUpdate(deltaX: number, deltaY: number): void {
  if (GetCurrentMapRotatingGatePuzzleType()) {
    RotatingGate_CreateGatesWithinViewport(deltaX, deltaY);
    RotatingGate_DestroyGatesOutsideViewport();
  }
}

/** 1:1 decomp `RotatingGate_InitPuzzleAndGraphics(void)` (rotating_gate.c:951-959) :
 *    LoadRotatingGatePics(); RotatingGate_LoadPuzzleConfig(); RotatingGate_CreateGatesWithinViewport(0, 0);
 *  Tile loading is ASYNC (PNG fetch): the config is set synchronously (immediate collision
 *  1:1), then the graphics sequence runs as soon as the sheets are ready (~a few frames). */
export function RotatingGate_InitPuzzleAndGraphics(): void {
  if (GetCurrentMapRotatingGatePuzzleType()) {
    RotatingGate_LoadPuzzleConfig();  // sync: config set before the 1st collision check
    preloadRotatingGateGfx().then(() => {
      if (!GetCurrentMapRotatingGatePuzzleType()) return;  // map left during the fetch
      LoadRotatingGatePics();
      RotatingGate_LoadPuzzleConfig();
      RotatingGate_CreateGatesWithinViewport(0, 0);
    }).catch((e) => console.error('[RotatingGate_InitPuzzleAndGraphics]', e));
  }
}

/** 1:1 decomp `CheckForRotatingGatePuzzleCollision(u8 direction, s16 x, s16 y)`
 *  (rotating_gate.c:961-997). Full check: if the player tries to walk in
 *  direction from (x, y), and a gate is nearby, either rotates the gate
 *  (= return FALSE = no collision) or returns TRUE = blocked.
 *
 *  x, y = INTERNAL coords (= +MAP_OFFSET already). */
export function CheckForRotatingGatePuzzleCollision(
  direction: number, x: number, y: number,
): boolean {
  if (!GetCurrentMapRotatingGatePuzzleType()) return false;
  if (!sRotatingGate_PuzzleConfig) return false;
  for (let i = 0; i < sRotatingGate_PuzzleCount; i++) {
    const gateX = sRotatingGate_PuzzleConfig[i].x + MAP_OFFSET;
    const gateY = sRotatingGate_PuzzleConfig[i].y + MAP_OFFSET;
    if (gateX - 2 <= x && x <= gateX + 1 && gateY - 2 <= y && y <= gateY + 1) {
      const centerX = x - gateX + 2;
      const centerY = y - gateY + 2;
      const rotationInfo = RotatingGate_GetRotationInfo(direction, centerX, centerY);
      if (rotationInfo !== GATE_ROT_NONE) {
        const rotationDirection = (rotationInfo & 0xF0) >> 4;
        const armInfo = rotationInfo & 0xF;
        if (RotatingGate_HasArm(i, armInfo)) {
          if (RotatingGate_CanRotate(i, rotationDirection)) {
            RotatingGate_TriggerRotationAnimation(i, rotationDirection);
            RotatingGate_RotateInDirection(i, rotationDirection);
            return false;
          }
          return true;
        }
      }
    }
  }
  return false;
}

/** 1:1 decomp `CheckForRotatingGatePuzzleCollisionWithoutAnimation(u8 direction, s16 x, s16 y)`
 *  (rotating_gate.c:999-1035). "Static" variant: no anim trigger nor
 *  orientation update. Used by trainer line-of-sight. */
export function CheckForRotatingGatePuzzleCollisionWithoutAnimation(
  direction: number, x: number, y: number,
): boolean {
  if (!GetCurrentMapRotatingGatePuzzleType()) return false;
  if (!sRotatingGate_PuzzleConfig) return false;
  for (let i = 0; i < sRotatingGate_PuzzleCount; i++) {
    const gateX = sRotatingGate_PuzzleConfig[i].x + MAP_OFFSET;
    const gateY = sRotatingGate_PuzzleConfig[i].y + MAP_OFFSET;
    if (gateX - 2 <= x && x <= gateX + 1 && gateY - 2 <= y && y <= gateY + 1) {
      const centerX = x - gateX + 2;
      const centerY = y - gateY + 2;
      const rotationInfo = RotatingGate_GetRotationInfo(direction, centerX, centerY);
      if (rotationInfo !== GATE_ROT_NONE) {
        const armInfo = rotationInfo & 0xF;
        const rotationDirection = (rotationInfo & 0xF0) >> 4;
        if (RotatingGate_HasArm(i, armInfo)) {
          if (!RotatingGate_CanRotate(i, rotationDirection)) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

// ─── Anti-cycle bridge: registers the camera update ──────────────────
// CameraUpdate (field_camera.ts) calls callRotatingGatePuzzleCameraUpdate at the
// tile-boundary (1:1 field_camera.c:417) — indirection via field-globals to
// avoid the field-camera ↔ rotating_gate import cycle.
_registerRotatingGatePuzzleCameraUpdate(RotatingGatePuzzleCameraUpdate);
