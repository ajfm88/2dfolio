/**
 * region-map.ts — Port 1:1 decomp `field_region_map.c` + `region_map.c`
 *                 (= HOENN worldmap displayed from the MB_REGION_MAP metatile).
 *
 * Source of truth (= NEVER diverge):
 *   - `refs/pokeemeraude/src/field_region_map.c` (= FieldInitRegionMap +
 *     MCB2_FieldUpdateRegionMap state machine 7 states)
 *   - `refs/pokeemeraude/src/region_map.c` (= InitRegionMap +
 *     ProcessRegionMapInput_Full + MoveRegionMapCursor_Full + constants)
 *
 * Architecture: Phaser GameObjects overlay above the TestOverworld scene
 * (= GameObjects depth high, scene non-paused, input via Phaser keys driven by
 * gMain.heldKeys/newKeys). Visual aspect 1:1 decomp (= same PNG src, cursor,
 * player icon, title, mapsec name window); runtime input aspect 1:1 (= same
 * heldKeys check D-pad + newKeys check A/B as decomp).
 *
 * Flow:
 *   1. `OpenRegionMap()` adds GameObjects to the Phaser scene (= Image map +
 *      Sprite cursor + Image player icon + Text title + Text mapsec name)
 *   2. `TickRegionMap()` polled each frame from the OverworldScene main loop:
 *      - D-pad HELD → cursor move with 4-frame throttle
 *      - A/B NEW → close + SignalWaitState
 *   3. `CloseRegionMap()` destroys GameObjects, restores field
 *
 * Constants 1:1 decomp region_map.c:41-46:
 *   MAP_WIDTH = 28, MAP_HEIGHT = 15
 *   MAPCURSOR_X_MIN = 1, MAPCURSOR_X_MAX = 28 (= 1 + 28 - 1)
 *   MAPCURSOR_Y_MIN = 2, MAPCURSOR_Y_MAX = 16 (= 2 + 15 - 1)
 *
 * Cursor position: pixel = (cursorPosX * 8, cursorPosY * 8) (= tile coords ×8).
 * Map displayed full screen GBA 240×160 (= scaled to canvas display).
 */

import type Phaser from 'phaser';
import { gSaveBlock2Ptr } from '../save/save-block-state';
import { MALE } from '../../../harness/runtime/decomp-globals';
import { FlagGet } from '../script/script-vars';
import { gMapHeader } from '../../fieldmap';

// Anti-cycle bridge (P2.3, same mechanism as field_screen_effect/trainer_see):
// the static import of scrcmd from this engine module closed the cycle
// battle_script_commands→pokedex→pokedex_area_screen→region-map→scrcmd→shop→…
// (TDZ RGB_WHITE, silent boot death). scrcmd exposes __SignalWaitState.
function SignalWaitState(): void {
  ((globalThis as Record<string, unknown>).__SignalWaitState as (() => void) | undefined)?.();
}
import { getMapDisplayName } from '../../data/map-names';
import { getString } from '../../../harness/runtime/decomp-strings';
import { getRuntime, getAsset, PlaySE } from '../../../harness/runtime/decomp-globals';
import { LockPlayerFieldControls, UnlockPlayerFieldControls } from '../../script';
import { renderTextToCanvas, preloadBitmapFont, setupBitmapFont } from '../ui/bitmap-font';
import {
  preloadRegionMapData,
  getRegionMapEntries,
  GetMapSecIdAt,
  GetMapName,
  GetMapsecType,
  CorrectSpecialMapSecId,
  MAPSECTYPE_NONE,
} from './region-map-data';

// ─── Constants 1:1 decomp region_map.c:41-46 ───────────────────────────────

const MAP_WIDTH = 28;
const MAP_HEIGHT = 15;
const MAPCURSOR_X_MIN = 1;
const MAPCURSOR_Y_MIN = 2;
const MAPCURSOR_X_MAX = MAPCURSOR_X_MIN + MAP_WIDTH - 1;
const MAPCURSOR_Y_MAX = MAPCURSOR_Y_MIN + MAP_HEIGHT - 1;

// 1:1 decomp `enum { MAP_INPUT_NONE, MAP_INPUT_MOVE_START, MAP_INPUT_MOVE_CONT,
//   MAP_INPUT_MOVE_END, MAP_INPUT_A_BUTTON, MAP_INPUT_B_BUTTON }`.
// Used in the port of ProcessRegionMapInput_Full to distinguish the events.

// GBA virtual screen size (= 240×160). The Phaser canvas scales these coords to the
// current display size.
const GBA_SCREEN_WIDTH = 240;
const GBA_SCREEN_HEIGHT = 160;

// Z-depth for the overlay GameObjects (= above the whole field).
const REGION_MAP_DEPTH = 2000;

// ─── State (= 1:1 decomp `struct RegionMap`) ──────────────────────────────
// Stored on globalThis to share between module instances (= Vite HMR
// can create 2 instances when mixing static + dynamic import → sIsOpen
// desynchronized). The globalThis singleton guarantees that TickRegionMap and
// OpenRegionMap read/write the same state even if loaded via two paths.

interface RegionMapGlobalState {
  isOpen: boolean;
  /** Mode VIEW (= field_region_map.c) vs FLY (= region_map.c CB2_FlyMap). */
  mode: 'VIEW' | 'FLY';
  cursorPosX: number;
  cursorPosY: number;
  cursorMovementFrameCounter: number;
  /** 1:1 decomp sRegionMapCursorAnim1 ANIMCMD_FRAME(0, 20) FRAME(4, 20) JUMP(0).
   *  Counter 0..39: 0..19 = frame 0 visible, 20..39 = frame 1 visible. */
  cursorAnimFrameCounter: number;
  currentMapsecName: string;
  mapImage: Phaser.GameObjects.Image | null;
  cursorSprite: Phaser.GameObjects.Image | null;
  playerIconSprite: Phaser.GameObjects.Image | null;
  titleWindow: Phaser.GameObjects.Container | null;
  mapsecWindow: Phaser.GameObjects.Container | null;
  mapsecText: Phaser.GameObjects.Text | null;
  assetsLoaded: boolean;
  assetsLoading: boolean;
}

function _state(): RegionMapGlobalState {
  const g = globalThis as Record<string, unknown>;
  if (!g.__regionMapState) {
    g.__regionMapState = {
      isOpen: false,
      mode: 'VIEW',
      cursorPosX: MAPCURSOR_X_MIN,
      cursorPosY: MAPCURSOR_Y_MIN,
      cursorMovementFrameCounter: 0,
      cursorAnimFrameCounter: 0,
      currentMapsecName: '',
      mapImage: null,
      cursorSprite: null,
      playerIconSprite: null,
      titleWindow: null,
      mapsecWindow: null,
      mapsecText: null,
      assetsLoaded: false,
      assetsLoading: false,
    } as RegionMapGlobalState;
  }
  return g.__regionMapState as RegionMapGlobalState;
}

// ─── Public API ──────────────────────────────────────────────────────────

export function IsRegionMapOpen(): boolean {
  return _state().isOpen;
}

