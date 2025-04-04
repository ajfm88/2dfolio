/**
 * field_camera.ts — 1:1 mirror of `src/field_camera.c` (overworld scroll engine).
 *
 * Source of truth (= NEVER diverge):
 *   - `refs/pokeemeraude/src/field_camera.c`
 *
 * Extraction debt (= functions hosted here but from another .c, to be moved out
 * eventually): `CameraMove` (fieldmap.c:649 — M3-adapted version intimately coupled
 * to the camera system `_camPos`/`_pendingConnection`) + `_clearMirageTowerPulseBlend
 * Effect` (mirage_tower.c:303 — no-op, Mirage Tower not ported).
 *
 * In-house glue / M3 deviations (= no strict decomp equivalent): VRAM push layer
 * (flushOverworldTilemaps/clearOverworldTilemaps), connection-transition signal
 * (_pendingConnection / getPendingConnection), camera focus via `_camPos`
 * local (instead of gSaveBlock1Ptr->pos directly), redraw flags, scene hooks, devtools
 * trace. Everything else = field_camera.c 1:1 strict.
 *
 * Circular buffer architecture 32x32 BG (= 16x16 metatiles):
 *   - The GBA BG screen = 32x32 BG tiles = 256x256 px = 16x16 metatiles.
 *   - The visible screen = 240x160 px = 15x10 metatiles.
 *   - So 1 extra metatile in each direction (= buffer for scroll).
 *
 *   - sFieldCameraOffset.xTileOffset / yTileOffset (modulo 32) = which BG tile
 *     in the 32x32 screen corresponds to the top-left of the map view.
 *     When the camera scrolls by N tiles, xTileOffset += N (mod 32). No
 *     need to redraw the whole map — just 1 new row/column entering
 *     the view.
 *
 *   - sFieldCameraOffset.xPixelOffset / yPixelOffset = sub-tile pixel offset.
 *     Written into REG_OFFSET_BG{1,2,3}HOFS/VOFS every frame via
 *     FieldUpdateBgTilemapScroll.
 *
 * CameraUpdate flow (1:1 decomp:360-426):
 *   1. Gets movementSpeedX/Y (= driven by player movement or Camera object).
 *   2. If it crosses a tile boundary, deltaX/Y = ±1 (= 1 tile).
 *   3. AddCameraTileOffset(±2, 0) (= 2 BG tiles = 1 metatile).
 *   4. RedrawMapSlice* in the direction of the scroll.
 *   5. AddCameraPixelOffset(speedX, speedY).
 *   6. gTotalCameraPixelOffsetX/Y -= speed (= to position sprites).
 *
 * Decomp notation:
 *   - "x" = column in metatiles
 *   - "tile" = BG tile (= 8x8 px)
 *   - 1 metatile = 2x2 BG tiles
 */
import { DestroySprite } from './sprite';
import type { DecompRuntime } from '../harness/runtime/decomp-runtime';
import {
  type MapLayout,
  MapGridGetMetatileIdAt,
  MapGridGetMetatileLayerTypeAt,
  NUM_METATILES_IN_PRIMARY,
  NUM_METATILES_TOTAL,
  NUM_TILES_PER_METATILE,
  METATILE_LAYER_TYPE_NORMAL,
  METATILE_LAYER_TYPE_COVERED,
  METATILE_LAYER_TYPE_SPLIT,
  gMapHeader,
  gCamera,
  GetMapBorderIdAt,
  GetIncomingConnection,
  SaveMapView,
  SetPositionFromConnection,
  TransitionToConnection,
  MoveMapViewToBackup,
  setRedrawWholeMapViewHook,
} from './fieldmap';
import { gPlayerAvatar } from './field_player_avatar';
import type { MapConnection } from './fieldmap';
import {
  REG_OFFSET_BG1HOFS, REG_OFFSET_BG1VOFS,
  REG_OFFSET_BG2HOFS, REG_OFFSET_BG2VOFS,
  REG_OFFSET_BG3HOFS, REG_OFFSET_BG3VOFS,
} from '../harness/runtime/decomp-runtime';
import { callUpdateObjectEventsForCameraUpdate, callAddCameraObject, callRotatingGatePuzzleCameraUpdate } from './engine/field/field-globals';
import { getRuntime } from '../harness/runtime/decomp-globals';

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { CONNECTION_NONE, CONNECTION_INVALID } from '../include/constants/global';

// ─── 1:1 decomp `struct FieldCameraOffset` (field_camera.c:17-24) ───────────

interface FieldCameraOffset {
  xPixelOffset: number;
  yPixelOffset: number;
  xTileOffset: number;
  yTileOffset: number;
  copyBGToVRAM: boolean;
}

// ─── 1:1 decomp EWRAM/COMMON_DATA globals ───────────────────────────────────

/** 1:1 decomp `static struct FieldCameraOffset sFieldCameraOffset` (field_camera.c:36). */
const sFieldCameraOffset: FieldCameraOffset = {
  xPixelOffset: 0,
  yPixelOffset: 0,
  xTileOffset: 0,
  yTileOffset: 0,
  copyBGToVRAM: true,
};

/** 1:1 decomp `static s16 sHorizontalCameraPan` (field_camera.c:37). Pan used
 *  for the pan effects (= bike/zoom). 0 by default. */
let sHorizontalCameraPan = 0;
/** 1:1 decomp `sVerticalCameraPan = 32` after `InstallCameraPanAheadCallback`
 *  (field_camera.c:453, called by ResumeMap overworld.c:2139). Default 32 =
 *  visible window shifts down 2 metatiles → player rendered at view row 7
 *  (= 1:1 decomp), avoids OOB writes in RedrawMapSlice* at the last rows of the map.
 *  With the +8 in FieldUpdateBgTilemapScroll, BG_VOFS = yPixelOffset + 40. */
let sVerticalCameraPan = 32;

/** 1:1 decomp `COMMON_DATA u16 gTotalCameraPixelOffsetX/Y` (field_camera.c:43-44).
 *  Tracking of the total displacement to position the overworld sprites
 *  (= derived gSpriteCoordOffsetX/Y). */
export const gTotalCamera = { pixelOffsetX: 0, pixelOffsetY: 0 };

/** 1:1 decomp `EWRAM_DATA struct Camera gCamera` (fieldmap.c:30 / global.fieldmap.h).
 *  Set by CameraMove (fieldmap.c:649):
 *    - `gCamera.active = FALSE` at the start (= reset at each tile boundary).
 *    - If cross-border: `gCamera.active = TRUE`, `gCamera.x = old_pos.x - new_pos.x`,
 *      `gCamera.y = old_pos.y - new_pos.y` (= logical delta to translate the
 *      NPCs to the frame of the new map).
 *  Read by UpdateObjectEventCoordsForCameraUpdate (event_object_movement.c:2167):
 *    if `gCamera.active`, translates `currentCoords/initialCoords/previousCoords`
 *    of all active NPCs.
 *
 *  Phase 4.8 audit: this flag was missing → we called UpdateObjectEventCoordsFor
 *  CameraUpdate manually in handleConnectionTransition without a control flag,
 *  which worked but was not 1:1 decomp.
 *
 *  ⚠️ DEDUP (2026-06-25): `gCamera` was defined HERE **AND** in fieldmap.ts = TWO
 *  separate objects → desync (field_camera wrote its own, read by event_object_movement; but
 *  field_tasks.ts read the one from fieldmap, NEVER written → its cross-border branch was dead).
 *  The decomp has only ONE `gCamera` (fieldmap.c:30). We import it from fieldmap.ts (1:1 home) and
 *  re-export it for the importers of field_camera (event_object_movement…). A single store. */
export { gCamera };