/** Map opening mode:
 *  - `'VIEW'`  : 1:1 decomp `field_region_map.c` (= metatile wall map at the PC).
 *    A/B closes the map without selecting anything. Map not zoomable.
 *  - `'FLY'`   : 1:1 decomp `region_map.c` CB2_FlyMap (= opened via HM02 Fly
 *    from the party menu). A confirms the destination, B cancels. Stub placed for
 *    a later hookup (= CreateFlyDestIcons + ConfirmFlyDestination).
 *    For now, behaviour identical to VIEW (= no script triggers
 *    the map in Fly mode in the demo yet).
 */
export type RegionMapMode = 'VIEW' | 'FLY';

/** 1:1 decomp `FieldInitRegionMap(callback)` (field_region_map.c:92-99):
 *    SetMainCallback2(MCB2_InitRegionMapRegisters);
 *  + state 0 of FieldUpdateRegionMap: InitRegionMap + CreateRegionMapPlayerIcon +
 *  CreateRegionMapCursor.
 *
 *  Async so the decomp data (= region_map_data.json) can be preloaded before
 *  initializing the cursor at the current mapsec 1:1.
 *
 *  @param mode 'VIEW' by default (= field_region_map.c). 'FLY' for future
 *              HM02 Fly transition (= stub, see RegionMapMode). */
export async function OpenRegionMap(mode: RegionMapMode = 'VIEW'): Promise<void> {
  const st = _state();
  if (st.isOpen) return;
  // Preload decomp data before looking up gRegionMapEntries.
  await preloadRegionMapData();
  st.isOpen = true;
  st.mode = mode;
  // 1:1 decomp `FieldCB_DefaultWarpExit` pattern + `field_region_map.c`
  // implicit lock: while the map is open, the overworld player
  // must not be able to move (= otherwise they would walk behind the overlay).
  // The decomp achieves this by swapping CB2 entirely (= the main loop
  // overworld no longer runs). Our overlay keeps the OW main loop
  // active → we lock the controls to prevent PlayerStep D-pad input.
  // Unlock in CloseRegionMap (= 1:1 case 6 `SetMainCallback2(callback)`
  // which restores field control).
  LockPlayerFieldControls();
  // 1:1 decomp `InitMapBasedOnPlayerLocation` (= state 5 LoadRegionMapGfx):
  // cursor positioned at the player's mapsec + playerIconSpritePos = cursorPos.
  const playerLoc = _getPlayerMapsecLocation();
  st.cursorPosX = playerLoc.x;
  st.cursorPosY = playerLoc.y;
  // 1:1 decomp: currentMapsecName = direct lookup via GetMapName(mapSecId).
  st.currentMapsecName = GetMapName(playerLoc.mapSecId) || _getCurrentMapsecName();
  st.cursorMovementFrameCounter = 0;
  st.cursorAnimFrameCounter = 0;
  _spawnGameObjects(playerLoc);
}

/** 1:1 decomp `FreeRegionMapIconResources` (region_map.c:627-641) + state 6
 *  FieldUpdateRegionMap : destroy sprites + free windows + restore callback.
 *
 *  For FLY mode (= stub): if a `_flyCallback` callback was set by
 *  the caller and the close was triggered by A_BUTTON (= confirm),
 *  we would call `_flyCallback(selectedMapSecId)` to execute the Fly warp.
 *  Not wired yet — the decomp `CB_ExitFlyMap` checks `sFlyMap->
 *  choseFlyLocation` to decide warp vs cancel.
 *
 *  @param confirmed (FLY mode only) true if A_BUTTON closed it (= confirm),
 *                   false if B_BUTTON (= cancel). VIEW ignores it. */
export function CloseRegionMap(confirmed = false): void {
  const st = _state();
  if (!st.isOpen) return;
  // 1:1 decomp `Special_ViewWallClock` / dialog flow: A/B button press plays
  // SE_SELECT (= 5) for audio feedback. For the VIEW map, A and B both close
  // it, we play SE_SELECT to match the ROM. For FLY confirmed,
  // SE_SELECT as well (= 1:1 decomp `Special_ConfirmedFlyToPoint`).
  PlaySE(5);  // SE_SELECT
  // 1:1 decomp Fly stub: if FLY mode + confirmed + valid mapSec → fire the
  // Fly transition callback. For the demo, just log and continue.
  // Flight: we DEFER the callback (the bird's takeoff) until the map is FULLY closed
  // (source map revealed + controls re-lockable) — otherwise the anim would play behind the overlay/
  // black rect, and the close's `UnlockPlayerFieldControls` would overwrite the fly-out lock. 1:1 decomp:
  // `FieldCallback_UseFly` runs AFTER `CB2_ReturnToField`.
  let _pendingFlyTarget: string | null = null;
  if (st.mode === 'FLY' && confirmed) {
    _pendingFlyTarget = GetMapSecIdAt(st.cursorPosX, st.cursorPosY);
    if (!_flyCallback) console.log(`[region-map] FLY: would warp to ${_pendingFlyTarget} (no callback registered)`);
  }
  // 1:1 decomp `field_region_map.c` state 5-6 fade-out:
  //   case 5: BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_BLACK);
  //   case 6: if (!gPaletteFade.active) FreeRegionMapIconResources +
  //           SetMainCallback2(callback) → restore overworld.
  // Animation: 16 frames @ 60fps = ~270ms. Our version tweens Phaser
  // alpha 1→0 on all the map's GameObjects.
  const scene = _getScene();
  const overlayObjects = [st.mapImage, st.cursorSprite, st.playerIconSprite,
    st.titleWindow, st.mapsecWindow].filter(o => o !== null);
  // Spawn a fullscreen Phaser black rect above everything (= simulates fade-to-black
  // overworld). When the rect fade-in tween 0→1 ends, we destroy the overlay
  // map (under the rect) + we tween the rect 1→0 (= fade-in OW reveal). This
  // matches the decomp pattern state 5 fade-to-black + state 6 restore +
  // probably the implicit FieldCB_DefaultWarpExit fade-in on the CB2 OW restore side.
  if (scene) {
    const cam = scene.cameras.main;
    const blackRect = scene.add.rectangle(0, 0, cam.width, cam.height, 0x000000)
      .setOrigin(0, 0)
      .setAlpha(0)
      .setDepth(REGION_MAP_DEPTH + 100)
      .setScrollFactor(0);
    // Phase 1: tween black rect 0→1 over 270ms (= 1:1 case 5 fade-to-black).
    scene.tweens.add({
      targets: blackRect,
      alpha: 1,
      duration: 270,
      ease: 'Linear',
      onComplete: () => {
        // 1:1 case 6: destroy map GameObjects under the black rect (= hidden).
        st.isOpen = false;
        st.mode = 'VIEW';
        _destroyGameObjects();
        // CRITICAL: restore GBA palette to normal (= cancels the fadescreen
        // FADE_TO_BLACK of the EventScript_RegionMap script, which left
        // gPlttBufferFaded at RGB_BLACK). Without it, the overworld stays rendered
        // black behind our dissolving Phaser rect → black screen
        // permanently on return.
        // 1:1 decomp pattern: the CB2 restore + Overworld_PlaySpecialMapMusic
        // + implicit WarpFadeInScreen does the fade-from-black on return.
        // BeginNormalPaletteFade(PALETTES_ALL, 0, 16, 0, RGB_BLACK) =
        // start=16 (= black) → end=0 (= clear), delay=0 → animated over 16/2=8 ticks.
        const rt = getRuntime();
        if (rt) {
          rt.BeginNormalPaletteFade('PALETTES_ALL', 0, 16, 0, 'RGB_BLACK');
        }
        // Phase 2: tween black rect 1→0 over 270ms (= equivalent of fade-from-black
        // OW on return via FieldCB_DefaultWarpExit / `Overworld_PlaySpecialMapMusic`
        // + `WarpFadeInScreen` pattern. In sync with the GBA palette fade above
        // so that the Phaser black rect AND the overworld palette restore
        // together = smooth transition).
        scene.tweens.add({
          targets: blackRect,
          alpha: 0,
          duration: 270,
          ease: 'Linear',
          onComplete: () => {
            blackRect.destroy();
          },
        });
        // Restore field controls + unblock script.
        UnlockPlayerFieldControls();
        if (rt) rt.gMain.newKeys = 0;
        // 1:1 decomp `SetMainCallback2(sFieldRegionMapHandler->callback)` (= field return).
        SignalWaitState();
        // Flight: source map revealed, overlay destroyed → launch the takeoff (StartFlyOutThenWarp
        // re-locks the controls AFTER the unlock above).
        if (_pendingFlyTarget !== null && _flyCallback) { const t = _pendingFlyTarget; _pendingFlyTarget = null; _flyCallback(t); }
      },
    });
    // Tween the map to alpha 0 IN PARALLEL while the black rect
    // rises (= the map gradually disappears BEHIND the black veil).
    if (overlayObjects.length > 0) {
      scene.tweens.add({
        targets: overlayObjects,
        alpha: 0,
        duration: 270,
        ease: 'Linear',
      });
    }
  } else {
    // Fallback without scene: destroy + immediate signal.
    st.isOpen = false;
    st.mode = 'VIEW';
    _destroyGameObjects();
    UnlockPlayerFieldControls();
    const rt = getRuntime();
    if (rt) rt.gMain.newKeys = 0;
    SignalWaitState();
    if (_pendingFlyTarget !== null && _flyCallback) { const t = _pendingFlyTarget; _pendingFlyTarget = null; _flyCallback(t); }
  }
}

// ─── Fly stub (= 1:1 decomp `SetFlyMapCallback`, region_map.c:1700) ─────────

type FlyCallback = (targetMapSecId: string) => void;
let _flyCallback: FlyCallback | null = null;

/** 1:1 decomp `SetFlyMapCallback(callback)` (region_map.c:1700): registers
 *  the callback to run when the user confirms a Fly destination. Stub
 *  placed for future use (= HM02 Fly from the party menu, or
 *  `Special_DoFlyMap`). For now there is no call site in the demo. */
export function SetFlyMapCallback(callback: FlyCallback | null): void {
  _flyCallback = callback;
}

/** Tick called per-frame from MainCB2_Overworld (= overlay active).
 *  1:1 decomp `MCB2_FieldUpdateRegionMap` state 4 (input + cursor move) +
 *  cursor anim blink 2-frame. */
export function TickRegionMap(): void {
  const st = _state();
  if (!st.isOpen) return;
  const rt = getRuntime();
  if (!rt) return;
  const heldKeys = rt.gMain.heldKeys;
  const newKeys = rt.gMain.newKeys;

  // 1:1 decomp `sRegionMapCursorAnim1` (region_map.c:218-223):
  //   ANIMCMD_FRAME(0, 20) ANIMCMD_FRAME(4, 20) ANIMCMD_JUMP(0)
  // Cursor blink alternating between frame 0 (tile 0) and frame 1 (tile 4 = 16×16
  // offset tiles) every 20 frames. Total pattern = 40 frames (= 0..19
  // visible frame 0, 20..39 visible frame 1).
  st.cursorAnimFrameCounter = (st.cursorAnimFrameCounter + 1) % 40;
  _updateCursorBlinkFrame();

  // 1:1 decomp `MAP_INPUT_A_BUTTON` / `MAP_INPUT_B_BUTTON` (region_map.c:675-682).
  // VIEW: A or B closes the map (= field_region_map.c:180-183 case 4).
  // FLY: A confirms the destination (= choseFlyLocation=TRUE), B cancels.
  if (newKeys & 0x01) {  // A_BUTTON
    CloseRegionMap(true);   // confirmed
    return;
  }
  if (newKeys & 0x02) {  // B_BUTTON
    CloseRegionMap(false);  // cancelled
    return;
  }

  // 1:1 decomp `cursorMovementFrameCounter` (region_map.c:685, 695-696):
  // throttle 4 frames between each cursor move tile.
  if (st.cursorMovementFrameCounter > 0) {
    st.cursorMovementFrameCounter--;
    return;
  }

  // 1:1 decomp `ProcessRegionMapInput_Full` (region_map.c:655-674):
  // JOY_HELD DPAD_UP/DOWN/LEFT/RIGHT + bounds check.
  let dx = 0;
  let dy = 0;
  if ((heldKeys & 0x40) && st.cursorPosY > MAPCURSOR_Y_MIN) dy = -1;  // UP
  if ((heldKeys & 0x80) && st.cursorPosY < MAPCURSOR_Y_MAX) dy = +1;  // DOWN
  if ((heldKeys & 0x20) && st.cursorPosX > MAPCURSOR_X_MIN) dx = -1;  // LEFT
  if ((heldKeys & 0x10) && st.cursorPosX < MAPCURSOR_X_MAX) dx = +1;  // RIGHT

  if (dx !== 0 || dy !== 0) {
    st.cursorPosX += dx;
    st.cursorPosY += dy;
    st.cursorMovementFrameCounter = 4;  // 1:1 decomp throttle
    _updateCursorPosition();
    // 1:1 decomp `MoveRegionMapCursor_Full` (region_map.c:715-721): lookup
    // mapSecId at the new position + update mapSecName display.
    _updateMapsecNameDisplay();
  }
}

// ─── Internal helpers ──────────────────────────────────────────────────────

/** 1:1 decomp `InitMapBasedOnPlayerLocation` (region_map.c:968-1121). Determines
 *  the player's current mapsec + its coords (cursorPosX/Y) on the worldmap.
 *
 *  The decomp uses a switch on `GetMapTypeByGroupAndId(mapGroup, mapNum)`:
 *  - TOWN/CITY/ROUTE/UNDERWATER/OCEAN_ROUTE → mapSec = gMapHeader.regionMapSectionId
 *  - UNDERGROUND/UNKNOWN → mapSec = escapeWarp's map (cave indoor → exit town)
 *  - SECRET_BASE → mapSec = dynamicWarp's map
 *  - INDOOR → mapSec = current OR escapeWarp if MAPSEC_DYNAMIC
 *
 *  For our demo, we simplify: direct lookup via `gMapHeader.regionMapSectionId`.
 *  If INDOOR (= bedroom 2F), regionMapSectionId = LITTLEROOT_TOWN (= the house
 *  IS in LITTLEROOT TOWN). No need for escapeWarp for the early maps.
 *
 *  The cursor is then positioned at `gRegionMapEntries[mapSecId].x + MAPCURSOR_X_MIN`
 *  + .y + MAPCURSOR_Y_MIN (= grid → cursor coords conversion). */