/** 1:1 decomp `struct CameraObject gFieldCamera` (field_camera.c:42).
 *  Tracks player sprite for camera follow. Phase 4.2: simplified version
 *  without sprite tracking (= driven directly by OverworldScene). */
export interface FieldCameraObject {
  movementSpeedX: number;
  movementSpeedY: number;
  /** Sub-tile pixel offset modulo 16 (= position within the current tile). */
  x: number;
  y: number;
  spriteId: number;
  callback: ((cam: FieldCameraObject) => void) | null;
}
export const gFieldCamera: FieldCameraObject = {
  movementSpeedX: 0,
  movementSpeedY: 0,
  x: 0,
  y: 0,
  spriteId: 0,
  callback: null,
};

// ─── 1:1 decomp helpers (field_camera.c:46-67) ──────────────────────────────

/** 1:1 decomp `ResetCameraOffset(cameraOffset)` (field_camera.c:46-53). */
function ResetCameraOffset(cameraOffset: FieldCameraOffset): void {
  cameraOffset.xTileOffset = 0;
  cameraOffset.yTileOffset = 0;
  cameraOffset.xPixelOffset = 0;
  cameraOffset.yPixelOffset = 0;
  cameraOffset.copyBGToVRAM = true;
}

/** 1:1 decomp `AddCameraTileOffset(cameraOffset, x, y)` (field_camera.c:55-61).
 *  Wrap modulo 32 (= circular buffer of 32 BG tiles). */
function AddCameraTileOffset(cameraOffset: FieldCameraOffset, xOffset: number, yOffset: number): void {
  cameraOffset.xTileOffset = ((cameraOffset.xTileOffset + xOffset) % 32 + 32) % 32;
  cameraOffset.yTileOffset = ((cameraOffset.yTileOffset + yOffset) % 32 + 32) % 32;
}

/** 1:1 decomp `AddCameraPixelOffset(cameraOffset, x, y)` (field_camera.c:63-67). */
function AddCameraPixelOffset(cameraOffset: FieldCameraOffset, xOffset: number, yOffset: number): void {
  cameraOffset.xPixelOffset += xOffset;
  cameraOffset.yPixelOffset += yOffset;
}

/** 1:1 decomp `ResetFieldCamera()` (field_camera.c:69-72). */
export function ResetFieldCamera(): void {
  ResetCameraOffset(sFieldCameraOffset);
}

// ─── 1:1 decomp camera panning helpers (field_camera.c:437-507) ─────────────

/** 1:1 decomp `static void (*sFieldCameraPanningCallback)(void)` (field_camera.c:40). */
let sFieldCameraPanningCallback: (() => void) | null = null;
/** 1:1 decomp `static bool8 sBikeCameraPanFlag` (field_camera.c:39). */
let sBikeCameraPanFlag = false;
/** 1:1 decomp `EWRAM_DATA bool8 gUnusedBikeCameraAheadPanback = FALSE` (field_camera.c:15).
 *  Stays FALSE at runtime → `CameraPanningCB_PanAhead` always enters the
 *  `InstallCameraPanAheadCallback()` branch. */
const gUnusedBikeCameraAheadPanback = false;

/** 1:1 decomp `gSpriteCoordOffsetX/Y` (field_camera.c:461-462). Read by the
 *  overworld sprites (= OBJ with `coordOffsetEnabled = TRUE`) to shift their
 *  position by the total pan + camera offset. */
export const gSpriteCoordOffset = { x: 0, y: 0 };

/** 1:1 decomp `CameraPanningCB_PanAhead(void)` (field_camera.c:465-507).
 *  With `gUnusedBikeCameraAheadPanback = FALSE` constant, reduces to
 *  `InstallCameraPanAheadCallback()` (= re-install + reset pan vars). */
function CameraPanningCB_PanAhead(): void {
  if (!gUnusedBikeCameraAheadPanback) {
    InstallCameraPanAheadCallback();
  }
  // else: dead path bike camera pan (= never reached in the game).
}

/** 1:1 decomp `SetCameraPanningCallback(void (*callback)(void))` (field_camera.c:437-440). */
export function SetCameraPanningCallback(callback: (() => void) | null): void {
  sFieldCameraPanningCallback = callback;
}

/** 1:1 decomp `InstallCameraPanAheadCallback()` (field_camera.c:448-454).
 *  Called in `ResumeMap` (overworld.c:2139) on each map load. */
export function InstallCameraPanAheadCallback(): void {
  sFieldCameraPanningCallback = CameraPanningCB_PanAhead;
  sBikeCameraPanFlag = false;
  sHorizontalCameraPan = 0;
  sVerticalCameraPan = 32;
}

/** 1:1 decomp `UpdateCameraPanning(void)` (field_camera.c:456-463). Called
 *  each frame of the main overworld loop (= 1:1 decomp `CB1_Overworld` →
 *  `CB2_Overworld` chain). Triggers the pan callback then derives
 *  `gSpriteCoordOffsetX/Y`, which the overworld sprites use to position
 *  themselves via `coordOffsetEnabled`. */
export function UpdateCameraPanning(): void {
  if (sFieldCameraPanningCallback !== null) sFieldCameraPanningCallback();
  gSpriteCoordOffset.x = gTotalCamera.pixelOffsetX - sHorizontalCameraPan;
  gSpriteCoordOffset.y = gTotalCamera.pixelOffsetY - sVerticalCameraPan - 8;
  // Mirror on the runtime (= sprite system, where gSpriteCoordOffsetX/Y live in
  // the decomp sprite.c) so that `syncSpritesToOam`/`UpdateOamCoords` applies
  // the offset to the `coordOffsetEnabled` sprites without an import cycle.
  const rt = getRuntime();
  rt.gSpriteCoordOffsetX = gSpriteCoordOffset.x;
  rt.gSpriteCoordOffsetY = gSpriteCoordOffset.y;
}

/** 1:1 decomp `MoveCameraAndRedrawMap(int deltaX, int deltaY)` (field_camera.c:428-435).
 *  Marked `unused` in the decomp. Ported for 1:1 completeness. */
export function MoveCameraAndRedrawMap(deltaX: number, deltaY: number): void {
  CameraMove(deltaX, deltaY);
  try {
    callUpdateObjectEventsForCameraUpdate(getRuntime(), deltaX, deltaY);
  } catch (e) { void e; }
  DrawWholeMapView();
  gTotalCamera.pixelOffsetX -= deltaX * 16;
  gTotalCamera.pixelOffsetY -= deltaY * 16;
}

/** 1:1 decomp `CameraUpdateCallback(struct CameraObject *fieldCamera)` (field_camera.c:332-339).
 *  Reads movementSpeedX/Y from the tracked camera sprite (= AddCameraObject) to
 *  drive the scroll. sCamera_MoveX = data[2], sCamera_MoveY = data[3]. */
function CameraUpdateCallback(cam: FieldCameraObject): void {
  if (cam.spriteId !== 0) {
    const s = getRuntime().gSprites[cam.spriteId];
    if (s) {
      cam.movementSpeedX = s.data[2];
      cam.movementSpeedY = s.data[3];
    }
  }
}

/** 1:1 decomp `InitCameraUpdateCallback(u8 trackedSpriteId)` (field_camera.c:351-358).
 *  Destroys the old camera sprite, creates a CameraObject following `trackedSpriteId`
 *  (= the player sprite) and installs CameraUpdateCallback. AddCameraObject is
 *  called via field-globals (anti-cycle object-events↔field-camera). */
export function InitCameraUpdateCallback(trackedSpriteId: number): number {
  if (gFieldCamera.spriteId !== 0) {
    const old = getRuntime().gSprites[gFieldCamera.spriteId];
    if (old) DestroySprite(old.spriteId);
  }
  gFieldCamera.spriteId = callAddCameraObject(trackedSpriteId);
  gFieldCamera.callback = CameraUpdateCallback;
  return 0;
}