export function _getPlayerMapsecLocation(): { x: number; y: number; mapSecId: string } {
  const rawMapSecId = gMapHeader?.regionMapSectionId ?? '';
  if (!rawMapSecId) return { x: 15, y: 9, mapSecId: 'MAPSEC_NONE' };
  // 1:1 decomp `LoadRegionMapGfx` case 5 (region_map.c:579):
  //   mapSecId = CorrectSpecialMapSecId_Internal(mapSecId);
  // Maps the special mapsecs (= UNDERWATER, AQUA_HIDEOUT, PETALBURG_WOODS,
  // MT_PYRE, etc.) to their parent displayed on the worldmap. Important for the
  // caves/indoors that would otherwise inherit an unusable coord (0, 0).
  const mapSecId = CorrectSpecialMapSecId(rawMapSecId);
  // 1:1 decomp `gRegionMapEntries[mapSecId]` lookup.
  try {
    const entries = getRegionMapEntries();
    const entry = entries.get(mapSecId);
    if (entry) {
      // 1:1 decomp region_map.c:1119-1120: cursor = entry.x + MAPCURSOR_X_MIN.
      // MAPCURSOR_X_MIN=1, MAPCURSOR_Y_MIN=2.
      return {
        x: entry.x + MAPCURSOR_X_MIN,
        y: entry.y + MAPCURSOR_Y_MIN,
        mapSecId,
      };
    }
  } catch (e) {
    // Data not preloaded → fallback.
    void e;
  }
  return { x: 15, y: 9, mapSecId };
}

function _getCurrentMapsecName(): string {
  const mapId = gMapHeader?.id ?? '';
  const secId = gMapHeader?.regionMapSectionId ?? mapId;
  // 1:1 decomp `GetMapName(dest, mapSecId, padLength)` (region_map.c:1568):
  // lookup gRegionMapEntries[mapSecId].name.
  try {
    const name = GetMapName(secId);
    if (name) return name;
  } catch (e) {
    void e;
  }
  return getMapDisplayName(secId) || getMapDisplayName(mapId) || 'HOENN';
}

function _getScene(): Phaser.Scene | null {
  return (globalThis as Record<string, unknown>).__phaserOverworldScene as Phaser.Scene | null;
}

/** 1:1 decomp state 0 + 1 of FieldUpdateRegionMap (field_region_map.c:144-161):
 *  InitRegionMap + CreateRegionMapPlayerIcon + CreateRegionMapCursor +
 *  DrawStdFrameWithCustomTileAndPalette(WIN_TITLE) + WIN_MAPSEC_NAME +
 *  BeginNormalPaletteFade. */
function _spawnGameObjects(playerLoc: { x: number; y: number; mapSecId?: string }): void {
  const scene = _getScene();
  if (!scene) return;
  // Load assets dynamically if not already loaded.
  _loadAssetsIfNeeded(scene, () => {
    const st = _state();
    const cam = scene.cameras.main;
    const viewW = cam.width;
    const viewH = cam.height;
    // Scaling factor: GBA virtual coords (240×160) → display canvas size.
    const sx = viewW / GBA_SCREEN_WIDTH;
    const sy = viewH / GBA_SCREEN_HEIGHT;

    // 1:1 decomp state 0: LZ77UnCompVram(sRegionMapBg_GfxLZ, BG_CHAR_ADDR(2))
    // + LZ77UnCompVram(sRegionMapBg_TilemapLZ, BG_SCREEN_ADDR(28)).
    // Our version: Phaser Image of map.png, full screen.
    st.mapImage = scene.add.image(0, 0, 'region_map_bg')
      .setOrigin(0, 0)
      .setDisplaySize(viewW, viewH)
      .setDepth(REGION_MAP_DEPTH)
      .setScrollFactor(0);

    // 1:1 decomp `CreateRegionMapCursor` (region_map.c:1418-1419):
    //   sRegionMap->cursorSprite->x = 8 * sRegionMap->cursorPosX + 4;
    //   sRegionMap->cursorSprite->y = 8 * sRegionMap->cursorPosY + 4;
    // `sprite->x` is the CENTER coord (= GBA decomp convention, sprite.h
    // `struct Sprite`). The OAM top-left render = `sprite->x + sprite->x2 +
    // sprite->centerToCornerVecX` (sprite.c:349). For a 16×16 sprite,
    // centerToCornerVecX = -8 (= sprite_table_template setup).
    //
    // So the displayed top-left = (8 * posX + 4) - 8 = 8 * posX - 4.
    // For our Phaser sprite with origin (0, 0) (= top-left), we assign
    // directly `x = (posX * 8 - 4) * sx`.
    //
    // The source PNG `cursor_small.png` is 16×32 (= 2 frames stacked). We crop
    // top half (= frame 0 idle) at spawn, then tick alternates frame 0/1 via setCrop.
    const cursorPx = (st.cursorPosX * 8 - 4) * sx;
    const cursorPy = (st.cursorPosY * 8 - 4) * sy;
    // 1:1 GBA OAM cursor: texture pre-rendered with idx 0 → alpha 0 (= 2 frames
    // separate `region_map_cursor_0` and `_1`). Tick alternates via setTexture.
    st.cursorSprite = scene.add.image(cursorPx, cursorPy, 'region_map_cursor_0')
      .setOrigin(0, 0)
      .setDisplaySize(16 * sx, 16 * sy)
      .setDepth(REGION_MAP_DEPTH + 2)
      .setScrollFactor(0);

    // 1:1 decomp `CreateRegionMapPlayerIcon` (region_map.c:1470-1471):
    //   sRegionMap->playerIconSprite->x = sRegionMap->playerIconSpritePosX * 8 + 4;
    //   sRegionMap->playerIconSprite->y = sRegionMap->playerIconSpritePosY * 8 + 4;
    // Same as cursor: sprite->x is the center, top-left rendered = pos*8 - 4 for
    // a 16×16 sprite (centerToCornerVecX = -8 via sRegionMapPlayerIconOam
    // SPRITE_SHAPE(16x16) + SPRITE_SIZE(16x16) → sprite.c:702 setup).
    // Gender-aware icon sprite at playerIconSpritePos (= same coords as cursor
    // at start, 1:1 decomp `playerIconSpritePosX = cursorPosX` LoadRegionMapGfx case 5).
    const playerKey = gSaveBlock2Ptr.playerGender === MALE ? 'region_map_brendan' : 'region_map_may';
    const playerPx = (playerLoc.x * 8 - 4) * sx;
    const playerPy = (playerLoc.y * 8 - 4) * sy;
    st.playerIconSprite = scene.add.image(playerPx, playerPy, playerKey)
      .setOrigin(0, 0)
      .setDisplaySize(16 * sx, 16 * sy)
      .setDepth(REGION_MAP_DEPTH + 1)
      .setScrollFactor(0);

    // 1:1 decomp state 1 (field_region_map.c:152-158):
    //   DrawStdFrameWithCustomTileAndPalette(WIN_TITLE, FALSE, 0x27, 0xd);
    //   offset = GetStringCenterAlignXOffset(FONT_NORMAL, gText_Hoenn, 0x38);
    //   AddTextPrinterParameterized(WIN_TITLE, FONT_NORMAL, gText_Hoenn, offset, 1, 0, NULL);
    //   ScheduleBgCopyTilemapToVram(0);
    //   DrawStdFrameWithCustomTileAndPalette(WIN_MAPSEC_NAME, FALSE, 0x27, 0xd);
    //   PrintRegionMapSecName();
    // WIN_TITLE template = bg=0, left=22 top=1 w=7 h=2 → content 7×2 tiles +
    // frame border 1 tile around = 9×4 tiles render area at pos (21, 0).
    void _renderWindowToCanvas(scene, 7, 2, getString('gText_Hoenn') || 'HOENN', true, 'region_map_title');
    st.titleWindow = scene.add.image(21 * 8 * sx, 0 * 8 * sy, 'region_map_title')
      .setOrigin(0, 0)
      .setDisplaySize(9 * 8 * sx, 4 * 8 * sy)
      .setDepth(REGION_MAP_DEPTH + 3)
      .setScrollFactor(0) as unknown as Phaser.GameObjects.Container;

    // WIN_MAPSEC_NAME template = bg=0, left=17 top=17 w=12 h=2 → content 12×2
    // + frame border = 14×4 tiles at pos (16, 16).
    void _renderWindowToCanvas(scene, 12, 2, st.currentMapsecName, false, 'region_map_mapsec');
    st.mapsecWindow = scene.add.image(16 * 8 * sx, 16 * 8 * sy, 'region_map_mapsec')
      .setOrigin(0, 0)
      .setDisplaySize(14 * 8 * sx, 4 * 8 * sy)
      .setDepth(REGION_MAP_DEPTH + 3)
      .setScrollFactor(0) as unknown as Phaser.GameObjects.Container;
    // Store ref for update on cursor move (= re-render canvas with new text).
    st.mapsecText = null;  // = no separate Phaser text, the canvas is complete

    // 1:1 decomp `field_region_map.c` state 1-3 fade-in:
    //   BeginNormalPaletteFade(PALETTES_ALL, 0, 16, 0, RGB_BLACK);  // case 1
    //   ShowBg(0); ShowBg(2);                                       // case 2
    //   if (!gPaletteFade.active) state++;                          // case 3
    // With delay=0, 16 steps × 1 frame = 16 frames = ~0.27s animated fade.
    // For our Phaser overlay (= GameObjects that ignore the GBA palette),
    // we simulate via an alpha tween 0→1 over 270ms on all the sprites/windows.
    const overlayObjects = [st.mapImage, st.cursorSprite, st.playerIconSprite,
      st.titleWindow, st.mapsecWindow].filter(o => o !== null);
    for (const obj of overlayObjects) {
      if (obj) (obj as unknown as Phaser.GameObjects.Image).setAlpha(0);
    }
    scene.tweens.add({
      targets: overlayObjects,
      alpha: 1,
      duration: 270,   // = 16 frames @ 60fps, 1:1 decomp BeginNormalPaletteFade
      ease: 'Linear',
    });
  });
}

/** 1:1 decomp `DrawStdFrameWithCustomTileAndPalette(windowId, FALSE, 0x27, 0xd)`
 *  (menu.c:687) + `AddTextPrinterParameterized(windowId, FONT_NORMAL, text, ...)`
 *  (= pre-rendered canvas with 1:1 9-slice border + text rendered monospace).
 *
 *  The frame style is the one selected by the user via the OPTIONS menu
 *  (= `gSaveBlock2Ptr.optionsWindowFrameType`, 1..20, 1:1 decomp
 *  `gSaveBlock2Ptr->optionsWindowFrameType`). Loads the tiles via
 *  `GetWindowFrameTilesPal(frameType)` (= 9 tiles 4bpp + palette 16 colors,
 *  1:1 decomp text_window.c:14-23 sTextWindowFrameN_Gfx/_Pal).
 *
 *  The content area (= width×height tiles) is filled with the palette[1] colour
 *  (= PIXEL_FILL(1) of the decomp `FillWindowPixelBuffer(windowId, PIXEL_FILL(1))`).
 *  The text is drawn in the palette[2] colour (= TEXT_COLOR_DARK_GRAY 1:1 decomp).
 *
 *  The 9-slice layout (1:1 decomp `WindowFunc_DrawStdFrameWithCustomTileAndPalette`
 *  + `DrawTextBorderOuter` text_window.c:85-100):
 *    tile[0] TL,   tile[1] top,    tile[2] TR
 *    tile[3] left, tile[4] center, tile[5] right
 *    tile[6] BL,   tile[7] bottom, tile[8] BR */