/** 1:1 decomp `ResetCameraUpdateInfo()` (field_camera.c:341-349) — reset
 *  gFieldCamera state (= speeds + sub-tile pixel offset). Called at map load
 *  (= ResumeMap), otherwise the scroll is buggy after a warp (= stale state from the
 *  previous map → wiggle / split visual at the next step).
 *  Also resets gTotalCamera (= 1:1 decomp `InitObjectEventsLocal:2168` which
 *  sets gTotalCameraPixelOffsetX/Y = 0).
 *
 *  [M3-C3.2] Destroys the CameraObject of the previous map BEFORE zeroing
 *  `spriteId`. In the decomp, the warp goes through `ResetSpriteData()` which erases
 *  ALL gSprites (including the CameraObject); our engine does not reset the
 *  sprites in bulk on warp → without this, the CameraObject LEAKS (camCount grows by 1
 *  per warp) and the orphan generates a spurious teleport delta (camera jumps).
 *  `InitCameraUpdateCallback` cannot destroy it because `spriteId` is already 0
 *  here (= why the decomp relies on the external sprite reset). */
export function ResetCameraUpdateInfo(): void {
  if (gFieldCamera.spriteId !== 0) {
    const cam = getRuntime().gSprites[gFieldCamera.spriteId];
    // Guard: only destroys if it really is the CameraObject sprite (slot not reused).
    if (cam && cam.callback && cam.callback.name === 'SpriteCB_CameraObject') {
      DestroySprite(cam.spriteId);
    }
  }
  gFieldCamera.movementSpeedX = 0;
  gFieldCamera.movementSpeedY = 0;
  gFieldCamera.x = 0;
  gFieldCamera.y = 0;
  gFieldCamera.spriteId = 0;
  gFieldCamera.callback = null;
  gTotalCamera.pixelOffsetX = 0;
  gTotalCamera.pixelOffsetY = 0;
}

// ─── 1:1 decomp FieldUpdateBgTilemapScroll (field_camera.c:74-86) ───────────

/** Writes the BG hofs/vofs of layers BG1/BG2/BG3 according to the current pixel offset.
 *
 *  1:1 decomp `field_camera.c:74-86`:
 *  ```c
 *  void FieldUpdateBgTilemapScroll(void) {
 *    s32 r5 = sFieldCameraOffset.xPixelOffset + sHorizontalCameraPan;
 *    s32 r4 = sVerticalCameraPan + sFieldCameraOffset.yPixelOffset + 8;  // ← +8 is critical
 *    SetGpuReg(REG_BG1HOFS, r5);
 *    SetGpuReg(REG_BG1VOFS, r4);
 *    ...
 *  }
 *  ```
 *
 *  The `+ 8` shifts the whole BG down by 8 px. This is because the decomp
 *  renders an effective "view" 240×144 at the top (= 18 rows visible) with a
 *  dialog textbox (= 2 rows = 32px) that can overlay BG0 at the bottom. The sprite
 *  player center y = 80 (= row 5 mid) becomes row 5 mid + 8 = 88. The rendered BG
 *  shifts by 8 → the sprite stays visually aligned with the tile.
 *
 *  Opus 2.5 audit: before this fix, the `+ 8` was omitted "Phase 4.3 without dialogue".
 *  But Phase 4.5 wired the dialog box → visible sprite/BG drift. Reintroduced
 *  to match 1:1 decomp + sprite y at boot adjusted with the +8 offset. */
/** Suspend flag: when true, FieldUpdateBgTilemapScroll early-returns without
 *  touching the BG scrolls. Used by the UI scenes that reuse BG1/2/3
 *  for their own layout (= ChooseStarter, BattleStartTransition, etc.) —
 *  equivalent of the decomp `SetMainCallback2(CB2_OtherScene)`, which swaps the main
 *  callback2 and so bypasses FieldUpdateBgTilemapScroll. Set to false in the
 *  cleanup phase to re-enable the overworld scroll. */
let _fieldCameraSuspended = false;

export function setFieldCameraSuspended(suspended: boolean): void {
  _fieldCameraSuspended = suspended;
}

export function FieldUpdateBgTilemapScroll(rt: DecompRuntime): void {
  if (_fieldCameraSuspended) return;
  const r5 = sFieldCameraOffset.xPixelOffset + sHorizontalCameraPan;
  const r4 = sVerticalCameraPan + sFieldCameraOffset.yPixelOffset + 8;

  // 1:1 decomp `field_camera.c:80-85` — no mask on the CPU side. The HW BG_HOFS/VOFS
  // register mask is already applied via the 9-bit register definition. Masking on the TS CPU side overwrote
  // the sign bit on negative values (-3 & 0x1FF = 509) → BG_HOFS jumped 512 px
  // = visible snap of 1 tile = "1 tile off" post-warp bug.
  rt.SetGpuReg(REG_OFFSET_BG1HOFS, r5);
  rt.SetGpuReg(REG_OFFSET_BG1VOFS, r4);
  rt.SetGpuReg(REG_OFFSET_BG2HOFS, r5);
  rt.SetGpuReg(REG_OFFSET_BG2VOFS, r4);
  rt.SetGpuReg(REG_OFFSET_BG3HOFS, r5);
  rt.SetGpuReg(REG_OFFSET_BG3VOFS, r4);
}

/** 1:1 decomp `GetCameraOffsetWithPan(x, y)` (field_camera.c:88-92).
 *  Returns the pixel offset + pan (= used by sprite positioning). */
export function GetCameraOffsetWithPan(): { x: number; y: number } {
  return {
    x: sFieldCameraOffset.xPixelOffset + sHorizontalCameraPan,
    y: sFieldCameraOffset.yPixelOffset + sVerticalCameraPan + 8,
  };
}

// ─── 1:1 decomp DrawMetatile + buffers tilemap (field_camera.c:245-310) ─────

/** Tilemap buffers BG1/BG2/BG3 (= 32x32 u16 = 1024 entries each).
 *  1:1 decomp `gOverworldTilemapBuffer_Bg1/Bg2/Bg3` (field_camera.c). Written by
 *  DrawMetatile, copied into VRAM mapBase via flushOverworldTilemaps().
 *
 *  Note: decomp uses BG3 = bottom, BG2 = middle, BG1 = top. Our rt.gba
 *  exposes bg(1).tilemap, bg(2).tilemap, bg(3).tilemap, which are
 *  Uint16Array views on the unified VRAM. We could therefore write directly into these
 *  views — but we keep a separate buffer to match decomp + allow partial
 *  scrolls via copyBGToVRAM. */
const gOverworldTilemapBuffer_Bg1 = new Uint16Array(32 * 32);
const gOverworldTilemapBuffer_Bg2 = new Uint16Array(32 * 32);
const gOverworldTilemapBuffer_Bg3 = new Uint16Array(32 * 32);

/** 1:1 decomp `DrawMetatile(layerType, tiles, offset)` (field_camera.c:245-310).
 *  Places the 8 BG tiles of a metatile into the 3 BG layers according to layerType. */