function _renderWindowToCanvas(
  scene: Phaser.Scene,
  contentW: number, contentH: number,  // window content size in tiles (8×8 each)
  text: string,
  centered: boolean,
  textureKey: string,
): void {
  // Total size = content + 1 tile border each side.
  const totalTilesW = contentW + 2;
  const totalTilesH = contentH + 2;
  const W = totalTilesW * 8;
  const H = totalTilesH * 8;

  // 1:1 decomp: gets the tiles + palette of the user-selected frame.
  // Lazy import to avoid circular deps.
  const txtWindow = (globalThis as Record<string, unknown>).GetWindowFrameTilesPal as
    ((idx: number) => { tiles: Uint8Array; pal: Uint16Array }) | undefined;
  const frameType = gSaveBlock2Ptr.optionsWindowFrameType ?? 0;
  const { tiles, pal } = txtWindow ? txtWindow(frameType) : { tiles: new Uint8Array(0x120), pal: new Uint16Array(16) };

  // Off-screen canvas for pre-rendering.
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1:1 decomp `WindowFunc_DrawStdFrameWithCustomTileAndPalette` (menu.c) +
  // (text_window.c:85-100): 8 FillBgTilemapBufferRect +
  // 1 fill content. We compose the canvas 9-slice:
  //   row 0   : TL  top×W top×W ... top×W  TR    (contentW+2 tiles wide)
  //   rows 1..contentH+1 : left  center×W ... center×W  right
  //   row contentH+1 : BL  bottom×W ... bottom×W  BR
  // Note: tile[4] center is used for the CONTENT background of the decomp via
  // FillBgTilemapBufferRect(bg, tileNum+4, ...) on (tilemapLeft, tilemapTop,
  // width, height). But our decomp `FillWindowPixelBuffer` uses
  // PIXEL_FILL(1) → palette[1] colour (= generally white). For 1:1 visuals,
  // we first draw tile[4] (= dot/pattern frame) then FILL the content
  // area with a uniform palette[1] colour on top (= matches AddTextPrinter
  // which does FillWindowPixelBuffer in pal[1] before drawing the characters).
  for (let ty = 0; ty < totalTilesH; ty++) {
    for (let tx = 0; tx < totalTilesW; tx++) {
      // Tile choice by position (9-slice).
      let tileIdx: number;
      if (ty === 0) {
        tileIdx = tx === 0 ? 0 : tx === totalTilesW - 1 ? 2 : 1;
      } else if (ty === totalTilesH - 1) {
        tileIdx = tx === 0 ? 6 : tx === totalTilesW - 1 ? 8 : 7;
      } else {
        tileIdx = tx === 0 ? 3 : tx === totalTilesW - 1 ? 5 : 4;
      }
      _drawTile4bpp(ctx, tiles, tileIdx, pal, tx * 8, ty * 8);
    }
  }

  // 1:1 decomp `FillWindowPixelBuffer(windowId, PIXEL_FILL(1))`:
  // fill the content area with the palette_bank_15[1] colour (= white-ish bg).
  // The window template `paletteNum=15` (field_region_map.c:77/86) references the
  // palette bank 15. The decomp does NOT explicitly load bank 15 in
  // field_region_map.c — the palette carries over from the overworld (= `gMessageBox_Pal`
  // = `sTextWindowPalettes[0]` = palette extracted from `text_window/message_box.png`).
  // This is the standard ROM TEXTBOX palette (= cream bg + dark text).
  // Our runtime preloads via `preloadTextWindowFrames` → assetCache (= sync read).
  const messageBoxPal = (getAsset('gMessageBox_Pal') as Uint16Array | null) ?? pal;
  const bgRgb15 = messageBoxPal[1] ?? 0x7FFF;
  const r = (bgRgb15 & 0x1F) << 3;
  const g = ((bgRgb15 >> 5) & 0x1F) << 3;
  const b = ((bgRgb15 >> 10) & 0x1F) << 3;
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(8, 8, contentW * 8, contentH * 8);

  // 1:1 decomp `AddTextPrinterParameterized(windowId, FONT_NORMAL, text, x, y, ...)`:
  // draws the text with the REAL GBA Emerald FR bitmap font (= 1:1 ROM
  // `sFontInfos[FONT_NORMAL]`) via `renderTextToCanvas`, which renders each char
  // as an 8×16 tile sprite (= GBA font cells) with authenticColors which
  // remaps the pixels to the message_box palette (= 1:1 sFontInfos.fgColor=2
  // shadowColor=3 and palette[3] cream).
  try {
    const textCanvas = renderTextToCanvas(scene, text, contentW * 8, { authenticColors: true });
    const textY = 8 + Math.max(0, (contentH * 8 - textCanvas.height) >> 1);
    if (centered) {
      // 1:1 decomp `GetStringCenterAlignXOffset(FONT_NORMAL, gText_Hoenn, 0x38)`:
      // center align within a width of 0x38=56 pixels (= 7 tiles WIN_TITLE).
      const textX = 8 + Math.max(0, (contentW * 8 - textCanvas.width) >> 1);
      ctx.drawImage(textCanvas, textX, textY);
    } else {
      // 1:1 decomp PrintRegionMapSecName: no center offset, left at 0.
      ctx.drawImage(textCanvas, 8 + 0, textY);
    }
  } catch (e) {
    // Fallback ctx.fillText if the bitmap font is unavailable (= setupBitmapFont failed).
    console.warn('[region-map] bitmap font render failed, fallback monospace:', e);
    const textRgb15 = messageBoxPal[2] ?? 0x294A;
    const tr = (textRgb15 & 0x1F) << 3;
    const tg = ((textRgb15 >> 5) & 0x1F) << 3;
    const tb = ((textRgb15 >> 10) & 0x1F) << 3;
    ctx.fillStyle = `rgb(${tr},${tg},${tb})`;
    ctx.font = '10px monospace';
    ctx.textBaseline = 'middle';
    const textY = 8 + contentH * 4;
    if (centered) {
      ctx.textAlign = 'center';
      ctx.fillText(text, 8 + contentW * 4, textY);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(text, 8 + 4, textY);
    }
  }

  // Add the texture to Phaser (= replaces it if it exists).
  if (scene.textures.exists(textureKey)) scene.textures.remove(textureKey);
  scene.textures.addCanvas(textureKey, canvas);
}

/** Decodes a GBA 4bpp tile (= 32 bytes, 8×8 px, 4 bits per pixel low/high
 *  nibble row-major) and draws it to the canvas at (destX, destY). Pixel idx 0
 *  is rendered transparent (= GBA convention).
 *
 *  1:1 decomp gba/io_reg.h tile data layout:
 *    byte 0 : px(0,0) low nibble | px(1,0) high nibble
 *    byte 1 : px(2,0) low | px(3,0) high
 *    ... 4 bytes per row, 8 rows = 32 bytes per tile. */
function _drawTile4bpp(
  ctx: CanvasRenderingContext2D,
  tiles: Uint8Array, tileIdx: number,
  pal: Uint16Array,
  destX: number, destY: number,
): void {
  const base = tileIdx * 32;
  const imageData = ctx.createImageData(8, 8);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      const byte = tiles[base + row * 4 + col] ?? 0;
      const px1 = byte & 0xF;
      const px2 = (byte >> 4) & 0xF;
      // Pixel left (px1).
      const o1 = (row * 8 + col * 2) * 4;
      if (px1 === 0) {
        imageData.data[o1 + 3] = 0;  // transparent
      } else {
        const rgb15 = pal[px1] ?? 0;
        imageData.data[o1 + 0] = (rgb15 & 0x1F) << 3;
        imageData.data[o1 + 1] = ((rgb15 >> 5) & 0x1F) << 3;
        imageData.data[o1 + 2] = ((rgb15 >> 10) & 0x1F) << 3;
        imageData.data[o1 + 3] = 0xFF;
      }
      // Pixel right (px2).
      const o2 = o1 + 4;
      if (px2 === 0) {
        imageData.data[o2 + 3] = 0;
      } else {
        const rgb15 = pal[px2] ?? 0;
        imageData.data[o2 + 0] = (rgb15 & 0x1F) << 3;
        imageData.data[o2 + 1] = ((rgb15 >> 5) & 0x1F) << 3;
        imageData.data[o2 + 2] = ((rgb15 >> 10) & 0x1F) << 3;
        imageData.data[o2 + 3] = 0xFF;
      }
    }
  }
  ctx.putImageData(imageData, destX, destY);
}

/** Creates a Phaser window container with frame + text, 1:1 decomp style. */
// _createWindowContainer removed: replaced by _renderWindowToCanvas (= 1:1
// decomp 9-slice frame tiles user-selected + text rendering).

function _destroyGameObjects(): void {
  const st = _state();
  st.mapImage?.destroy(); st.mapImage = null;
  st.cursorSprite?.destroy(); st.cursorSprite = null;
  st.playerIconSprite?.destroy(); st.playerIconSprite = null;
  st.titleWindow?.destroy(); st.titleWindow = null;
  st.mapsecWindow?.destroy(); st.mapsecWindow = null;
  st.mapsecText = null;
}

function _updateCursorPosition(): void {
  const st = _state();
  if (!st.cursorSprite) return;
  const scene = _getScene();
  if (!scene) return;
  const cam = scene.cameras.main;
  const sx = cam.width / GBA_SCREEN_WIDTH;
  const sy = cam.height / GBA_SCREEN_HEIGHT;
  // 1:1 decomp region_map.c:1418-1419: sprite->x = 8*posX + 4 (= center coord).
  // OAM top-left rendered = sprite->x + centerToCornerVecX (= -8 for 16×16
  // sprite.c:349) = 8*posX + 4 - 8 = 8*posX - 4. Phaser origin (0, 0) = top-left.
  st.cursorSprite.x = (st.cursorPosX * 8 - 4) * sx;
  st.cursorSprite.y = (st.cursorPosY * 8 - 4) * sy;
}