function DrawMetatile(layerType: number, tiles: Uint16Array, tilesOffset: number, mapOffset: number): void {
  // tilesOffset = index in tiles[] where the 8 u16 of the metatile start (= metatileId * 8).
  // mapOffset = position in the 32x32 BG screen (= y*32 + x). The metatile occupies
  //             4 BG tiles: (mapOffset, mapOffset+1, mapOffset+0x20, mapOffset+0x21).
  const t = tiles;
  const o = tilesOffset;
  const m = mapOffset;

  switch (layerType) {
    case METATILE_LAYER_TYPE_SPLIT:
      // Bottom 4 → BG3
      gOverworldTilemapBuffer_Bg3[m] = t[o];
      gOverworldTilemapBuffer_Bg3[m + 1] = t[o + 1];
      gOverworldTilemapBuffer_Bg3[m + 0x20] = t[o + 2];
      gOverworldTilemapBuffer_Bg3[m + 0x21] = t[o + 3];
      // Middle = transparent
      gOverworldTilemapBuffer_Bg2[m] = 0;
      gOverworldTilemapBuffer_Bg2[m + 1] = 0;
      gOverworldTilemapBuffer_Bg2[m + 0x20] = 0;
      gOverworldTilemapBuffer_Bg2[m + 0x21] = 0;
      // Top 4 → BG1
      gOverworldTilemapBuffer_Bg1[m] = t[o + 4];
      gOverworldTilemapBuffer_Bg1[m + 1] = t[o + 5];
      gOverworldTilemapBuffer_Bg1[m + 0x20] = t[o + 6];
      gOverworldTilemapBuffer_Bg1[m + 0x21] = t[o + 7];
      break;

    case METATILE_LAYER_TYPE_COVERED:
      // Bottom 4 → BG3
      gOverworldTilemapBuffer_Bg3[m] = t[o];
      gOverworldTilemapBuffer_Bg3[m + 1] = t[o + 1];
      gOverworldTilemapBuffer_Bg3[m + 0x20] = t[o + 2];
      gOverworldTilemapBuffer_Bg3[m + 0x21] = t[o + 3];
      // Top 4 → BG2
      gOverworldTilemapBuffer_Bg2[m] = t[o + 4];
      gOverworldTilemapBuffer_Bg2[m + 1] = t[o + 5];
      gOverworldTilemapBuffer_Bg2[m + 0x20] = t[o + 6];
      gOverworldTilemapBuffer_Bg2[m + 0x21] = t[o + 7];
      // Top BG1 = transparent
      gOverworldTilemapBuffer_Bg1[m] = 0;
      gOverworldTilemapBuffer_Bg1[m + 1] = 0;
      gOverworldTilemapBuffer_Bg1[m + 0x20] = 0;
      gOverworldTilemapBuffer_Bg1[m + 0x21] = 0;
      break;

    case METATILE_LAYER_TYPE_NORMAL:
    default:
      // 1:1 decomp: "garbage" pattern 0x3014 on BG3 (= normally hidden by BG2).
      gOverworldTilemapBuffer_Bg3[m] = 0x3014;
      gOverworldTilemapBuffer_Bg3[m + 1] = 0x3014;
      gOverworldTilemapBuffer_Bg3[m + 0x20] = 0x3014;
      gOverworldTilemapBuffer_Bg3[m + 0x21] = 0x3014;
      // Bottom 4 → BG2
      gOverworldTilemapBuffer_Bg2[m] = t[o];
      gOverworldTilemapBuffer_Bg2[m + 1] = t[o + 1];
      gOverworldTilemapBuffer_Bg2[m + 0x20] = t[o + 2];
      gOverworldTilemapBuffer_Bg2[m + 0x21] = t[o + 3];
      // Top 4 → BG1 (covers player)
      gOverworldTilemapBuffer_Bg1[m] = t[o + 4];
      gOverworldTilemapBuffer_Bg1[m + 1] = t[o + 5];
      gOverworldTilemapBuffer_Bg1[m + 0x20] = t[o + 6];
      gOverworldTilemapBuffer_Bg1[m + 0x21] = t[o + 7];
      break;
  }
}

/** Pushes the 3 tilemap buffers BG1/BG2/BG3 to their respective VRAM mapBase.
 *  Call after DrawWholeMapView or DrawMetatileAt. */
export function flushOverworldTilemaps(rt: DecompRuntime): void {
  // BG1 mapBase = e.g. 28 (= mapBaseIndex 28 → VRAM offset 28 * 0x800 = 0xE000).
  // bg(N).tilemap is a Uint16Array view on the unified VRAM at the mapBase offset.
  rt.gba.bg(1).tilemap.set(gOverworldTilemapBuffer_Bg1);
  rt.gba.bg(2).tilemap.set(gOverworldTilemapBuffer_Bg2);
  rt.gba.bg(3).tilemap.set(gOverworldTilemapBuffer_Bg3);
}

/** Resets the tilemap buffers (= clear). Call before DrawWholeMapView to
 *  avoid residue from the previous map. */
export function clearOverworldTilemaps(): void {
  gOverworldTilemapBuffer_Bg1.fill(0);
  gOverworldTilemapBuffer_Bg2.fill(0);
  gOverworldTilemapBuffer_Bg3.fill(0);
}

// ─── 1:1 decomp DrawMetatileAt + DrawWholeMapView (field_camera.c:226-243 + 100-121) ──

/** 1:1 decomp `DrawMetatileAt(mapLayout, offset, x, y)` (field_camera.c:226-243).
 *  Looks up metatileId via MapGridGetMetatileIdAt(x, y) and dispatches to the right
 *  tileset (primary / secondary) to get the 8 u16 BG tiles. */
export function DrawMetatileAt(mapLayout: MapLayout, mapOffset: number, x: number, y: number): void {
  let metatileId = MapGridGetMetatileIdAt(x, y);
  let metatiles: Uint16Array;
  if (metatileId > NUM_METATILES_TOTAL) metatileId = 0;
  if (metatileId < NUM_METATILES_IN_PRIMARY) {
    metatiles = mapLayout.primaryTileset.metatiles;
  } else {
    metatiles = mapLayout.secondaryTileset.metatiles;
    metatileId -= NUM_METATILES_IN_PRIMARY;
  }
  DrawMetatile(MapGridGetMetatileLayerTypeAt(x, y),
    metatiles, metatileId * NUM_TILES_PER_METATILE, mapOffset);
}

/** 1:1 decomp `DrawWholeMapViewInternal(x, y, mapLayout)` (field_camera.c:100-121).
 *  Draws the visible 16x16 metatiles (= 32x32 BG tiles = 256x256 px) with
 *  wrap modulo 32 according to xTileOffset/yTileOffset. */
function DrawWholeMapViewInternal(camX: number, camY: number, mapLayout: MapLayout): void {
  for (let i = 0; i < 32; i += 2) {
    let temp = sFieldCameraOffset.yTileOffset + i;
    if (temp >= 32) temp -= 32;
    const r6 = temp * 32;
    for (let j = 0; j < 32; j += 2) {
      let tempX = sFieldCameraOffset.xTileOffset + j;
      if (tempX >= 32) tempX -= 32;
      DrawMetatileAt(mapLayout, r6 + tempX, camX + j / 2, camY + i / 2);
    }
  }
}

/** 1:1 decomp `DrawWholeMapView(void)` (field_camera.c:94-98):
 *      DrawWholeMapViewInternal(gSaveBlock1Ptr->pos.x, gSaveBlock1Ptr->pos.y,
 *                                gMapHeader.mapLayout);
 *      sFieldCameraOffset.copyBGToVRAM = TRUE;
 *
 *  Strict 1:1 signature (= no args). Reads `_camPos` (= gSaveBlock1Ptr->pos
 *  TS-side equivalent) + `gMapHeader.mapLayout` internally. Cause of the bug
 *  user-flag "Using the PC temporarily moves us one tile to the right"
 *  (2026-05-21): before, camX/camY/mapLayout were taken as args, and the
 *  callers (pc-anim.ts, truck-cinematic.ts) passed `gPlayerAvatar.x/y`
 *  instead of `_camPos.x/y` → desync between the BG redraw and the
 *  real camera position → visible 1-tile shift. The decomp ALWAYS uses
 *  `gSaveBlock1Ptr->pos`, which is the camera focus (post-step), not
 *  necessarily = player avatar position during transitions. */