/** 1:1 decomp `sRegionMapCursorAnim1` ANIMCMD_FRAME tick (region_map.c:218-223).
 *    ANIMCMD_FRAME(0, 20) ANIMCMD_FRAME(4, 20) ANIMCMD_JUMP(0)
 *  Frame 0 (= tiles 0..3) for 20 frames, then frame 1 (= tiles 4..7) for 20 frames.
 *  Switches between the 2 pre-rendered textures `region_map_cursor_0/1` (= alpha
 *  corrected with idx 0 → transparent). */
function _updateCursorBlinkFrame(): void {
  const st = _state();
  if (!st.cursorSprite) return;
  const frame = st.cursorAnimFrameCounter < 20 ? 0 : 1;
  const targetKey = `region_map_cursor_${frame}`;
  if (st.cursorSprite.texture.key !== targetKey) {
    st.cursorSprite.setTexture(targetKey);
  }
}

function _updateMapsecNameDisplay(): void {
  const st = _state();
  const scene = _getScene();
  if (!scene) return;
  // 1:1 decomp `MoveRegionMapCursor_Full` (region_map.c:715-721):
  //   mapSecId = GetMapSecIdAt(cursorPosX, cursorPosY);
  //   if (mapSecId != sRegionMap->mapSecId) GetMapName(name, mapSecId, MAX_LEN);
  //   PrintRegionMapSecName();   ← re-render the WIN_MAPSEC_NAME window text.
  // Re-render the mapsec window canvas with the new name.
  const newName = _getMapsecNameAtCursor();
  _renderWindowToCanvas(scene, 12, 2, newName, false, 'region_map_mapsec');
  // Phaser refresh: the canvas texture was replaced, the Image GameObject
  // must re-render. setTexture forces a refresh.
  if (st.mapsecWindow) {
    (st.mapsecWindow as unknown as Phaser.GameObjects.Image).setTexture('region_map_mapsec');
  }
}

function _getMapsecNameAtCursor(): string {
  const st = _state();
  // 1:1 decomp `MoveRegionMapCursor_Full` (region_map.c:715-721):
  //   mapSecId = GetMapSecIdAt(cursorPosX, cursorPosY);
  //   sRegionMap->mapSecType = GetMapsecType(mapSecId);
  //   if (mapSecId != sRegionMap->mapSecId) GetMapName(name, mapSecId, MAX_LEN);
  // + 1:1 `PrintRegionMapSecName` (field_region_map.c:202-215):
  //   if (mapSecType != MAPSECTYPE_NONE) draw name window;
  //   else fill blank.
  // Uses the 15×28 1:1 decomp layout + gRegionMapEntries[].name + visited flag.
  const mapSecId = GetMapSecIdAt(st.cursorPosX, st.cursorPosY);
  if (mapSecId === 'MAPSEC_NONE') return '';
  const mapSecType = GetMapsecType(mapSecId, (flag: string) => FlagGet(flag));
  if (mapSecType === MAPSECTYPE_NONE) return '';  // = 1:1 decomp blank for NONE types (= Battle Frontier without flag, Southern Island without flag)
  return GetMapName(mapSecId) || '';
}

/** Load Phaser assets once (= cached after the 1st open).
 *  Asset state shared via globalThis state (= same singleton as isOpen).
 *
 *  1:1 decomp `LoadRegionMapGfx` (region_map.c:544-619) loads:
 *    - case 0 : map tiles (= sRegionMapBg_GfxLZ → BG_CHAR_ADDR(2))
 *    - case 1 : map tilemap (= sRegionMapBg_TilemapLZ → BG_SCREEN_ADDR(28))
 *    - case 2 : map palette (= sRegionMapBg_Pal → BG_PLTT_ID(7), 3 sub-pals)
 *    - case 3 : cursor sprite (= sRegionMapCursorSmallGfxLZ → cursorSmallImage)
 *  Our version: composes the final map via a pre-render canvas (= once)
 *  from the PNG/PAL/BIN sources, then uses it as a Phaser texture. */
function _loadAssetsIfNeeded(scene: Phaser.Scene, onReady: () => void): void {
  const st = _state();
  if (st.assetsLoaded) { onReady(); return; }
  if (st.assetsLoading) return;
  st.assetsLoading = true;
  // Preloads the 1:1 GBA Emerald FR bitmap font (= font_a_fr.png + char widths)
  // if not already loaded by other scenes. Idempotent.
  preloadBitmapFont(scene);
  // Compose the final map + cursor sprites (= 2 pre-rendered frames with idx 0
  // transparent) 1:1 decomp via off-screen canvas. Player icons directly from
  // PNG (= they do not have the same transparency constraint).
  void Promise.all([
    _composeRegionMapTexture(scene),
    _composeCursorTextures(scene),
  ]).then(() => {
    scene.load.image('region_map_brendan', '/decomp/em/region_map/brendan_icon.png');
    scene.load.image('region_map_may', '/decomp/em/region_map/may_icon.png');
    scene.load.once('complete', () => {
      // 1:1 init bitmap font widths post-load (= setupBitmapFont idempotent,
      // waits until font_a is available).
      try { setupBitmapFont(scene); } catch (e) { console.warn('[region-map] setupBitmapFont failed (font assets not ready yet?):', e); }
      st.assetsLoaded = true;
      st.assetsLoading = false;
      onReady();
    });
    scene.load.start();
  }).catch((e) => {
    console.error('[region-map] asset load failed:', e);
    st.assetsLoading = false;
  });
}

/** 1:1 decomp `LZ77UnCompWram(sRegionMapCursorSmallGfxLZ, sRegionMap->cursorSmallImage)`
 *  (region_map.c:570) + `CreateRegionMapCursor` (region_map.c:1375-1424).
 *
 *  The source PNG `cursor_small.png` (= INCGFX 4bpp 16×32) has 8 tiles, i.e. 2
 *  frames 16×16 (= 2×2 tiles each, stacked vertically). The animation
 *  `sRegionMapCursorAnim1` (region_map.c:218-223) cycles between frame 0
 *  (= tile 0 + 1 + 2 + 3 = top 16×16) and frame 1 (= tile 4 + 5 + 6 + 7 =
 *  bottom 16×16) every 20 frames.
 *
 *  The decomp PNG has NO tRNS chunk — Phaser loads the image with ALL the
 *  opaque pixels, so idx 0 (= GBA "transparent color" RGB(98, 156, 0))
 *  appears as an opaque green square, making the cursor invisible on the map.
 *
 *  1:1 GBA OAM solution: pre-render 2 canvases 16×16 with idx 0 → alpha 0
 *  (= 1:1 GBA OAM convention "palette index 0 = transparent" for sprites).
 *  We register 2 Phaser textures `region_map_cursor_0` and `region_map_cursor_1`
 *  → TickRegionMap toggles via setTexture every 20 frames. */