export function DrawWholeMapView(): void {
  if (!gMapHeader) {
    console.warn('[field-camera] DrawWholeMapView: gMapHeader null, skipping');
    return;
  }
  DrawWholeMapViewInternal(_camPos.x, _camPos.y, gMapHeader.mapLayout);
  sFieldCameraOffset.copyBGToVRAM = true;
}

// ─── 1:1 decomp RedrawMapSlice* (field_camera.c:138-202) ────────────────────

/** 1:1 decomp `RedrawMapSliceNorth(cameraOffset, mapLayout)` (field_camera.c:138-155).
 *  Redraws the TOP row of the buffer (= 16 metatiles at y_player + 14 but wrap
 *  via yTileOffset+28). Call when the camera scrolls toward the NORTH (= y decreases). */
function RedrawMapSliceNorth(camX: number, camY: number, mapLayout: MapLayout): void {
  let temp = sFieldCameraOffset.yTileOffset + 28;
  if (temp >= 32) temp -= 32;
  const r7 = temp * 32;
  for (let i = 0; i < 32; i += 2) {
    let tempX = sFieldCameraOffset.xTileOffset + i;
    if (tempX >= 32) tempX -= 32;
    // decomp uses gSaveBlock1Ptr->pos.x + i/2, gSaveBlock1Ptr->pos.y + 14
    // (= bottom row in player-relative coords, but the wrap makes it land
    // at the top of the circular buffer).
    DrawMetatileAt(mapLayout, r7 + tempX, camX + i / 2, camY + 14);
  }
}

/** 1:1 decomp `RedrawMapSliceSouth(cameraOffset, mapLayout)` (field_camera.c:157-170). */
function RedrawMapSliceSouth(camX: number, camY: number, mapLayout: MapLayout): void {
  const r7 = sFieldCameraOffset.yTileOffset * 32;
  for (let i = 0; i < 32; i += 2) {
    let tempX = sFieldCameraOffset.xTileOffset + i;
    if (tempX >= 32) tempX -= 32;
    DrawMetatileAt(mapLayout, r7 + tempX, camX + i / 2, camY);
  }
}

/** 1:1 decomp `RedrawMapSliceEast(cameraOffset, mapLayout)` (field_camera.c:172-185). */
function RedrawMapSliceEast(camX: number, camY: number, mapLayout: MapLayout): void {
  const r6 = sFieldCameraOffset.xTileOffset;
  for (let i = 0; i < 32; i += 2) {
    let tempY = sFieldCameraOffset.yTileOffset + i;
    if (tempY >= 32) tempY -= 32;
    DrawMetatileAt(mapLayout, tempY * 32 + r6, camX, camY + i / 2);
  }
}

/** 1:1 decomp `RedrawMapSliceWest(cameraOffset, mapLayout)` (field_camera.c:187-202). */
function RedrawMapSliceWest(camX: number, camY: number, mapLayout: MapLayout): void {
  let r5 = sFieldCameraOffset.xTileOffset + 28;
  if (r5 >= 32) r5 -= 32;
  for (let i = 0; i < 32; i += 2) {
    let tempY = sFieldCameraOffset.yTileOffset + i;
    if (tempY >= 32) tempY -= 32;
    DrawMetatileAt(mapLayout, tempY * 32 + r5, camX + 14, camY + i / 2);
  }
}

/** 1:1 decomp `RedrawMapSlicesForCameraUpdate(cameraOffset, x, y)` (field_camera.c:123-136).
 *  x, y are the deltas (= ±2 for 1 metatile in the direction of the scroll). */
function RedrawMapSlicesForCameraUpdate(camX: number, camY: number, dx: number, dy: number): void {
  if (!gMapHeader) return;
  const mapLayout = gMapHeader.mapLayout;
  if (dx > 0) {
    _trace('RedrawMapSliceWest', { camX, mapColRedrawn: camX + 14, BGcolDest: (sFieldCameraOffset.xTileOffset + 28) % 32 });
    RedrawMapSliceWest(camX, camY, mapLayout);
  }
  if (dx < 0) {
    _trace('RedrawMapSliceEast', { camX, mapColRedrawn: camX, BGcolDest: sFieldCameraOffset.xTileOffset });
    RedrawMapSliceEast(camX, camY, mapLayout);
  }
  if (dy > 0) {
    _trace('RedrawMapSliceNorth', { camY, mapRowRedrawn: camY + 14, BGrowDest: (sFieldCameraOffset.yTileOffset + 28) % 32 });
    RedrawMapSliceNorth(camX, camY, mapLayout);
  }
  if (dy < 0) {
    _trace('RedrawMapSliceSouth', { camY, mapRowRedrawn: camY, BGrowDest: sFieldCameraOffset.yTileOffset });
    RedrawMapSliceSouth(camX, camY, mapLayout);
  }
  sFieldCameraOffset.copyBGToVRAM = true;
}

// ─── 1:1 decomp MapPosToBgTilemapOffset + CurrentMapDrawMetatileAt ──────────

/** 1:1 decomp `MapPosToBgTilemapOffset(cameraOffset, x, y)` (field_camera.c:312-330).
 *  Converts (mapX, mapY) to an index in the 32x32 BG screen (= circular buffer).
 *  Returns -1 if outside the view. */
export function MapPosToBgTilemapOffset(camX: number, camY: number, x: number, y: number): number {
  let dx = (x - camX) * 2;
  if (dx >= 32 || dx < 0) return -1;
  dx = dx + sFieldCameraOffset.xTileOffset;
  if (dx >= 32) dx -= 32;

  let dy = (y - camY) * 2;
  if (dy >= 32 || dy < 0) return -1;
  dy = dy + sFieldCameraOffset.yTileOffset;
  if (dy >= 32) dy -= 32;

  return dy * 32 + dx;
}

/** 1:1 decomp `CurrentMapDrawMetatileAt(x, y)` (field_camera.c:204-213). */
export function CurrentMapDrawMetatileAt(camX: number, camY: number, x: number, y: number): void {
  if (!gMapHeader) return;
  const offset = MapPosToBgTilemapOffset(camX, camY, x, y);
  if (offset >= 0) {
    DrawMetatileAt(gMapHeader.mapLayout, offset, x, y);
    sFieldCameraOffset.copyBGToVRAM = true;
  }
}

/** 1:1 decomp `DrawDoorMetatileAt(x, y, tiles)` (field_camera.c:215-224).
 *  Draws a metatile with layerType=COVERED (= bottom layer = door tiles,
 *  top layer = transparent over). Used by field-door.ts to patch
 *  the tilemap during the door animation.
 *
 *  @param camX/camY  Camera focus position in map coords.
 *  @param x/y        Position of the metatile to draw (= map coords).
 *  @param tiles      8 u16 BG tilemap entries (= output of BuildDoorTiles).
 *                    [0..3] = bottom layer (door tiles), [4..7] = top layer (= 0). */
export function DrawDoorMetatileAt(
  camX: number, camY: number, x: number, y: number, tiles: Uint16Array,
): void {
  const offset = MapPosToBgTilemapOffset(camX, camY, x, y);
  if (offset >= 0) {
    DrawMetatile(METATILE_LAYER_TYPE_COVERED, tiles, 0, offset);
    sFieldCameraOffset.copyBGToVRAM = true;
  }
}

// ─── 1:1 decomp CameraUpdate (field_camera.c:360-426) ───────────────────────

/** Camera position (= top-left metatile of current view, in gBackupMapLayout coords).
 *  1:1 decomp `gSaveBlock1Ptr->pos` (= SaveBlock1.pos, struct Coords16, global.h:992).
 *  Single source shared with gPlayerAvatar.x/y (= getter/setter alias in
 *  player-avatar.ts). Eliminates the historical desync cam.x ≠ player.x.
 *
 *  PHASE A.2: dynamic getter (= every access goes through the Proxy gSaveBlock1Ptr
 *  which reads the current GetSaveBlock1().pos). Survives LoadSavedGame (= reassign
 *  sCurrentBlock1) without a stale ref. */
const _camPos: { x: number; y: number } = {} as { x: number; y: number };
Object.defineProperty(_camPos, 'x', {
  get(): number { return gSaveBlock1Ptr.pos.x; },
  set(v: number): void { gSaveBlock1Ptr.pos.x = v; },
  enumerable: true,
  configurable: true,
});
Object.defineProperty(_camPos, 'y', {
  get(): number { return gSaveBlock1Ptr.pos.y; },
  set(v: number): void { gSaveBlock1Ptr.pos.y = v; },
  enumerable: true,
  configurable: true,
});

/** DEV: trace buffer for movement debugging. Each event (= deltaX/Y fire,
 *  RedrawMapSlice*) pushes here. window.dev.movementLog() reads + clears.
 *  Added to debug "map broken on scroll" Phase 4.3. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const _moveTrace: Array<Record<string, any>> = [];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(globalThis as any).__moveTrace = _moveTrace;
function _trace(event: string, data: Record<string, unknown>): void {
  if (_moveTrace.length < 200) {
    _moveTrace.push({ t: _moveTrace.length, event, ...data });
  }
}
export function clearMovementTrace(): void { _moveTrace.length = 0; }
export function getMovementTrace(): ReadonlyArray<Record<string, unknown>> { return _moveTrace; }

export function GetCameraTopLeftCoords(): { x: number; y: number } {
  return { x: _camPos.x, y: _camPos.y };
}

/** DEVTOOLS (read-only, no effect): snapshot of the internal camera state to
 *  diagnose the "BG shifted on warp" glitch. Exposes `sFieldCameraOffset`
 *  (tile/pixel offset of the BG buffer) + `_camPos` (world focus painted by
 *  DrawWholeMapView) + the pans. When the BG slides while `_camPos`/bgV
 *  are constant, it is `tileOffset` that desyncs. Same spirit as
 *  `getMovementTrace` above. */
export function __getFieldCameraDebug(): Record<string, number | boolean> {
  return {
    camX: _camPos.x, camY: _camPos.y,
    xTileOffset: sFieldCameraOffset.xTileOffset,
    yTileOffset: sFieldCameraOffset.yTileOffset,
    xPixelOffset: sFieldCameraOffset.xPixelOffset,
    yPixelOffset: sFieldCameraOffset.yPixelOffset,
    vPan: sVerticalCameraPan, hPan: sHorizontalCameraPan,
    copyBGToVRAM: sFieldCameraOffset.copyBGToVRAM,
    gTotalX: gTotalCamera.pixelOffsetX, gTotalY: gTotalCamera.pixelOffsetY,
    fcSpriteId: gFieldCamera.spriteId, fcX: gFieldCamera.x, fcY: gFieldCamera.y,
  };
}
// Devtools probe installed (live bridge to __getFieldCameraDebug): read the internal camera state
// (pixel/tile offsets, gTotalCamera, gFieldCamera) without archaeology. Read-only, no game effect.
(globalThis as Record<string, unknown>).__getFieldCameraDebug = __getFieldCameraDebug;

/** 1:1 decomp `SetSpritePosToMapCoords(s16 mapX, s16 mapY, s16 *destX, s16 *destY)`
 *  (event_object_movement.c:4801-4818). Converts MAP (INTERNAL) coords to
 *  WORLD coords for a `coordOffsetEnabled` sprite: the sprite, placed at fixed (destX,
 *  destY), then follows the camera via `gSpriteCoordOffset` (added by
 *  `UpdateOamCoords`/`syncSpritesToOam`).
 *
 *  Placed here (and not in object-events.ts = event_object_movement.c) to avoid
 *  an import cycle object-events ↔ field-effect-*; depends only on camera globals
 *  (gTotalCamera, gFieldCamera, gSaveBlock1Ptr.pos). */
export function SetSpritePosToMapCoords(mapX: number, mapY: number): { x: number; y: number } {
  const pos = gSaveBlock1Ptr.pos;
  let dx = -gTotalCamera.pixelOffsetX - gFieldCamera.x;
  let dy = -gTotalCamera.pixelOffsetY - gFieldCamera.y;
  if (gFieldCamera.x > 0) dx += 16;
  if (gFieldCamera.x < 0) dx -= 16;
  if (gFieldCamera.y > 0) dy += 16;
  if (gFieldCamera.y < 0) dy -= 16;
  return {
    x: ((mapX - pos.x) << 4) + dx,
    y: ((mapY - pos.y) << 4) + dy,
  };
}

/** 1:1 decomp `SetSpritePosToOffsetMapCoords(s16 *x, s16 *y, s16 dx, s16 dy)`
 *  (event_object_movement.c:4821-4826): SetSpritePosToMapCoords + offset (dx, dy). */
export function SetSpritePosToOffsetMapCoords(mapX: number, mapY: number, dx: number, dy: number): { x: number; y: number } {
  const p = SetSpritePosToMapCoords(mapX, mapY);
  return { x: p.x + dx, y: p.y + dy };
}

export function SetCameraTopLeftCoords(x: number, y: number): void {
  _camPos.x = x;
  _camPos.y = y;
}

/** Pending connection transition state (= signaled by CameraMove when the camera
 *  crosses a border, picked up by the MainCB2 scene to run TransitionToConnection
 *  + update player.x/y). Avoids a circular import between field-camera ↔ player-avatar. */
export interface PendingConnection {
  direction: number;        // CONNECTION_NORTH / SOUTH / WEST / EAST
  connection: MapConnection;
  /** Camera coords BEFORE the crossing delta (= gBackupMapLayout coords). */
  oldCamX: number;
  oldCamY: number;
  /** Delta that caused the crossing (= ±1 metatile). */
  deltaX: number;
  deltaY: number;
}

let _pendingConnection: PendingConnection | null = null;

export function getPendingConnection(): PendingConnection | null {
  return _pendingConnection;
}

export function clearPendingConnection(): void {
  _pendingConnection = null;
}

// Strict 1:1 note, OW workstream: the `_lastStepCamMoved` flag (PHASE B' workaround)
// was REMOVED. The decomp does not dual-write pos — only CameraMove (= fieldmap.c)
// mutates pos. PlayerStep/movement-system step ends do NOT touch pos. This is
// strict 1:1 and removes the need for any coordination flag.

/** 1:1 decomp `CameraMove(x, y)` (fieldmap.c:649-678).
 *  Updates _camPos by (deltaX, deltaY) in metatiles. If the camera crosses
 *  a border toward a connection, signals via _pendingConnection (= MainCB2
 *  scene picks it up and runs TransitionToConnection sync + updates player.x/y).
 *
 *  Returns true if a connection was crossed (= equivalent of gCamera.active=TRUE
 *  in decomp). */
/** 1:1 STRICT decomp `ClearMirageTowerPulseBlendEffect` (mirage_tower.c:303-317):
 *    if (gSaveBlock1Ptr->location.mapGroup != MAP_GROUP(MAP_ROUTE111)
 *     || gSaveBlock1Ptr->location.mapNum   != MAP_NUM(MAP_ROUTE111)
 *     || !FlagGet(FLAG_MIRAGE_TOWER_VISIBLE)
 *     || sMirageTowerPulseBlend == NULL)
 *        return;
 *    [DestroyTask + Unmark/Unload palettes]
 *
 *  Our port: strict 1:1 early-return. The PulseBlend palette system + tasks
 *  of Mirage Tower are not (yet) ported (Route 111 feature). As
 *  `sMirageTowerPulseBlend` is always NULL in our engine, the decomp
 *  also early-returns. Strict 1:1 behaviour. */