async function _composeCursorTextures(scene: Phaser.Scene): Promise<void> {
  if (scene.textures.exists('region_map_cursor_0')
   && scene.textures.exists('region_map_cursor_1')) return;
  const { loadIndexedPngStrict } = await import('../../../harness/gba/png-loader');
  const png = await loadIndexedPngStrict('/decomp/em/region_map/cursor_small.png', 4);
  // PNG 16×32 = 2 cols × 4 rows tiles = 8 tiles total. Each frame 16×16 =
  // 2×2 tiles. Frame 0 = tiles 0..3, frame 1 = tiles 4..7.
  for (let frame = 0; frame < 2; frame++) {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    const imageData = ctx.createImageData(16, 16);
    const pixels = imageData.data;
    // Frame 0 uses tiles 0..3 (= rows 0..1 of the PNG). Frame 1 uses tiles
    // 4..7 (= rows 2..3 of the PNG). The PNG is arranged in 2 columns per row.
    // Tile in the PNG: tileBase = (frame * 4 + frameTileIdx) * 32.
    //   frameTileIdx 0 = TL, 1 = TR, 2 = BL, 3 = BR (in the 16×16 frame).
    for (let frameTileIdx = 0; frameTileIdx < 4; frameTileIdx++) {
      const tileBase = (frame * 4 + frameTileIdx) * 32;
      const dstTileX = (frameTileIdx % 2) * 8;
      const dstTileY = Math.floor(frameTileIdx / 2) * 8;
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 4; col++) {
          const byte = png.charData[tileBase + row * 4 + col] ?? 0;
          const px1 = byte & 0xF;
          const px2 = (byte >> 4) & 0xF;
          for (const [pxIdx, palIdx] of [[col * 2, px1], [col * 2 + 1, px2]]) {
            const off = ((dstTileY + row) * 16 + (dstTileX + pxIdx)) * 4;
            if (palIdx === 0) {
              // 1:1 GBA OAM: idx 0 = transparent (= alpha 0).
              pixels[off + 3] = 0;
            } else {
              const rgb15 = png.palette[palIdx] ?? 0;
              pixels[off + 0] = (rgb15 & 0x1F) << 3;
              pixels[off + 1] = ((rgb15 >> 5) & 0x1F) << 3;
              pixels[off + 2] = ((rgb15 >> 10) & 0x1F) << 3;
              pixels[off + 3] = 0xFF;
            }
          }
        }
      }
    }
    ctx.putImageData(imageData, 0, 0);
    const key = `region_map_cursor_${frame}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    scene.textures.addCanvas(key, canvas);
  }
  console.log('[region-map] composed cursor textures (2 frames, alpha = idx0 transparent)');
}

/** 1:1 decomp pre-rendered BG2 affine map. Decodes tiles (map.png 8bpp indexed)
 *  + palette (map.pal RGB15, 3 sub-pals × 16 colors = 48 entries loaded at
 *  BG_PLTT_ID(7) = BG palettes 7/8/9) + tilemap (map.bin 64×64 1-byte tile ids).
 *
 *  Composes a 240×160 canvas (= GBA visible area) by picking each 8×8 tile
 *  from the PNG according to tilemap[y][x], and resolves each pixel via the palette.
 *  The result is added to the Phaser TextureManager under the key `region_map_bg`. */
async function _composeRegionMapTexture(scene: Phaser.Scene): Promise<void> {
  if (scene.textures.exists('region_map_bg')) return;
  // Lazy import to avoid a cost at module load (= only when the map is opened).
  const { loadIndexedPngStrict, loadAffineTilemapBin } =
    await import('../../../harness/gba/png-loader');
  const { rgb15ToRgba8 } = await import('../../../harness/gba/types');
  // Load in parallel. NB: we use the PLTE embedded in map.png (= 256
  // entries, of which the 32 real HOENN colours start at index 113 =
  // palette bank 7 alignment of the decomp `LoadPalette(sRegionMapBg_Pal,
  // BG_PLTT_ID(7), ...)`. The `charData` indices match this PLTE directly).
  // The external map.pal (= 32 entries JASC-PAL) is redundant with what the PLTE
  // PNG already contains → no need for loadGbaPal.
  const [png, tilemap] = await Promise.all([
    loadIndexedPngStrict('/decomp/em/region_map/map.png', 8),
    loadAffineTilemapBin('/decomp/em/region_map/map.bin'),
  ]);
  const pal = png.palette;
  // PNG : 128×120 = 16×15 tiles 8×8 = 240 unique tiles.
  // Tilemap: 64×64 = 4096 tile entries (1 byte each = 1:1 decomp BG2 affine
  // paletteMode=1 256-color).
  // BG2 screenSize=2 = 512×512 px BG. The visible GBA screen = 240×160 px =
  // 30×20 tiles. With the initial scroll (0, 0) (= CalcZoomScrollParams(0,0,0,0,
  // 0x100, 0x100, 0)), we display the first 30 columns × 20 first rows.
  const VISIBLE_W = 240, VISIBLE_H = 160;
  const VISIBLE_TILES_W = 30, VISIBLE_TILES_H = 20;
  const TILEMAP_STRIDE = 64;  // = 1:1 BG2 screenSize=2 / 8
  const PNG_TILES_W = 16;     // = png.widthTiles

  // Off-screen canvas.
  const canvas = document.createElement('canvas');
  canvas.width = VISIBLE_W;
  canvas.height = VISIBLE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d unsupported');
  const imageData = ctx.createImageData(VISIBLE_W, VISIBLE_H);
  const pixels = imageData.data;

  // Compose tile by tile. `charData` is packed tile-by-tile (= 64 bytes per
  // tile in row-major order). To access pixel (px, py) of tile_id:
  //   charData[tile_id * 64 + py * 8 + px] = palette index in the external pal.
  for (let ty = 0; ty < VISIBLE_TILES_H; ty++) {
    for (let tx = 0; tx < VISIBLE_TILES_W; tx++) {
      // 1:1 decomp tilemap lookup: tile_id = tilemap[ty][tx] (= u8).
      const tileId = tilemap[ty * TILEMAP_STRIDE + tx] & 0xFF;
      const tileBase = tileId * 64;
      // Draw the 8×8 tile onto the canvas.
      for (let py = 0; py < 8; py++) {
        for (let px = 0; px < 8; px++) {
          // 1:1 decomp: palette index in the 8bpp PNG (= 32-color subset).
          const palIdx = png.charData[tileBase + py * 8 + px];
          // GBA convention: palette index 0 = transparent. For the BG2 affine
          // (paletteMode=1 256-color), we always render using the pal
          // external `map.pal` (= 32 colors) loaded by LoadPalette(.., BG_PLTT_ID(7)).
          const rgb15 = pal[palIdx] ?? 0;
          const [r, g, b] = rgb15ToRgba8(rgb15);
          const dstX = tx * 8 + px;
          const dstY = ty * 8 + py;
          const dstOff = (dstY * VISIBLE_W + dstX) * 4;
          pixels[dstOff + 0] = r;
          pixels[dstOff + 1] = g;
          pixels[dstOff + 2] = b;
          pixels[dstOff + 3] = 0xFF;
        }
      }
    }
  }
  ctx.putImageData(imageData, 0, 0);
  // Add the composed texture to Phaser.
  scene.textures.addCanvas('region_map_bg', canvas);
  console.log(`[region-map] composed BG texture ${VISIBLE_W}×${VISIBLE_H} from ${png.widthTiles}×${png.heightTiles} tiles (${png.charData.length} bytes) + ${tilemap.length} tilemap entries + ${pal.length} pal colors`);
}