function _clearMirageTowerPulseBlendEffect(): void {
  // 1:1 decomp: check map = MAP_ROUTE111. Our mapId is a string.
  const sb1 = (globalThis as { gSaveBlock1Ptr?: { location?: { mapId?: string } } }).gSaveBlock1Ptr;
  const mapId = sb1?.location?.mapId ?? '';
  if (mapId !== 'MAP_ROUTE111') return;
  // 1:1 decomp: check FLAG_MIRAGE_TOWER_VISIBLE.
  const flags = (globalThis as { gSaveBlock1Ptr?: { flags?: Record<string, boolean> } }).gSaveBlock1Ptr?.flags;
  if (!flags?.['FLAG_MIRAGE_TOWER_VISIBLE']) return;
  // 1:1 decomp: check sMirageTowerPulseBlend != NULL. Our engine = always NULL.
  // → return (no-op). If the Mirage Tower port comes later, add DestroyTask + Unmark/Unload.
}

function CameraMove(deltaX: number, deltaY: number): boolean {
  // 1:1 decomp `gCamera.active = FALSE;` (fieldmap.c:654) — reset each tile
  // boundary. Set TRUE only if a cross-border is detected.
  gCamera.active = false;

  // 1:1 decomp `GetPostCameraMoveMapBorderId(x, y) = GetMapBorderIdAt(pos.x +
  // MAP_OFFSET + x, pos.y + MAP_OFFSET + y)`. Decomp's `pos` is in LOGICAL
  // coords so `pos + MAP_OFFSET` = playerGBackup. + delta = post-step.
  //
  // Our conv: _camPos = playerLogical (= 1:1 decomp gSaveBlock1Ptr->pos).
  //   playerGBackupX = _camPos.x + MAP_OFFSET (= 7)
  //   playerGBackupY = _camPos.y + MAP_OFFSET (= 7)
  //   post-step playerGBackup{X,Y} = _camPos + (7, 7) + delta.
  const predictedPlayerGBX = _camPos.x + 7 + deltaX;
  const predictedPlayerGBY = _camPos.y + 7 + deltaY;
  const direction = GetMapBorderIdAt(predictedPlayerGBX, predictedPlayerGBY);

  // CONNECTION_NONE (0) or CONNECTION_INVALID (-1): no border cross.
  // Moved to imports of decomp-data global-data.ts (cleanup B7).
  if (direction === CONNECTION_NONE || direction === CONNECTION_INVALID) {
    // 1:1 decomp `pos += delta` (fieldmap.c:658-659).
    _camPos.x += deltaX;
    _camPos.y += deltaY;
    // 1:1 decomp: no flag — pos is mutated here, PlayerStep skips its apply
    // (= removed). CameraMove is the only source of pos += delta.  // signal PlayerStep step end: skip its delta apply.
    return false;
  }

  // Border crossed: find the corresponding connection.
  const connection = GetIncomingConnection(direction, _camPos.x, _camPos.y);
  if (!connection) {
    // Safe fallback: no connection → non-cross behaviour.
    _camPos.x += deltaX;
    _camPos.y += deltaY;
    // 1:1 decomp: no flag — pos is mutated here, PlayerStep skips its apply
    // (= removed). CameraMove is the only source of pos += delta.
    return false;
  }

  // 1:1 decomp `CameraMove` cross-border path (fieldmap.c:649-678):
  //   SaveMapView();
  //   ClearMirageTowerPulseBlendEffect();
  //   old_x = pos.x; old_y = pos.y;
  //   connection = GetIncomingConnection(direction, pos.x, pos.y);
  //   SetPositionFromConnection(connection, direction, x, y);   ← writes pos = border
  //   LoadMapFromCameraTransition(connection->mapGroup, connection->mapNum);
  //   gCamera.active = TRUE;
  //   gCamera.x = old_x - pos.x;  // logical delta to translate NPCs
  //   gCamera.y = old_y - pos.y;
  //   pos.x += x; pos.y += y;     ← post-step (1:1 decomp)
  //   MoveMapViewToBackup(direction);
  //
  // PHASE A.2: pos = gSaveBlock1Ptr.pos single source (= alias _camPos.x/y and
  // gPlayerAvatar.x/y via Proxy + dynamic getter).

  SaveMapView();  // 1:1 decomp no-args, reads gSaveBlock1Ptr.pos directly.
  // 1:1 STRICT decomp fieldmap.c:664: ClearMirageTowerPulseBlendEffect().
  // Body 1:1 (mirage_tower.c:303-317): check Route 111 + FLAG_MIRAGE_TOWER_VISIBLE
  // + sMirageTowerPulseBlend non-null → DestroyTask + Unmark/Unload palettes.
  // Our port: early-return (= Route 111 condition false outside Route 111, and
  // PulseBlend palette system not ported = sMirageTowerPulseBlend never initialised).
  // Strict 1:1 compliant: skip if conditions are not met (= identical to the decomp
  // which also early-returns).
  _clearMirageTowerPulseBlendEffect();

  const oldX = _camPos.x;
  const oldY = _camPos.y;

  // 1:1 decomp `SetPositionFromConnection(connection, direction, x, y)` (fieldmap
  // .c:624). WRITES gSaveBlock1Ptr.pos = border (= pre-step value). Via Proxy +
  // dynamic getter, _camPos and gPlayerAvatar.x/y reflect it automatically.
  SetPositionFromConnection(connection, direction, deltaX, deltaY);

  // LoadMapFromCameraTransition: sync swap gMapHeader + InitMap + secondary
  // tileset + palette. AFTER that, gBackupMapLayout = NEW map's data.
  TransitionToConnection(connection);

  // 1:1 decomp `gCamera.active = TRUE; gCamera.x = old_x - pos.x;` etc.
  // AT THIS point, pos is still PRE-step (= border value).
  gCamera.active = true;
  gCamera.x = oldX - _camPos.x;
  gCamera.y = oldY - _camPos.y;

  // 1:1 decomp `pos.x += x; pos.y += y;` (fieldmap.c:673-674) → POST-step value.
  // PHASE B': we apply this delta 1:1 decomp here (= pos becomes post-step).
  // PlayerStep / movement-system step ends DO NOT TOUCH pos (= strict 1:1
  // decomp `field_player_avatar.c`). CameraMove is the only source of mutation.
  _camPos.x += deltaX;
  _camPos.y += deltaY;

  // 1:1 decomp `MoveMapViewToBackup(direction)` no-args, reads gSaveBlock1Ptr.pos
  // POST-step (= strict 1:1).
  MoveMapViewToBackup(direction);

  // Pending signal for scene-level handling (BGM, status, NPC orchestrator).
  // The visual swap (BG buffer) is now FULLY done by CameraMove.
  // RedrawMapSlicesForCameraUpdate, which follows in CameraUpdate, will use NEW
  // gBackupMapLayout for its partial redraw = strict 1:1 decomp.
  _pendingConnection = {
    direction,
    connection,
    oldCamX: oldX,
    oldCamY: oldY,
    deltaX,
    deltaY,
  };
  return true;
}

/** 1:1 decomp `CameraUpdate()` (field_camera.c:360-426).
 *  Called each frame of the main overworld loop. Reads gFieldCamera.movementSpeedX/Y
 *  (= driven by the player sprite or direct input), accumulates the sub-tile offset, and
 *  triggers a redraw when a tile boundary is crossed. */
export function CameraUpdate(): void {
  // Optional callback (= for CameraObject auto-follow of a sprite).
  if (gFieldCamera.callback) gFieldCamera.callback(gFieldCamera);
  const movementSpeedX = gFieldCamera.movementSpeedX;
  const movementSpeedY = gFieldCamera.movementSpeedY;
  let deltaX = 0;
  let deltaY = 0;
  const curMovementOffsetX = gFieldCamera.x;
  const curMovementOffsetY = gFieldCamera.y;

  // 1:1 decomp: detect tile boundary crossing
  if (curMovementOffsetX === 0 && movementSpeedX !== 0) {
    deltaX = movementSpeedX > 0 ? 1 : -1;
  }
  if (curMovementOffsetY === 0 && movementSpeedY !== 0) {
    deltaY = movementSpeedY > 0 ? 1 : -1;
  }
  if (curMovementOffsetX !== 0 && curMovementOffsetX === -movementSpeedX) {
    deltaX = movementSpeedX > 0 ? 1 : -1;
  }
  // 1:1 decomp BUG (preserved 1:1): decomp uses deltaX instead of deltaY
  // for this branch (see field_camera.c:401-405). We reproduce the bug exactly.
  if (curMovementOffsetY !== 0 && curMovementOffsetY === -movementSpeedY) {
    deltaX = movementSpeedY > 0 ? 1 : -1;
  }

  // Accumulate sub-tile pixel offset modulo 16.
  // 1:1 decomp: uses signed C modulo (= -2 % 16 = -2, not 14). Critical so
  // that the conditions `curOff == -movementSpeed` NEVER match
  // during a constant scroll. If we normalise to positive (= ((x % 16) + 16) % 16),
  // the conditions fire EXTRA deltaX mid-tile → wiggle bug.
  gFieldCamera.x = (gFieldCamera.x + movementSpeedX) % 16;
  gFieldCamera.y = (gFieldCamera.y + movementSpeedY) % 16;

  if (deltaX !== 0 || deltaY !== 0) {
    CameraMove(deltaX, deltaY);
    // 1:1 decomp `UpdateObjectEventsForCameraUpdate(deltaX, deltaY)`
    // (field_camera.c:416). Orchestrates UpdateObjectEventCoordsForCameraUpdate
    // (= translate NPCs if gCamera.active) + TrySpawnObjectEvents (= bounds
    // check + spawn) + RemoveObjectEventsOutsideView (= cleanup).
    //
    // CRITICAL: called ONLY at the tile boundary (= deltaX/Y non-zero) =
    // 1:1 decomp. Eliminates the mid-step capture drift we had with per-frame
    // TrySpawn (= NPCs spawned mid-step captured stale cam.y/offY).
    //
    // Skipped if _pendingConnection (= cross-border): the handleConnection
    // Transition scene will call the orchestrator after the gMapHeader swap, otherwise
    // TrySpawn would iterate the templates of the OLD map.
    if (!_pendingConnection) {
      try {
        callUpdateObjectEventsForCameraUpdate(getRuntime(), deltaX, deltaY);
      } catch (e) {
        // Runtime not yet set at a very early boot → no-op safe.
        void e;
      }
    }
    // 1:1 decomp `RotatingGatePuzzleCameraUpdate(deltaX, deltaY)` (field_camera.c:417).
    // Creates/destroys the sprites of rotating gates entering/leaving the viewport
    // (Fortree gym / Trick House). Anti-cycle bridge via field-globals.
    callRotatingGatePuzzleCameraUpdate(deltaX, deltaY);
    // R3 doc debt: 1:1 decomp `SetBerryTreesSeen()` (berry.c:1322) cross-border:
    // iterate gObjectEvents with movementType MOVEMENT_TYPE_BERRY_TREE_GROWTH in the
    // cam rect (left .. left+14, top+3 .. top+3+8) → AllowBerryTreeGrowth(treeId).
    // Needs wiring of the BERRY_TREE_GROWTH movement type + the AllowBerryTreeGrowth helper
    // (stopGrowth = false) — not yet wired (depends on the berry trees feature).
    AddCameraTileOffset(sFieldCameraOffset, deltaX * 2, deltaY * 2);
    _trace('boundary_cross', {
      deltaX, deltaY,
      newCamPos: { ..._camPos },
      newTileOffset: { x: sFieldCameraOffset.xTileOffset, y: sFieldCameraOffset.yTileOffset },
    });
    // 1:1 decomp: RedrawMapSlice* partial redraw (= a single column per
    // scroll). Critical: the decomp uses the BG wrap so that the column
    // that was view col 0 stays visible on the LEFT of the screen during the
    // next step (= naturally view col -1 visually). A full
    // DrawWholeMapView breaks this visual continuity because it overwrites these
    // columns with the logical column buffer (= mapCol pos.x+15) instead of
    // mapCol pos.x-1.
    //
    // Phase 4.9 strict 1:1 decomp: CameraMove now does the FULL SWAP
    // (= TransitionToConnection + MoveMapViewToBackup) synchronously at the crossing. At this
    // point, gBackupMapLayout = NEW map. RedrawMapSlicesForCameraUpdate uses
    // NEW gBackupMapLayout → 1:1 decomp behaviour. No need to skip any more.
    RedrawMapSlicesForCameraUpdate(_camPos.x, _camPos.y, deltaX * 2, deltaY * 2);
  }

  AddCameraPixelOffset(sFieldCameraOffset, movementSpeedX, movementSpeedY);
  gTotalCamera.pixelOffsetX -= movementSpeedX;
  gTotalCamera.pixelOffsetY -= movementSpeedY;
}

// ─── Camera panning (= bike effect, weather, etc.) ──────────────────────────

/** 1:1 decomp `SetCameraPanning(horizontal, vertical)` (field_camera.c:442-446). */
export function SetCameraPanning(horizontal: number, vertical: number): void {
  sHorizontalCameraPan = horizontal;
  sVerticalCameraPan = vertical + 32;
}

/** Accessors for the camera pan offset (= used by the sprite render to make player +
 *  NPCs shake WITH the camera during the truck cinematic etc.). 1:1 decomp:
 *  the sprites read `gSpriteCoordOffsetX/Y` which = camera pan + total camera
 *  pixel offset. Our simplification: just expose the pan here. */
export function GetCameraPanX(): number { return sHorizontalCameraPan; }
export function GetCameraPanY(): number { return sVerticalCameraPan - 32; }

// ─── Public state accessors (for debug + OverworldScene integration) ───

export function GetCameraOffsetState(): Readonly<FieldCameraOffset> {
  return sFieldCameraOffset;
}

/** Returns the BG_VOFS baseline (= sVerticalCameraPan + 8) without yPixelOffset.
 *  Useful for sprite engines that must compensate BG_VOFS to align sprites
 *  with the BG (= screen_y_sprite = world_y_sprite - BG_VOFS_baseline + offY scroll).
 *  1:1 decomp `gSpriteCoordOffsetY` proxy. */
export function GetBgVofsBaseline(): number {
  return sVerticalCameraPan + 8;
}

/** Forces a redraw of the whole map view at the next flush. Useful to reset
 *  when loading a new map (= clear before DrawWholeMapView). */
export function MarkBgRedrawPending(): void {
  sFieldCameraOffset.copyBGToVRAM = true;
}

export function IsBgRedrawPending(): boolean {
  return sFieldCameraOffset.copyBGToVRAM;
}

export function ClearBgRedrawPending(): void {
  sFieldCameraOffset.copyBGToVRAM = false;
}

// Phase 4.10 fix bug 1: register a map-loader hook → on connections refilled
// after async prefetch, redraw full map view + flush BG. Otherwise the borders
// stay visually empty even if sBackupMapData was refilled.
setRedrawWholeMapViewHook(() => {
  DrawWholeMapView();
});
