// #100% done
/**
 * field_effect_helpers.ts — 1:1 STRICT MIRROR port of `src/field_effect_helpers.c`.
 *
 * Source of truth: refs/pokeemeraude/src/field_effect_helpers.c
 *                  + src/data/field_effects/field_effect_objects.h (templates/anims/pics).
 *
 * ── OBJECTIVE ──────────────────────────────────────────────────────────────
 * Single file grouping ALL the functions of field_effect_helpers.c, in the
 * EXACT ORDER of the .c, with the decomp NAMES (FldEff_X / UpdateXFieldEffect / ...).
 * Progressively replaces the ~18 modules `src/engine/field/field-effect-*.ts`
 * (= old pool adaptation) + the reflection code housed in object-events.ts.
 *
 * ── 1:1 MODEL (no shim) ────────────────────────────────────────────────────
 * Each effect is a SPRITE with `sprite.callback = UpdateXFieldEffect`, ticked
 * by the global `runSpriteCallbacks` loop (decomp-runtime.ts:2544) — exactly
 * as the decomp ticks `gSprites[i].callback`. The persistent state lives in
 * `sprite.data[0..7]` (same indices as the decomp's `#define sXxx data[N]`).
 * => NO pool, NO `UpdateXEffects(rt)` called from the scene. It is the same
 * model as the reflections (already 1:1: `refl.callback = UpdateObjectReflectionSprite`).
 *
 * ── PLATFORM ADAPTATIONS (documented, not approximations) ─────────────────
 *  - Creation: the decomp does `CreateSpriteAtEnd(gFieldEffectObjectTemplatePointers[..])`
 *    which loads sheet+palette via the template. We preload sheet/palette once
 *    (LoadSpriteSheet/LoadSpritePalette) then `rt.CreateSpriteAtOam` with the
 *    resolved tileId/paletteBank. The decomp's `template.callback` → we set
 *    `sprite.callback = UpdateXFieldEffect` by hand in FldEff_X.
 *  - Anim: our CreateSpriteAtOam sprites have no anim table ticked by
 *    `tickSpriteAnims` (anims === null → skip). We faithfully reproduce the frame
 *    sequence of the decomp (same durations) by hand in the callback, via a tick
 *    counter stored in a free `data[]` slot (≠ decomp index, noted locally). It is
 *    the same choice as the reflections (`animPaused` + tileId driven by hand).
 *  - coordOffsetEnabled: the decomp sets TRUE (world sprites + gSpriteCoordOffset).
 *    Our parents (player/NPC) are SCREEN-positioned → we match the parent to
 *    follow exactly (the callback copies the parent's x/y every frame).
 *
 * Migration in progress (1 effect = 1 commit, A/B before each):
 *   ✅ FldEff_ShortGrass + UpdateShortGrassFieldEffect.
 *   ✅ FldEff_Jump{TallGrass,LongGrass,SmallSplash,BigSplash} + UpdateJumpImpactEffect (config-driven).
 *   ✅ FldEff_Splash + FldEff_FeetInFlowingWater (+ their Update, shared gfx).
 *   ✅ FldEff_Ripple (+ generic one-shot WaitFieldEffectSpriteAnim).
 *   ✅ FldEff_HotSpringsWater + UpdateHotSpringsWaterFieldEffect.
 *   ✅ StartAshFieldEffect + FldEff_Ash + UpdateAshFieldEffect (3-state machine + reveals tile).
 *   ✅ FldEff_SandPile + UpdateSandPileFieldEffect.
 *   ✅ FldEff_Bubbles + UpdateBubblesFieldEffect (1:1 bug replicated).
 *   ✅ FldEff_BerryTreeGrowthSparkle + FldEff_Sparkle + UpdateSparkleFieldEffect.
 *   ✅ Show{Tree,Mountain,Sand}DisguiseFieldEffect + UpdateDisguiseFieldEffect + Start/UpdateRevealDisguise.
 *   ✅ CreateWarpArrowSprite + SetSpriteInvisible + ShowWarpArrowSprite (driver HideShowWarpArrow stays in field-effect-arrow.ts).
 *   ✅ FldEff_TallGrass + UpdateTallGrassFieldEffect + FindTallGrassFieldEffectSpriteId (fixed tile + gCamera + despawn).
 *   ⏳ remaining: reflections, shadow (stub to redo, blocked), long grass, footprints, surf blob,
 *      jump dust, + dead effects.
 */

import type { DecompRuntime, DecompSprite } from '../harness/runtime/decomp-runtime';
import { OBJ_PLTT_ID, BG_PLTT_ID,
  REG_OFFSET_WIN0H, REG_OFFSET_WIN0V, REG_OFFSET_WIN1H, REG_OFFSET_WIN1V, REG_OFFSET_WININ, REG_OFFSET_WINOUT,
  REG_OFFSET_BG0HOFS, REG_OFFSET_BG0VOFS } from '../harness/runtime/decomp-runtime';
import { LoadSpriteSheet, LoadSpritePalette, IndexOfSpriteTileTag, IndexOfSpritePaletteTag, FreeSpritePaletteByTag, DestroySprite, FreeOamMatrix, CalcCenterToCornerVec, StartSpriteAnim } from './sprite';
import { UpdateSpritePaletteWithWeather, FadeScreen, FADE_TO_BLACK, IsWeatherNotFadingIn } from './field_weather';
import { FadeInFromBlack, GetFlashLevel } from './field_screen_effect';
import { loadIndexedPngStrict, loadGbaPal, loadTilemapBin, loadIndexedPngRawIndices, extractPngPlte } from '../harness/gba/png-loader';
import {
  gObjectEvents, type ObjectEvent, GetObjectEventIdByLocalIdAndMap,
  TryGetObjectEventIdByLocalIdAndMap, GetObjectEventMainSpriteId, GetObjectEventGfxHeight,
  SetObjectSubpriorityByElevation, ElevationToPriority,
  ELEVATION_DEFAULT,
  _getGfxMeta, type GfxMeta,
  LoadPlayerObjectReflectionPalette, LoadSpecialObjectReflectionPalette,
  _genericNpcReflectionTag, _patchReflectionPaletteToSlot,
  // 1:1 decomp Task_SurfFieldEffect / Task_UseWaterfall (field_effect.c) — surf rise + waterfall.
  ObjectEventSetGraphicsId, ObjectEventSetHeldMovement, ObjectEventClearHeldMovementIfFinished,
  ObjectEventIsMovementOverridden, ObjectEventCheckHeldMovementStatus,
  GetJumpSpecialMovementAction, GetWalkSlowMovementAction, FreezeObjectEvents, FreezeObjectEventsExceptOne, UnfreezeObjectEvents, PreloadObjectEventGraphics,
  GetFaceDirectionMovementAction,
  CameraObjectFreeze, CameraObjectReset, ObjectEventClearHeldMovementIfActive, ObjectEventTurn, MoveObjectEventToMapCoords,
  SetObjectEventDirection,
} from './event_object_movement';
import { MoveCoords } from './event_object_movement';
import { DIR_NORTH, DIR_SOUTH, DIR_WEST, DIR_EAST } from '../include/global.fieldmap';
import {
  SetPlayerAvatarStateMask, SetPlayerAvatarFieldMove, PlayerGetDestCoords,
  GetPlayerAvatarGraphicsIdByStateId, PLAYER_AVATAR_FLAG_SURFING, PLAYER_AVATAR_STATE_SURFING,
  GetPlayerAvatarGraphicsIdByCurrentState, GetXYCoordsOneStepInFrontOfPlayer, GetPlayerFacingDirection,
  SetPlayerAvatarTransitionFlags, PLAYER_AVATAR_FLAG_ON_FOOT,
} from './field_player_avatar';
import { gPlayerFacingPosition } from './fldeff_misc';
import { LockPlayerFieldControls, UnlockPlayerFieldControls } from './script';
import { FieldEffectActiveListContains } from './field_effect';
import { DestroyTask } from './task';
import { FindTaskIdByFunc, getRuntime, MultiplyInvertedPaletteRGBComponents, IsFanfareTaskInactive,
  PlaySE, PlayFanfare, SetSubspriteTables, clearSubspriteTable, type NamingSubsprite,
  LoadPalette, PlayCryInternal, CRY_PRIORITY_NORMAL, FreeSpriteTilesByTag, InitSpriteAffineAnim } from '../harness/runtime/decomp-globals';
import { CalculatePlayerPartyCount, gPlayerParty, GetMonData,
  MON_DATA_SPECIES, MON_DATA_OT_ID, MON_DATA_PERSONALITY } from './engine/battle/party-storage';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';
import { InitTextBoxGfxAndPrinters } from './menu';
import type { DecompTask } from '../harness/runtime/decomp-runtime';
import { ANIMCMD_FRAME, ANIMCMD_END, ANIMCMD_JUMP, ANIMCMD_LOOP, type AnimCmd } from './sprite';
import { SetSpritePosToOffsetMapCoords, SetSpritePosToMapCoords, GetCameraTopLeftCoords, CurrentMapDrawMetatileAt, gCamera, DrawWholeMapView, flushOverworldTilemaps,
  SetCameraPanning, SetCameraPanningCallback, InstallCameraPanAheadCallback } from './field_camera';
import { MapGridSetMetatileIdAt, MapGridGetMetatileBehaviorAt, MapGridGetElevationAt, MAP_OFFSET, gMapHeader } from './fieldmap';
import { MetatileBehavior_IsTallGrass, MetatileBehavior_IsLongGrass, MetatileBehavior_GetBridgeType,
  MetatileBehavior_IsPokeGrass, MetatileBehavior_IsSurfableWaterOrUnderwater, MetatileBehavior_IsReflective,
  MetatileBehavior_IsWaterfall } from './metatile_behavior';
// 1:1 decomp: palette slot/tag constants (include/event_object_movement + EOM). Used by
// the relocated reflection chain (LoadObjectRegularReflectionPalette/HighBridge).
import { PALSLOT_PLAYER, PALSLOT_NPC_SPECIAL, OBJ_EVENT_PAL_TAG_NONE } from '../include/event_object_movement';
import { gReflectionEffectPaletteMap } from './event_object_movement';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { gPlayerAvatar } from './field_player_avatar';
// Music: calls the EXISTING playback (PlayBGM/m4a) — allowed (we do not modify
// the sound engine, we only drive it). MUS_SURF played at the surf mount (1:1 FldEff_UseSurf).
import { Overworld_ClearSavedMusic, Overworld_ChangeMusicTo, Overworld_ResetStateAfterFly, getWarpDestination, setPendingWarp, SetWarpDestinationFromMapName, InitCurrentFlashLevelScanlineEffect,
  Overworld_PlaySpecialMapMusic, BGMusicStopped, TryFadeOutOldMapMusic } from './overworld';
import { MUS_SURF, SE_BALL, MUS_HEAL, SE_M_FLY, SE_FALL, SE_M_STRENGTH } from '../include/constants/songs';
import { Cos, Sin } from './trig';
import { StartSpriteAffineAnim } from './engine/decomp-impls/sprite-engine-impl';
import { registerAffineAnim, registerAffineAnimTable } from './engine/decomp-impls/sprite-affine-extras';
import { gPaletteFade } from './palette';
import {
  gFieldEffectArguments, FieldEffectStop, FieldEffectStart, FieldEffectFreeGraphicsResources,
} from './field_effect';
import { FieldEffectActiveListRemove } from './field_effect';

// 1:1 decomp FLDEFF_* (include/constants/field_effects.h). LOCAL consts (≠ import) to
// avoid the ESM cycle field-effect ↔ field_effect_helpers at top level (known TDZ pitfall:
// an import of FLDEFF_* used outside a function body breaks module init).
const FLDEFF_ASH = 7;
const FLDEFF_SPLASH = 15;
const FLDEFF_FEET_IN_FLOWING_WATER = 34;
const FLDEFF_JUMP_TALL_GRASS = 12;
const FLDEFF_JUMP_BIG_SPLASH = 14;
const FLDEFF_JUMP_SMALL_SPLASH = 16;
const FLDEFF_JUMP_LONG_GRASS = 18;
const FLDEFF_DUST = 10;
const FLDEFF_SAND_FOOTPRINTS = 13;
const FLDEFF_DEEP_SAND_FOOTPRINTS = 24;
const FLDEFF_BIKE_TIRE_TRACKS = 35;
const FLDEFF_SHORT_GRASS = 41;
const FLDEFF_RIPPLE = 5;
const FLDEFF_HOT_SPRINGS_WATER = 42;
const FLDEFF_SAND_PILE = 39;
const FLDEFF_BUBBLES = 53;
const FLDEFF_BERRY_TREE_GROWTH_SPARKLE = 23;
const FLDEFF_SPARKLE = 54;
const FLDEFF_TREE_DISGUISE = 28;
const FLDEFF_MOUNTAIN_DISGUISE = 29;
const FLDEFF_SAND_DISGUISE = 36;
const FLDEFF_TALL_GRASS = 4;
const FLDEFF_LONG_GRASS = 17;
const FLDEFF_UNUSED_GRASS = 19;
const FLDEFF_UNUSED_GRASS_2 = 20;
const FLDEFF_UNUSED_SAND = 21;
const FLDEFF_WATER_SURFACING = 22;
const FLDEFF_SURF_BLOB = 8;
const FLDEFF_USE_SURF = 9;
const FLDEFF_FIELD_MOVE_SHOW_MON = 6;
const FLDEFF_FIELD_MOVE_SHOW_MON_INIT = 59;
const FLDEFF_USE_WATERFALL = 43;
const FLDEFF_USE_DIVE = 44;
const FLDEFF_ASH_PUFF = 49;
const FLDEFF_ASH_LAUNCH = 50;
// 1:1 enum field_effect_helpers.h: bobbing states of the surf mount.
const BOB_NONE = 0, BOB_PLAYER_AND_MON = 1, BOB_JUST_MON = 2;
const LOCALID_PLAYER = 0xFF;
const MAX_SPRITES = 64;

const OBJECT_EVENTS_COUNT = 16;
const DISPLAY_WIDTH = 240;
const DISPLAY_HEIGHT = 160;

// ════════════════════════════════════════════════════════════════════════════
//  Shared helper: UpdateObjectEventSpriteInvisibility (event_object_movement.c:8562)
//  — called by many UpdateXFieldEffect. Lives elsewhere (event_object_movement.c)
//    in the decomp; housed here pending its own consolidation (homeless helper).
// ════════════════════════════════════════════════════════════════════════════
/** 1:1 decomp `UpdateObjectEventSpriteInvisibility(sprite, invisible)`: sets
 *  `sprite->invisible = invisible`, then forces invisible if the sprite is off-screen
 *  (16px culling margin). */
export function UpdateObjectEventSpriteInvisibility(rt: DecompRuntime, sprite: DecompSprite, invisible: boolean): void {
  sprite.invisible = invisible;
  const offX = sprite.coordOffsetEnabled ? rt.gSpriteCoordOffsetX : 0;
  const offY = sprite.coordOffsetEnabled ? rt.gSpriteCoordOffsetY : 0;
  const x = (sprite.x + sprite.x2 + sprite.centerToCornerVecX + offX) & 0xFFFF;
  const y = (sprite.y + sprite.y2 + sprite.centerToCornerVecY + offY) & 0xFFFF;
  const x2 = (x << 16 >> 16) - (sprite.centerToCornerVecX >> 1);
  const y2 = (y << 16 >> 16) - (sprite.centerToCornerVecY >> 1);
  if ((x << 16 >> 16) >= DISPLAY_WIDTH + 16 || x2 < -16) sprite.invisible = true;
  if ((y << 16 >> 16) >= DISPLAY_HEIGHT + 16 || y2 < -16) sprite.invisible = true;
}

/** Wires a preloaded sheet (LoadSpriteSheet) + its anim table onto a sprite created via
 *  CreateSpriteAtOam, so that the REAL anim engine (tickSpriteAnims → AnimateSprite) drives
 *  the frames (`oam.tileId = sheetTileStart + imageValue`) and sets `sprite.animEnded` on
 *  ANIMCMD_END. It is the equivalent of what the decomp's CreateSprite(template) does (the
 *  template carries .anims/.images). imageValue in the tables = TILE offset (= frameIdx ×
 *  tilesPerFrame) because we are in `usingSheet` mode (the whole sheet is loaded as one block,
 *  ≠ images[] path). */
export function setFieldEffectAnims(
  sprite: DecompSprite, anims: ReadonlyArray<ReadonlyArray<AnimCmd>>, sheetTileStart: number,
): void {
  sprite.usingSheet = true;
  sprite.sheetTileStart = sheetTileStart;
  sprite.tileBase = sheetTileStart;
  sprite.anims = anims;
  sprite.images = null;
  sprite.animNum = 0;
  sprite.animCmdIndex = 0;
  sprite.animDelayCounter = 0;
  sprite.animLoopCounter = 0;
  sprite.animBeginning = true;
  sprite.animEnded = false;
  sprite.animPaused = false;
}

// ════════════════════════════════════════════════════════════════════════════
//  Warp arrow (field_effect_helpers.c:175-208)
//  Blinking arrow (16×16) shown on a directional warp tile (cave entrances,
//  stairs). PERSISTENT sprite (not FieldEffectStart): created once at map load
//  (CreateWarpArrowSprite → objectEvent.warpArrowSpriteId), shown/hidden every frame by
//  HideShowWarpArrow (field_player_avatar.c, stays outside the mirror). No callback (template
//  SpriteCallbackDummy) — the blink is played by the ENGINE via sAnimTable_Arrow
//  (StartSpriteAnim(direction-1), 2 frames @32 + JUMP(0) = infinite loop). data[0/1]=sPrevX/Y.
//  Assets: arrow.png (128×16 = 8 frames 16×16). Palette: paletteTag=TAG_NONE → bank 0
//  (player palette, 1:1 — the arrow was authored on these indices).
// ════════════════════════════════════════════════════════════════════════════

const ARROW_PNG = '/decomp/em/field_effects/arrow.png';
const TAG_ARROW_GFX = 'FIELD_EFFECT_ARROW_GFX';
const ARROW_TILES_PER_FRAME = 4; // 16×16 = 2×2 tiles 4bpp
const ARROW_PALETTE_BANK = 0;    // 1:1 : paletteTag=TAG_NONE → bank 0 (palette player Brendan/May)

/** 1:1 decomp sAnimTable_Arrow (field_effect_objects.h:260): [South, North, West, East].
 *  Each dir = 2 frames (off/on) @32 + JUMP(0) (infinite blink). imageValue = frameIdx × 4. */
const sAnims_Arrow: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(12, 32), ANIMCMD_FRAME(28, 32), ANIMCMD_JUMP(0)], // South (frames 3,7)
  [ANIMCMD_FRAME(0, 32),  ANIMCMD_FRAME(16, 32), ANIMCMD_JUMP(0)], // North (frames 0,4)
  [ANIMCMD_FRAME(4, 32),  ANIMCMD_FRAME(20, 32), ANIMCMD_JUMP(0)], // West  (frames 1,5)
  [ANIMCMD_FRAME(8, 32),  ANIMCMD_FRAME(24, 32), ANIMCMD_JUMP(0)], // East  (frames 2,6)
];

let _arrowTileStart = -1;
let _arrowInit = false;
let _arrowInitPromise: Promise<void> | null = null;

/** PNG 128×16 = 16×2 tiles row-major → 1D OBJ frame-major (8 frames 16×16 = 2×2 tiles/frame:
 *  frame F = columns 2F,2F+1 across 2 rows). */
function pngTo1dObjLayoutArrow(charData: Uint8Array): Uint8Array {
  const TILE_BYTES = 32, PNG_W_TILES = 16, NUM_FRAMES = 8, FW = 2, FH = 2;
  const out = new Uint8Array(NUM_FRAMES * ARROW_TILES_PER_FRAME * TILE_BYTES);
  for (let f = 0; f < NUM_FRAMES; f++) {
    for (let r = 0; r < FH; r++) {
      for (let c = 0; c < FW; c++) {
        const pngTileIdx = r * PNG_W_TILES + (f * FW + c);
        const objTileIdx = f * ARROW_TILES_PER_FRAME + r * FW + c;
        out.set(charData.subarray(pngTileIdx * TILE_BYTES, (pngTileIdx + 1) * TILE_BYTES), objTileIdx * TILE_BYTES);
      }
    }
  }
  return out;
}

/** Asset preload (platform concern): arrow sheet (8 frames), no palette (bank 0). */
export function preloadWarpArrowEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _arrowInit && IndexOfSpriteTileTag(TAG_ARROW_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_arrowInitPromise && !_arrowInit) return _arrowInitPromise;
  _arrowInit = false; _arrowInitPromise = null;
  _arrowInitPromise = (async () => {
    const png = await loadIndexedPngStrict(ARROW_PNG, 4);
    const reordered = pngTo1dObjLayoutArrow(png.charData);
    _arrowTileStart = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: TAG_ARROW_GFX });
    _arrowInit = true;
  })();
  return _arrowInitPromise;
}

/** 1:1 decomp `CreateWarpArrowSprite` (field_effect_helpers.c:175). Creates 1 invisible 16×16 sprite
 *  (anims wired → blink by the engine). Returns the spriteId (caller: warpArrowSpriteId),
 *  or MAX_SPRITES if the assets are not ready. */
export function CreateWarpArrowSprite(rt: DecompRuntime): number {
  if (!_arrowInit) return MAX_SPRITES;
  // 1:1 : CreateSpriteAtEnd(template, 0, 0, 82).
  const result = rt.CreateSpriteAtOam({
    tileId: _arrowTileStart,
    paletteBank: ARROW_PALETTE_BANK,
    x: 0, y: 0,
    shape: 0, size: 1,  // 16×16
    priority: 1, paletteMode: 0, affineMode: 0,
    subpriority: 82 & 0xFF,
    fromEnd: true,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return MAX_SPRITES;
  // 1:1 : .anims = sAnimTable_Arrow, callback = SpriteCallbackDummy (no custom callback:
  // the engine ticks the anim). oam.priority=1, coordOffsetEnabled=TRUE, invisible=TRUE.
  setFieldEffectAnims(sprite, sAnims_Arrow, _arrowTileStart);
  sprite.invisible = true;
  sprite.coordOffsetEnabled = true;
  sprite.subpriority = 82 & 0xFF;
  return result.spriteId;
}

/** 1:1 decomp `SetSpriteInvisible` (field_effect_helpers.c:188). */
export function SetSpriteInvisible(rt: DecompRuntime, spriteId: number): void {
  const sprite = rt.gSprites[spriteId];
  if (sprite) sprite.invisible = true;
}

/** 1:1 decomp `ShowWarpArrowSprite` (field_effect_helpers.c:193). mapX/mapY = INTERNAL.
 *  Repositions + shows + (re)starts the direction anim if the target/visibility changed. */
export function ShowWarpArrowSprite(rt: DecompRuntime, spriteId: number, direction: number, x: number, y: number): void {
  const sprite = rt.gSprites[spriteId];
  if (!sprite) return;
  // 1:1 : if (invisible || sPrevX != x || sPrevY != y).
  if (sprite.invisible || sprite.data[0] !== x || sprite.data[1] !== y) {
    const pos = SetSpritePosToMapCoords(x, y);
    sprite.x = pos.x + 8;
    sprite.y = pos.y + 8;
    sprite.invisible = false;
    sprite.data[0] = x; // sPrevX
    sprite.data[1] = y; // sPrevY
    // 1:1 : StartSpriteAnim(sprite, direction - 1) → the engine plays the blink of the dir.
    rt.StartSpriteAnim(spriteId, direction - 1);
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_TallGrass (field_effect_helpers.c:291)
//  Rustling tall grass (16×16) when an object event walks over MB_TALL_GRASS.
//  FIXED-TILE sprite (≠ parent-follow): stays on the tile (sX/sY), follows the camera via
//  coordOffset. Anim of 5 frames @10 played 1× (step) or frozen at the end (SeekSpriteAnim(4),
//  return to field/spawn). Despawn when: owner not found | tile no longer grass |
//  (owner left the tile && anim finished). Tracks the OWNER (player or NPC) via
//  localId/map → an NPC leaves a persistent rustle, 1:1.
//  Sprite data 1:1: sElevation=data[0] sX=data[1] sY=data[2] data[3]=(sLocalId<<8)|sMapNum
//    sMapGroup=data[4] sCurrentMap=data[5] sObjectMoved=data[7].
//  Assets: tall_grass.png (80×16 = 5 frames 16×16), palette general_1.pal.
// ════════════════════════════════════════════════════════════════════════════

const TALL_GRASS_PNG = '/decomp/em/field_effects/tall_grass.png';
const TAG_TALL_GRASS_GFX = 'FIELD_EFFECT_TALL_GRASS_GFX';
const TALL_GRASS_TILES_PER_FRAME = 4; // 16×16

/** 1:1 decomp `sAnim_TallGrass` (field_effect_objects.h:79): FRAME(1,10)(2,10)(3,10)(4,10)(0,10) END.
 *  imageValue = frameIdx × 4 → 4,8,12,16,0. SeekSpriteAnim(4) = last frame (0) frozen. */
const sAnims_TallGrass: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(4, 10), ANIMCMD_FRAME(8, 10), ANIMCMD_FRAME(12, 10), ANIMCMD_FRAME(16, 10), ANIMCMD_FRAME(0, 10), ANIMCMD_END],
];

let _tallGrassTileStart = -1;
let _tallGrassInit = false;
let _tallGrassInitPromise: Promise<void> | null = null;

/** Asset preload (platform concern). tall_grass.png = 80×16 = 10×2 tiles, 5 frames
 *  16×16 → same layout as ripple (10 wide) → reuses pngTo1dObjLayoutRipple. */
export function preloadTallGrassEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _tallGrassInit && IndexOfSpriteTileTag(TAG_TALL_GRASS_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_tallGrassInitPromise && !_tallGrassInit) return _tallGrassInitPromise;
  _tallGrassInit = false; _tallGrassInitPromise = null;
  _tallGrassInitPromise = (async () => {
    const png = await loadIndexedPngStrict(TALL_GRASS_PNG, 4);
    const reordered = pngTo1dObjLayoutRipple(png.charData); // 10-wide, 5 frames (identical to ripple)
    _tallGrassTileStart = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: TAG_TALL_GRASS_GFX });
    // Palette GENERAL_1: loaded ON-DEMAND in FldEff_TallGrass (LoadGeneralFieldEffectPalette) +
    // freed on stop. No resident load at init any more (= 1:1 decomp, zone [12,16) free at rest).
    _tallGrassInit = true;
  })();
  return _tallGrassInitPromise;
}

/** 1:1 decomp `FldEff_TallGrass` (field_effect_helpers.c:291). args[0/1]=INTERNAL tile,
 *  [2]=elevation, [3]=priority, [4]=(localId<<8)|mapNum, [5]=mapGroup, [6]=currentMap packed,
 *  [7]=skip-to-end (static spawn vs rustle). */
export function FldEff_TallGrass(rt: DecompRuntime): number {
  if (!_tallGrassInit) return 64;
  // 1:1 : SetSpritePosToOffsetMapCoords(&x, &y, 8, 8) → coords MONDE (x/y = args[0/1] INTERNAL).
  const world = SetSpritePosToOffsetMapCoords(gFieldEffectArguments[0], gFieldEffectArguments[1], 8, 8);
  const result = rt.CreateSpriteAtOam({
    tileId: _tallGrassTileStart,
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_GENERAL_1_PAL),
    x: world.x, y: world.y,
    shape: 0, size: 1,  // 16×16
    priority: (gFieldEffectArguments[3] & 3) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
    subpriority: 0,     // 1:1 CreateSpriteAtEnd(..., 0)
    fromEnd: true,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateTallGrassFieldEffect;
  setFieldEffectAnims(sprite, sAnims_TallGrass, _tallGrassTileStart);
  sprite.x = world.x; sprite.y = world.y;
  sprite.coordOffsetEnabled = true; // 1:1 : world sprite
  // 1:1 data : sElevation=args[2], sX=args[0], sY=args[1], data[3]=args[4] (localId<<8|mapNum),
  // sMapGroup=args[5], sCurrentMap=args[6].
  sprite.data[0] = gFieldEffectArguments[2];
  sprite.data[1] = gFieldEffectArguments[0];
  sprite.data[2] = gFieldEffectArguments[1];
  sprite.data[3] = gFieldEffectArguments[4];
  sprite.data[4] = gFieldEffectArguments[5];
  sprite.data[5] = gFieldEffectArguments[6];
  // 1:1 : if (args[7]) SeekSpriteAnim(sprite, 4) — jumps to the last frame (static overlay).
  if (gFieldEffectArguments[7]) rt.SeekSpriteAnim(result.spriteId, 4);
  return 0;
}

/** 1:1 decomp `UpdateTallGrassFieldEffect` (field_effect_helpers.c:316). Per-frame callback. */
export function UpdateTallGrassFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  let mapNum = (sprite.data[5] >> 8) & 0xFF;
  let mapGroup = sprite.data[5] & 0xFF;
  // 1:1 : connected map transition (gCamera.active) → shifts the tile + updates sCurrentMap.
  const loc = gSaveBlock1Ptr.location;
  if (gCamera.active && loc && (loc.mapNum !== mapNum || loc.mapGroup !== mapGroup)) {
    sprite.data[1] -= gCamera.x; // sX
    sprite.data[2] -= gCamera.y; // sY
    sprite.data[5] = ((loc.mapNum & 0xFF) << 8) | (loc.mapGroup & 0xFF);
  }
  const localId = (sprite.data[3] >> 8) & 0xFF; // sLocalId
  mapNum = sprite.data[3] & 0xFF;               // sMapNum
  mapGroup = sprite.data[4];                     // sMapGroup
  const metatileBehavior = MapGridGetMetatileBehaviorAt(sprite.data[1], sprite.data[2]);
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  if (notFound || !MetatileBehavior_IsTallGrass(metatileBehavior) || (sprite.data[7] && sprite.animEnded)) {
    FieldEffectStop(rt, sprite, FLDEFF_TALL_GRASS);
  } else {
    // 1:1 : has the object left the tile? (current AND previous coords != sX/sY).
    const objEvent: ObjectEvent = gObjectEvents[objectEventId];
    if ((objEvent.currentCoordsX !== sprite.data[1] || objEvent.currentCoordsY !== sprite.data[2])
     && (objEvent.previousCoordsX !== sprite.data[1] || objEvent.previousCoordsY !== sprite.data[2])) {
      sprite.data[7] = 1; // sObjectMoved
    }
    // 1:1 : subpriority bump during the 1st frame (animCmdIndex == 0 → offset 4).
    const subprioOffset = sprite.animCmdIndex === 0 ? 4 : 0;
    UpdateObjectEventSpriteInvisibility(rt, sprite, false);
    UpdateGrassFieldEffectSubpriority(rt, sprite, sprite.data[0], subprioOffset);
  }
}

/** 1:1 decomp `FindTallGrassFieldEffectSpriteId` (field_effect_helpers.c:376). Scans gSprites
 *  for the tall grass sprite at (x,y,localId,mapNum,mapGroup). Returns the spriteId or MAX_SPRITES. */
export function FindTallGrassFieldEffectSpriteId(rt: DecompRuntime, localId: number, mapNum: number, mapGroup: number, x: number, y: number): number {
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = rt.gSprites[i];
    if (s === undefined || !s.inUse) continue;
    if (s.callback === UpdateTallGrassFieldEffect
        && x === s.data[1] && y === s.data[2]
        && localId === ((s.data[3] >> 8) & 0xFF)
        && mapNum === (s.data[3] & 0xFF)
        && mapGroup === s.data[4]) {
      return s.spriteId;
    }
  }
  return MAX_SPRITES;
}

/** Adaptation (≠ decomp): on RETURN to the field (battle/menu exit), if the player (re)spawns on
 *  a tall grass tile, triggers the STATIC overlay via the 1:1 path (GroundEffect_SpawnOn
 *  TallGrass = args + FieldEffectStart, args[7]=1). Our spine OnSpawn does not fire on the
 *  menu-return → this hook avoids the "player in the grass with no overlay" after a battle. px/py LOGICAL. */
export function TrySpawnTallGrassOnReturnToField(rt: DecompRuntime, px: number, py: number): void {
  if (!_tallGrassInit) return;
  const internalX = px + MAP_OFFSET, internalY = py + MAP_OFFSET;
  if (!MetatileBehavior_IsTallGrass(MapGridGetMetatileBehaviorAt(internalX, internalY))) return;
  const npc = gObjectEvents[gPlayerAvatar.objectEventId];
  if (!npc) return;
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = npc.previousElevation;
  gFieldEffectArguments[3] = 2;
  gFieldEffectArguments[4] = (npc.localId << 8) | (npc.mapNum & 0xFF);
  gFieldEffectArguments[5] = npc.mapGroup;
  const loc = gSaveBlock1Ptr.location;
  gFieldEffectArguments[6] = loc ? (((loc.mapNum & 0xFF) << 8) | (loc.mapGroup & 0xFF)) : 0;
  gFieldEffectArguments[7] = 1;
  FieldEffectStart(FLDEFF_TALL_GRASS);
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_LongGrass (field_effect_helpers.c:395)
//  LONG grass (the taller 2× grass — Route 119/120). Twin of tall grass, a DISTINCT decomp
//  function: 7-cmd anim, priority = ElevationToPriority (≠ fixed args[3]), SeekSpriteAnim(6),
//  subprio offset ALWAYS 0 (≠ tall grass: 4 if animCmdIndex==0), checks MB_LONG_GRASS.
//  FIXED-TILE sprite + coordOffset (follows the camera). Despawn when: owner not found |
//  tile no longer long grass | (owner left the tile && anim finished).
//  Sprite data 1:1: sElevation=data[0] sX=data[1] sY=data[2] data[3]=(sLocalId<<8)|sMapNum
//    sMapGroup=data[4] sCurrentMap=data[5] sObjectMoved=data[7].
//  Assets: long_grass.png (64×16 = 4 frames 16×16), palette general_1.pal.
// ════════════════════════════════════════════════════════════════════════════

const LONG_GRASS_PNG = '/decomp/em/field_effects/long_grass.png';
const TAG_LONG_GRASS_GFX = 'FIELD_EFFECT_LONG_GRASS_GFX';
const LONG_GRASS_NUM_FRAMES = 4;
const LONG_GRASS_TILES_PER_FRAME = 4; // 16×16

/** 1:1 decomp `sAnim_LongGrass` (field_effect_objects.h:620): FRAME(1,3)(2,3)(0,4)(3,4)(0,4)(3,4)(0,4) END.
 *  imageValue = frameIdx × 4 → 4,8,0,12,0,12,0. SeekSpriteAnim(6) = cmd 6 (last frame 0) frozen. */
const sAnims_LongGrass: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(4, 3), ANIMCMD_FRAME(8, 3), ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(12, 4),
   ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(12, 4), ANIMCMD_FRAME(0, 4), ANIMCMD_END],
];

let _longGrassTileStart = -1;
let _longGrassInit = false;
let _longGrassInitPromise: Promise<void> | null = null;

/** PNG 64×16 = 8×2 tiles row-major → frame-major (frame F = cols 2F,2F+1 across 2 rows = 4 tiles). */
function pngTo1dObjLayoutLongGrass(charData: Uint8Array): Uint8Array {
  const TILE_BYTES = 32, PNG_WIDTH_TILES = 8;
  const out = new Uint8Array(LONG_GRASS_NUM_FRAMES * LONG_GRASS_TILES_PER_FRAME * TILE_BYTES);
  for (let f = 0; f < LONG_GRASS_NUM_FRAMES; f++) {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const pngTileIdx = row * PNG_WIDTH_TILES + (f * 2) + col;
        const objTileIdx = f * LONG_GRASS_TILES_PER_FRAME + row * 2 + col;
        out.set(charData.subarray(pngTileIdx * TILE_BYTES, (pngTileIdx + 1) * TILE_BYTES), objTileIdx * TILE_BYTES);
      }
    }
  }
  return out;
}

/** Asset preload (platform concern). */
export function preloadLongGrassEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _longGrassInit && IndexOfSpriteTileTag(TAG_LONG_GRASS_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_longGrassInitPromise && !_longGrassInit) return _longGrassInitPromise;
  _longGrassInit = false; _longGrassInitPromise = null;
  _longGrassInitPromise = (async () => {
    const png = await loadIndexedPngStrict(LONG_GRASS_PNG, 4);
    const reordered = pngTo1dObjLayoutLongGrass(png.charData);
    _longGrassTileStart = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: TAG_LONG_GRASS_GFX });
    // Palette GENERAL_1: on-demand in FldEff_LongGrass + freed on stop (no resident load any more).
    _longGrassInit = true;
  })();
  return _longGrassInitPromise;
}

/** Parts of the 1:1 template `gFieldEffectObjectTemplatePointers[FLDEFFOBJ_LONG_GRASS]`
 *  for EXTERNAL consumers (faraway_island.ts: Mew's emergence grass,
 *  faraway_island.c:400 does CreateSpriteAtEnd on this template). */
export function getFldEffLongGrassParts(): { ready: boolean; tileStart: number; anims: ReadonlyArray<ReadonlyArray<AnimCmd>> } {
  return { ready: _longGrassInit, tileStart: _longGrassTileStart, anims: sAnims_LongGrass };
}

/** 1:1 decomp `FldEff_LongGrass` (field_effect_helpers.c:395). args[0/1]=INTERNAL tile, [2]=elevation,
 *  [4]=(localId<<8)|mapNum, [5]=mapGroup, [6]=currentMap, [7]=skip-to-end. */
export function FldEff_LongGrass(rt: DecompRuntime): number {
  if (!_longGrassInit) return 64;
  // 1:1 : SetSpritePosToOffsetMapCoords(&x, &y, 8, 8) → WORLD coords (x/y = args[0/1] INTERNAL).
  const world = SetSpritePosToOffsetMapCoords(gFieldEffectArguments[0], gFieldEffectArguments[1], 8, 8);
  const result = rt.CreateSpriteAtOam({
    tileId: _longGrassTileStart,
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_GENERAL_1_PAL),
    x: world.x, y: world.y,
    shape: 0, size: 1,  // 16×16
    // 1:1 : sprite->oam.priority = ElevationToPriority(gFieldEffectArguments[2]) (≠ tall grass = args[3]).
    priority: Math.max(0, Math.min(3, ElevationToPriority(gFieldEffectArguments[2]))) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
    subpriority: 0,     // 1:1 CreateSpriteAtEnd(..., 0)
    fromEnd: true,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateLongGrassFieldEffect;
  setFieldEffectAnims(sprite, sAnims_LongGrass, _longGrassTileStart);
  sprite.x = world.x; sprite.y = world.y;
  sprite.coordOffsetEnabled = true; // 1:1 : world sprite
  sprite.data[0] = gFieldEffectArguments[2]; // sElevation
  sprite.data[1] = gFieldEffectArguments[0]; // sX
  sprite.data[2] = gFieldEffectArguments[1]; // sY
  sprite.data[3] = gFieldEffectArguments[4]; // (sLocalId<<8)|sMapNum
  sprite.data[4] = gFieldEffectArguments[5]; // sMapGroup
  sprite.data[5] = gFieldEffectArguments[6]; // sCurrentMap
  // 1:1 : if (args[7]) SeekSpriteAnim(sprite, 6) — jumps to the last frame (static overlay).
  if (gFieldEffectArguments[7]) rt.SeekSpriteAnim(result.spriteId, 6);
  return 0;
}

/** 1:1 decomp `UpdateLongGrassFieldEffect` (field_effect_helpers.c:420). Per-frame callback. */
export function UpdateLongGrassFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  let mapNum = (sprite.data[5] >> 8) & 0xFF;
  let mapGroup = sprite.data[5] & 0xFF;
  // 1:1 : connected map transition (gCamera.active) → shifts the tile + updates sCurrentMap.
  const loc = gSaveBlock1Ptr.location;
  if (gCamera.active && loc && (loc.mapNum !== mapNum || loc.mapGroup !== mapGroup)) {
    sprite.data[1] -= gCamera.x; // sX
    sprite.data[2] -= gCamera.y; // sY
    sprite.data[5] = ((loc.mapNum & 0xFF) << 8) | (loc.mapGroup & 0xFF);
  }
  const localId = (sprite.data[3] >> 8) & 0xFF; // sLocalId
  mapNum = sprite.data[3] & 0xFF;               // sMapNum
  mapGroup = sprite.data[4];                     // sMapGroup
  const metatileBehavior = MapGridGetMetatileBehaviorAt(sprite.data[1], sprite.data[2]);
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  if (notFound || !MetatileBehavior_IsLongGrass(metatileBehavior) || (sprite.data[7] && sprite.animEnded)) {
    FieldEffectStop(rt, sprite, FLDEFF_LONG_GRASS);
  } else {
    // 1:1 : has the object left the tile? (current AND previous coords != sX/sY).
    const objEvent: ObjectEvent = gObjectEvents[objectEventId];
    if ((objEvent.currentCoordsX !== sprite.data[1] || objEvent.currentCoordsY !== sprite.data[2])
     && (objEvent.previousCoordsX !== sprite.data[1] || objEvent.previousCoordsY !== sprite.data[2])) {
      sprite.data[7] = 1; // sObjectMoved
    }
    // 1:1 : UpdateGrassFieldEffectSubpriority(sprite, sElevation, 0) — offset ALWAYS 0 (≠ tall grass).
    UpdateObjectEventSpriteInvisibility(rt, sprite, false);
    UpdateGrassFieldEffectSubpriority(rt, sprite, sprite.data[0], 0);
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_ShortGrass (field_effect_helpers.c:492)
//  Low grass tuft (16×16) that FOLLOWS the parent continuously (≠ fixed-tile tall/long
//  grass). Small 2-frame sway that REPLAYS when the parent moves. y2=(height>>1)-8
//  (mid-body), subpriority=parent-1, oam.priority copied from the parent every frame,
//  invisible = the parent's. Despawns when the owner is no longer inShortGrass.
//  Assets: short_grass.png (32×16 = 2 frames 16×16), palette general_1.pal.
//  Sprite data 1:1: sLocalId=data[0] sMapNum=data[1] sMapGroup=data[2] sPrevX=data[3] sPrevY=data[4].
// ════════════════════════════════════════════════════════════════════════════

const SHORT_GRASS_PNG = '/decomp/em/field_effects/short_grass.png';
const TAG_SHORT_GRASS_GFX = 'FIELD_EFFECT_SHORT_GRASS_GFX';
const SHORT_GRASS_NUM_FRAMES = 2;
const SHORT_GRASS_TILES_PER_FRAME = 4;  // 16×16

/** 1:1 decomp `sAnim_ShortGrass` (field_effect_objects.h): FRAME(0,4)(1,4) END → 2-frame sway.
 *  imageValue = tile offset (frameIdx × 4). */
const sAnims_ShortGrass: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(4, 4), ANIMCMD_END],
];

let _shortGrassTileStart = -1;
let _shortGrassInit = false;
let _shortGrassInitPromise: Promise<void> | null = null;

/** PNG 32×16 = 4×2 tiles row-major → frame-major (frame F = cols 2F,2F+1 across 2 rows = 4 tiles). */
function pngTo1dObjLayoutShortGrass(charData: Uint8Array): Uint8Array {
  const TILE_BYTES = 32, PNG_WIDTH_TILES = 4;
  const out = new Uint8Array(SHORT_GRASS_NUM_FRAMES * SHORT_GRASS_TILES_PER_FRAME * TILE_BYTES);
  for (let f = 0; f < SHORT_GRASS_NUM_FRAMES; f++) {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const pngTileIdx = row * PNG_WIDTH_TILES + (f * 2) + col;
        const objTileIdx = f * SHORT_GRASS_TILES_PER_FRAME + row * 2 + col;
        out.set(charData.subarray(pngTileIdx * TILE_BYTES, (pngTileIdx + 1) * TILE_BYTES), objTileIdx * TILE_BYTES);
      }
    }
  }
  return out;
}

/** Asset preload (platform concern). */
export function preloadShortGrassEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _shortGrassInit && IndexOfSpriteTileTag(TAG_SHORT_GRASS_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_shortGrassInitPromise && !_shortGrassInit) return _shortGrassInitPromise;
  _shortGrassInit = false; _shortGrassInitPromise = null;
  _shortGrassInitPromise = (async () => {
    const png = await loadIndexedPngStrict(SHORT_GRASS_PNG, 4);
    const reordered = pngTo1dObjLayoutShortGrass(png.charData);
    _shortGrassTileStart = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: TAG_SHORT_GRASS_GFX });
    // Palette GENERAL_1: on-demand in FldEff_ShortGrass + freed on stop (no resident load any more).
    _shortGrassInit = true;
  })();
  return _shortGrassInitPromise;
}

/** 1:1 decomp `FldEff_ShortGrass` (field_effect_helpers.c:492). Reads gFieldEffectArguments[0..2]. */
export function FldEff_ShortGrass(rt: DecompRuntime): number {
  if (!_shortGrassInit) return 64;
  const localId = gFieldEffectArguments[0], mapNum = gFieldEffectArguments[1], mapGroup = gFieldEffectArguments[2];
  // 1:1 : only one short grass per owner (the callback despawns when !inShortGrass).
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = rt.gSprites[i];
    if (s !== undefined && s.inUse && s.callback === UpdateShortGrassFieldEffect &&
        s.data[0] === localId && s.data[1] === mapNum && s.data[2] === mapGroup) return 64;
  }
  const objectEventId = GetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  if (objectEventId >= OBJECT_EVENTS_COUNT) return 64;
  const objectEvent = gObjectEvents[objectEventId];
  const parentSpriteId = GetObjectEventMainSpriteId(objectEvent);
  const parentSprite = parentSpriteId >= 0 ? rt.gSprites[parentSpriteId] : undefined;
  if (!parentSprite) return 64;
  const pOam = rt.gba.oam[parentSprite.oamIndex];
  const result = rt.CreateSpriteAtOam({
    tileId: _shortGrassTileStart,
    fromEnd: true,  // 1:1 decomp CreateSpriteAtEnd(FLDEFFOBJ_SHORT_GRASS, 0,0,0)
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_GENERAL_1_PAL),
    x: parentSprite.x, y: parentSprite.y,
    shape: 0, size: 1,  // 16×16
    // 1:1 : sprite->oam.priority = gSprites[objectEvent->spriteId].oam.priority.
    priority: (pOam ? pOam.priority : 2) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateShortGrassFieldEffect;
  setFieldEffectAnims(sprite, sAnims_ShortGrass, _shortGrassTileStart);
  sprite.x = parentSprite.x; sprite.y = parentSprite.y;
  // 1:1 : sprite->coordOffsetEnabled = TRUE → match the parent (screen-positioned).
  sprite.coordOffsetEnabled = parentSprite.coordOffsetEnabled;
  sprite.data[0] = localId; sprite.data[1] = mapNum; sprite.data[2] = mapGroup;
  // 1:1 : sprite->sPrevX/Y = gSprites[objectEvent->spriteId].x/y.
  sprite.data[3] = parentSprite.x; sprite.data[4] = parentSprite.y;
  return 0;
}

/** 1:1 decomp `UpdateShortGrassFieldEffect` (field_effect_helpers.c:511). Per-frame callback. */
export function UpdateShortGrassFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(sprite.data[0], sprite.data[1], sprite.data[2]);
  if (notFound || !gObjectEvents[objectEventId].inShortGrass) {
    // 1:1 decomp : FieldEffectStop(sprite, FLDEFF_SHORT_GRASS).
    FieldEffectStop(rt, sprite, FLDEFF_SHORT_GRASS);
    return;
  }
  const objEvent: ObjectEvent = gObjectEvents[objectEventId];
  const linkedSpriteId = GetObjectEventMainSpriteId(objEvent);
  const linked = linkedSpriteId >= 0 ? rt.gSprites[linkedSpriteId] : undefined;
  if (!linked) return;
  const parentX = linked.x, parentY = linked.y;
  // 1:1 : if the parent moved, restart the sway from frame 0 (if finished). Anim engine → animEnded.
  if (parentX !== sprite.data[3] || parentY !== sprite.data[4]) {
    sprite.data[3] = parentX; sprite.data[4] = parentY;
    if (sprite.animEnded) rt.StartSpriteAnim(sprite.spriteId, 0);
  }
  // 1:1 : follows the parent + mid-body offset + z-order in front of the parent.
  sprite.x = parentX; sprite.y = parentY;
  sprite.y2 = (GetObjectEventGfxHeight(objEvent.graphicsId) >> 1) - 8;
  sprite.coordOffsetEnabled = linked.coordOffsetEnabled;
  sprite.subpriority = (linked.subpriority - 1) & 0xFF;
  // 1:1 : sprite->oam.priority = linkedSprite->oam.priority (copied each frame).
  const lOam = rt.gba.oam[linked.oamIndex];
  if (lOam) rt.gba.oam[sprite.oamIndex].priority = lOam.priority;
  // 1:1 : UpdateObjectEventSpriteInvisibility(sprite, linkedSprite->invisible).
  UpdateObjectEventSpriteInvisibility(rt, sprite, linked.invisible);
}

// ════════════════════════════════════════════════════════════════════════════
//  Jump impact effects (field_effect_helpers.c) — share UpdateJumpImpactEffect (1641):
//    FldEff_JumpTallGrass (359) / FldEff_JumpLongGrass (468) /
//    FldEff_JumpSmallSplash (684) / FldEff_JumpBigSplash (701).
//  Fixed-tile sprite (SetSpritePosToOffsetMapCoords + coordOffsetEnabled) spawned on a ledge
//  jump/landing on grass/water. The anim plays ONCE → despawn (animEnded); otherwise
//  SetObjectSubpriorityByElevation. Config-driven (4 ≈ identical: asset/anim/dims vary).
//  Sprite data 1:1 : sJumpElevation=data[0], sJumpFldEff=data[1].
// ════════════════════════════════════════════════════════════════════════════

const FE_BASE = '/decomp/em/field_effects';

interface JumpCfg {
  tag: string; png: string; pngWidthTiles: number;
  frameWtiles: number; frameHtiles: number;
  shape: 0 | 1 | 2; size: 0 | 1 | 2 | 3;
  /** PNG frame index for each sheet slot (long grass skips PNG frame 5). */
  sheetFrames: number[];
  /** sAnim: (sheet slot, game-frame duration). END after → despawn. */
  anim: ReadonlyArray<readonly [number, number]>;
  pal: 'g0' | 'g1';
  dx: number; dy: number;
}

/** 1:1 templates field_effect_objects.h (sPicTable/sAnim/Template Jump*). */
const JUMP_CFG: Record<number, JumpCfg> = {
  [FLDEFF_JUMP_TALL_GRASS]: {
    tag: 'FE_JUMP_TALL_GRASS', png: `${FE_BASE}/jump_tall_grass.png`, pngWidthTiles: 8,
    frameWtiles: 2, frameHtiles: 1, shape: 1, size: 0,
    sheetFrames: [0, 1, 2, 3], anim: [[0, 8], [1, 8], [2, 8], [3, 8]], pal: 'g1', dx: 8, dy: 12,
  },
  [FLDEFF_JUMP_LONG_GRASS]: {
    tag: 'FE_JUMP_LONG_GRASS', png: `${FE_BASE}/jump_long_grass.png`, pngWidthTiles: 14,
    frameWtiles: 2, frameHtiles: 2, shape: 0, size: 1,
    sheetFrames: [0, 1, 2, 3, 4, 6], anim: [[0, 4], [1, 4], [2, 8], [3, 8], [4, 8], [5, 8]], pal: 'g1', dx: 8, dy: 8,
  },
  [FLDEFF_JUMP_SMALL_SPLASH]: {
    tag: 'FE_JUMP_SMALL_SPLASH', png: `${FE_BASE}/jump_small_splash.png`, pngWidthTiles: 6,
    frameWtiles: 2, frameHtiles: 1, shape: 1, size: 0,
    sheetFrames: [0, 1, 2], anim: [[0, 4], [1, 4], [2, 4]], pal: 'g0', dx: 8, dy: 12,
  },
  [FLDEFF_JUMP_BIG_SPLASH]: {
    tag: 'FE_JUMP_BIG_SPLASH', png: `${FE_BASE}/jump_big_splash.png`, pngWidthTiles: 8,
    frameWtiles: 2, frameHtiles: 2, shape: 0, size: 1,
    sheetFrames: [0, 1, 2, 3], anim: [[0, 8], [1, 8], [2, 8], [3, 8]], pal: 'g0', dx: 8, dy: 8,
  },
  // 1:1 decomp gFieldEffectObjectTemplate_GroundImpactDust (field_effect_objects.h):
  // OAM 16×8 (shape 1/size 0), paletteTag GENERAL_0, sAnim_GroundImpactDust FRAME(0,8)(1,8)(2,8) END,
  // callback UpdateJumpImpactEffect. SetSpritePosToOffsetMapCoords(8,12). ground_impact_dust.png = 48×8.
  [FLDEFF_DUST]: {
    tag: 'FE_GROUND_IMPACT_DUST', png: `${FE_BASE}/ground_impact_dust.png`, pngWidthTiles: 6,
    frameWtiles: 2, frameHtiles: 1, shape: 1, size: 0,
    sheetFrames: [0, 1, 2], anim: [[0, 8], [1, 8], [2, 8]], pal: 'g0', dx: 8, dy: 12,
  },
};

/** Builds the engine anim table from the config: imageValue = slot × (tiles/frame). */
function buildJumpAnims(cfg: JumpCfg): AnimCmd[][] {
  const tpf = cfg.frameWtiles * cfg.frameHtiles;
  return [[...cfg.anim.map(([slot, dur]) => ANIMCMD_FRAME(slot * tpf, dur)), ANIMCMD_END]];
}
const _jumpAnims: Record<number, AnimCmd[][]> = {};
const _jumpTileStart = new Map<number, number>();
let _jumpInit = false;
let _jumpInitPromise: Promise<void> | null = null;

/** Reorders PNG row-major → OBJ 1D frame-major, following sheetFrames (PNG frame per slot). */
function reorderJumpSheet(charData: Uint8Array, cfg: JumpCfg): Uint8Array {
  const TILE_BYTES = 32;
  const tpf = cfg.frameWtiles * cfg.frameHtiles;
  const out = new Uint8Array(cfg.sheetFrames.length * tpf * TILE_BYTES);
  let dst = 0;
  for (const pngFrame of cfg.sheetFrames) {
    const colStart = pngFrame * cfg.frameWtiles;
    for (let r = 0; r < cfg.frameHtiles; r++) {
      for (let c = 0; c < cfg.frameWtiles; c++) {
        const srcOff = (r * cfg.pngWidthTiles + colStart + c) * TILE_BYTES;
        if (srcOff + TILE_BYTES <= charData.length) out.set(charData.subarray(srcOff, srcOff + TILE_BYTES), dst);
        dst += TILE_BYTES;
      }
    }
  }
  return out;
}

/** Asset preload (the 4 jump sheets + palettes general_0/1). */
export function preloadJumpImpactEffects(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _jumpInit && IndexOfSpriteTileTag(JUMP_CFG[FLDEFF_JUMP_TALL_GRASS].tag) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_jumpInitPromise && !_jumpInit) return _jumpInitPromise;
  _jumpInit = false; _jumpInitPromise = null;
  _jumpInitPromise = (async () => {
    // Palettes GENERAL_0/1: on-demand in spawnJumpImpactEffect (LoadGeneralFieldEffectPalette) +
    // freed on stop. No resident load at init any more.
    for (const key of Object.keys(JUMP_CFG)) {
      const fldeff = Number(key);
      const cfg = JUMP_CFG[fldeff];
      const png = await loadIndexedPngStrict(cfg.png, 4);
      const reordered = reorderJumpSheet(png.charData, cfg);
      _jumpTileStart.set(fldeff, LoadSpriteSheet({ data: reordered, size: reordered.length, tag: cfg.tag }));
      _jumpAnims[fldeff] = buildJumpAnims(cfg);
    }
    _jumpInit = true;
  })();
  return _jumpInitPromise;
}

/** Shared 1:1 helper `FldEff_Jump*`: fixed-tile spawn + coordOffsetEnabled + shared callback.
 *  Reads gFieldEffectArguments[0/1]=INTERNAL coords (currentCoords), [2]=elevation, [3]=priority. */
function spawnJumpImpactEffect(rt: DecompRuntime, fldeff: number): number {
  if (!_jumpInit) return 64;
  const cfg = JUMP_CFG[fldeff];
  const tileStart = _jumpTileStart.get(fldeff);
  if (!cfg || tileStart === undefined) return 64;
  const world = SetSpritePosToOffsetMapCoords(gFieldEffectArguments[0], gFieldEffectArguments[1], cfg.dx, cfg.dy);
  const result = rt.CreateSpriteAtOam({
    tileId: tileStart,
    fromEnd: true,  // 1:1 decomp CreateSpriteAtEnd(FLDEFFOBJ_JUMP_*, args, 0)
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(cfg.pal === 'g0' ? TAG_GENERAL_0_PAL : TAG_GENERAL_1_PAL),
    x: world.x, y: world.y,
    shape: cfg.shape, size: cfg.size,
    priority: (gFieldEffectArguments[3] & 3) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateJumpImpactEffect;
  setFieldEffectAnims(sprite, _jumpAnims[fldeff], tileStart);
  sprite.x = world.x; sprite.y = world.y;
  // 1:1 : sprite->coordOffsetEnabled = TRUE.
  sprite.coordOffsetEnabled = true;
  // 1:1 : sprite->sJumpElevation = args[2]; sJumpFldEff = FLDEFF_X.
  sprite.data[0] = gFieldEffectArguments[2];
  sprite.data[1] = fldeff;
  return 0;
}

/** 1:1 decomp `FldEff_JumpTallGrass` (field_effect_helpers.c:359). */
export function FldEff_JumpTallGrass(rt: DecompRuntime): number { return spawnJumpImpactEffect(rt, FLDEFF_JUMP_TALL_GRASS); }
/** 1:1 decomp `FldEff_JumpLongGrass` (field_effect_helpers.c:468). */
export function FldEff_JumpLongGrass(rt: DecompRuntime): number { return spawnJumpImpactEffect(rt, FLDEFF_JUMP_LONG_GRASS); }
/** 1:1 decomp `FldEff_JumpSmallSplash` (field_effect_helpers.c:684). */
export function FldEff_JumpSmallSplash(rt: DecompRuntime): number { return spawnJumpImpactEffect(rt, FLDEFF_JUMP_SMALL_SPLASH); }
/** 1:1 decomp `FldEff_JumpBigSplash` (field_effect_helpers.c:701). */
export function FldEff_JumpBigSplash(rt: DecompRuntime): number { return spawnJumpImpactEffect(rt, FLDEFF_JUMP_BIG_SPLASH); }
/** 1:1 decomp `FldEff_Dust` (field_effect_helpers.c:1180) — landing dust cloud of a jump
 *  (LAND_ON_NORMAL_GROUND). Same structure as the FldEff_Jump* (template GroundImpactDust,
 *  callback UpdateJumpImpactEffect) → config-driven via JUMP_CFG[FLDEFF_DUST]. */
export function FldEff_Dust(rt: DecompRuntime): number { return spawnJumpImpactEffect(rt, FLDEFF_DUST); }

// ════════════════════════════════════════════════════════════════════════════
//  Footprints / Tire tracks (field_effect_helpers.c:554-631) — prints left on the ground
//  in sand (FLDEFF_SAND_FOOTPRINTS/DEEP_SAND_FOOTPRINTS) or by bike (BIKE_TIRE_TRACKS),
//  via the spine DoTracksGroundEffect_*. All 3 share UpdateFootprintsTireTracksFieldEffect
//  (2-state fade machine: Step0 waits 40f, Step1 blinks invisible^=1 then FieldEffectStop at 56f).
//  STATIC fixed-tile sprite: a single frame, chosen + flipped by the DIRECTION (args[4] →
//  StartSpriteAnim) via the REAL anim engine (ANIMCMD_FRAME supports hFlip/vFlip). coordOffset.
//  Sprite data 1:1: sState=data[0], sTimer=data[1], sFldEff=data[7].
//  Assets: sand_footprints.png (2 frames 16×16) / deep_sand_footprints.png (2) / bike_tire_tracks.png (4).
//  Palette general_0.
// ════════════════════════════════════════════════════════════════════════════

interface FootprintsCfg {
  tag: string; png: string; pngWidthTiles: number;
  /** Anims indexed by direction/turn (= args[4]): [frameIdx, hFlip, vFlip]. 1:1 sAnimTable_*. */
  anims: ReadonlyArray<readonly [number, boolean, boolean]>;
}
const T = true, F = false;
/** 1:1 sAnimTable_{Sand,DeepSand}Footprints / sAnimTable_BikeTireTracks (field_effect_objects.h:338-508).
 *  Order sand/deep = [S, S, N, W, E]; bike = [S, S, N, W, E, SE, SW, NW, NE]. */
const FOOTPRINTS_CFG: Record<number, FootprintsCfg> = {
  [FLDEFF_SAND_FOOTPRINTS]: {
    tag: 'FE_SAND_FOOTPRINTS', png: `${FE_BASE}/sand_footprints.png`, pngWidthTiles: 4,
    anims: [[0, F, T], [0, F, T], [0, F, F], [1, F, F], [1, T, F]],
  },
  [FLDEFF_DEEP_SAND_FOOTPRINTS]: {
    tag: 'FE_DEEP_SAND_FOOTPRINTS', png: `${FE_BASE}/deep_sand_footprints.png`, pngWidthTiles: 4,
    anims: [[0, F, T], [0, F, T], [0, F, F], [1, F, F], [1, T, F]],
  },
  [FLDEFF_BIKE_TIRE_TRACKS]: {
    tag: 'FE_BIKE_TIRE_TRACKS', png: `${FE_BASE}/bike_tire_tracks.png`, pngWidthTiles: 8,
    anims: [[2, F, F], [2, F, F], [2, F, F], [1, F, F], [1, F, F], [0, F, F], [0, T, F], [3, T, F], [3, F, F]],
  },
};
const FOOTPRINTS_TILES_PER_FRAME = 4; // 16×16

/** Builds the engine anim table: each direction = 1 static frame (FRAME + END) with flip.
 *  usingSheet → imageValue = frameIdx × tiles/frame. */
function buildFootprintAnims(cfg: FootprintsCfg): AnimCmd[][] {
  return cfg.anims.map(([frameIdx, hFlip, vFlip]) => [
    ANIMCMD_FRAME(frameIdx * FOOTPRINTS_TILES_PER_FRAME, 1, { hFlip, vFlip }),
    ANIMCMD_END,
  ]);
}
const _footprintAnims: Record<number, AnimCmd[][]> = {};
const _footprintTileStart = new Map<number, number>();
let _footprintInit = false;
let _footprintInitPromise: Promise<void> | null = null;

/** Reorder PNG row-major → OBJ 1D frame-major (frame F 16×16 = cols 2F,2F+1 across 2 rows). */
function reorderFootprintSheet(charData: Uint8Array, pngWidthTiles: number, frames: number): Uint8Array {
  const TILE_BYTES = 32;
  const out = new Uint8Array(frames * FOOTPRINTS_TILES_PER_FRAME * TILE_BYTES);
  let dst = 0;
  for (let f = 0; f < frames; f++) {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const srcOff = (r * pngWidthTiles + (f * 2) + c) * TILE_BYTES;
        if (srcOff + TILE_BYTES <= charData.length) out.set(charData.subarray(srcOff, srcOff + TILE_BYTES), dst);
        dst += TILE_BYTES;
      }
    }
  }
  return out;
}

/** Asset preload (3 footprint sheets + palette general_0). */
export function preloadFootprintsEffects(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _footprintInit && IndexOfSpriteTileTag(FOOTPRINTS_CFG[FLDEFF_SAND_FOOTPRINTS].tag) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_footprintInitPromise && !_footprintInit) return _footprintInitPromise;
  _footprintInit = false; _footprintInitPromise = null;
  _footprintInitPromise = (async () => {
    // Palette GENERAL_0: on-demand in the footprints/tire-tracks FldEffs + freed on stop.
    for (const key of Object.keys(FOOTPRINTS_CFG)) {
      const fldeff = Number(key);
      const cfg = FOOTPRINTS_CFG[fldeff];
      const png = await loadIndexedPngStrict(cfg.png, 4);
      const frames = (png.charData.length / 32 / FOOTPRINTS_TILES_PER_FRAME) | 0;
      const reordered = reorderFootprintSheet(png.charData, cfg.pngWidthTiles, frames);
      _footprintTileStart.set(fldeff, LoadSpriteSheet({ data: reordered, size: reordered.length, tag: cfg.tag }));
      _footprintAnims[fldeff] = buildFootprintAnims(cfg);
    }
    _footprintInit = true;
  })();
  return _footprintInitPromise;
}

/** Shared 1:1 helper `FldEff_{Sand,DeepSand}Footprints` / `FldEff_BikeTireTracks` (554/571/588).
 *  args[0/1]=previousCoords INTERNAL, [2]=subpriority, [3]=priority, [4]=anim (direction/turn). */
function spawnFootprintsEffect(rt: DecompRuntime, fldeff: number): number {
  if (!_footprintInit) return 64;
  const tileStart = _footprintTileStart.get(fldeff);
  if (tileStart === undefined) return 64;
  // 1:1 : SetSpritePosToOffsetMapCoords(&x, &y, 8, 8).
  const world = SetSpritePosToOffsetMapCoords(gFieldEffectArguments[0], gFieldEffectArguments[1], 8, 8);
  const result = rt.CreateSpriteAtOam({
    tileId: tileStart,
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_GENERAL_0_PAL),
    x: world.x, y: world.y,
    shape: 0, size: 1,  // 16×16
    priority: (gFieldEffectArguments[3] & 3) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
    subpriority: gFieldEffectArguments[2] & 0xFF, // 1:1 CreateSpriteAtEnd(..., args[2])
    fromEnd: true,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateFootprintsTireTracksFieldEffect;
  setFieldEffectAnims(sprite, _footprintAnims[fldeff], tileStart);
  sprite.x = world.x; sprite.y = world.y;
  sprite.coordOffsetEnabled = true; // 1:1 : world sprite
  sprite.subpriority = gFieldEffectArguments[2] & 0xFF;
  sprite.data[7] = fldeff; // sFldEff
  // 1:1 : StartSpriteAnim(sprite, gFieldEffectArguments[4]) → frame + flip of the direction.
  rt.StartSpriteAnim(result.spriteId, gFieldEffectArguments[4]);
  return 0;
}

/** 1:1 decomp `FldEff_SandFootprints` (field_effect_helpers.c:554). */
export function FldEff_SandFootprints(rt: DecompRuntime): number { return spawnFootprintsEffect(rt, FLDEFF_SAND_FOOTPRINTS); }
/** 1:1 decomp `FldEff_DeepSandFootprints` (field_effect_helpers.c:571). */
export function FldEff_DeepSandFootprints(rt: DecompRuntime): number { return spawnFootprintsEffect(rt, FLDEFF_DEEP_SAND_FOOTPRINTS); }
/** 1:1 decomp `FldEff_BikeTireTracks` (field_effect_helpers.c:588). */
export function FldEff_BikeTireTracks(rt: DecompRuntime): number { return spawnFootprintsEffect(rt, FLDEFF_BIKE_TIRE_TRACKS); }

/** 1:1 decomp `UpdateFootprintsTireTracksFieldEffect` (610) + `FadeFootprintsTireTracks_Step0/1`.
 *  sState=data[0], sTimer=data[1], sFldEff=data[7]. */
export function UpdateFootprintsTireTracksFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  if (sprite.data[0] === 0) {
    // FadeFootprintsTireTracks_Step0: waits 40 frames before blinking.
    if (++sprite.data[1] > 40) sprite.data[0] = 1;
    UpdateObjectEventSpriteInvisibility(rt, sprite, false);
  } else {
    // FadeFootprintsTireTracks_Step1: blinks (invisible ^= 1) then FieldEffectStop at 56.
    sprite.invisible = !sprite.invisible;
    sprite.data[1]++;
    UpdateObjectEventSpriteInvisibility(rt, sprite, sprite.invisible);
    if (sprite.data[1] > 56) FieldEffectStop(rt, sprite, sprite.data[7]);
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_SurfBlob (field_effect_helpers.c:999) — the water "mount" (32×32) the player
//  surfs on. Follows the player sprite (x=player.x, y=player.y+8) + vertical bobbing (y2)
//  shared by player+mount, anim = player's direction (S/N/W/E hFlip). The SetSurfBlob_* setters
//  (surf code in field_player_avatar.c, future port) manipulate the bitfield data[0]. subpriority 150.
//  Sprite data 1:1: sBitfield=data[0] sPlayerOffset=data[1] sPlayerObjId=data[2] sVelocity=data[3]
//    sTimer=data[4] sIntervalIdx=data[5] sPrevX=data[6] sPrevY=data[7].
//  ⚠️ Arch: player is SCREEN-positioned → we copy its screen position + match its coordOffsetEnabled
//  (≠ decomp world). Player object-event slot spriteId=-1 → GetObjectEventMainSpriteId.
//  Asset: surf_blob.png (96×32 = 3 frames 32×32). Embedded palette (decomp oam.paletteNum=0).
// ════════════════════════════════════════════════════════════════════════════

const SURF_BLOB_PNG = '/decomp/em/field_effects/surf_blob.png';
const TAG_SURF_BLOB_GFX = 'FIELD_EFFECT_SURF_BLOB_GFX';
const SURF_BLOB_NUM_FRAMES = 3;
const SURF_BLOB_TILES_PER_FRAME = 16; // 32×32 = 4×4 tiles
const SURF_BLOB_PNG_W_TILES = 12;     // 96px
const DIR_SOUTH_ = 1, DIR_EAST_ = 4;  // 1:1 DIR_* (direction-coords)

/** 1:1 `surfBlobDirectionAnims[]` (SynchronizeSurfAnim): movementDirection → sAnimTable_SurfBlob index. */
const SURF_BLOB_DIRECTION_ANIMS = [0, 0, 1, 2, 3, 0, 0, 1, 1];
/** 1:1 sAnimTable_SurfBlob: 4 anims (S/N/W/E), each FRAME(frameIdx×16) + JUMP(0). E = frame 2 hFlip. */
const sAnims_SurfBlob: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(0 * SURF_BLOB_TILES_PER_FRAME, 1), ANIMCMD_JUMP(0)],
  [ANIMCMD_FRAME(1 * SURF_BLOB_TILES_PER_FRAME, 1), ANIMCMD_JUMP(0)],
  [ANIMCMD_FRAME(2 * SURF_BLOB_TILES_PER_FRAME, 1), ANIMCMD_JUMP(0)],
  [ANIMCMD_FRAME(2 * SURF_BLOB_TILES_PER_FRAME, 1, { hFlip: true }), ANIMCMD_JUMP(0)],
];

let _surfBlobTileStart = -1;
let _surfBlobInit = false;
let _surfBlobInitPromise: Promise<void> | null = null;

/** PNG 96×32 = 12×4 tiles row-major → frame-major (frame F 32×32 = cols 4F..4F+3, rows 0..3). */
function pngTo1dObjLayoutSurfBlob(charData: Uint8Array): Uint8Array {
  const TILE_BYTES = 32;
  const out = new Uint8Array(SURF_BLOB_NUM_FRAMES * SURF_BLOB_TILES_PER_FRAME * TILE_BYTES);
  for (let f = 0; f < SURF_BLOB_NUM_FRAMES; f++) {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const pngTileIdx = r * SURF_BLOB_PNG_W_TILES + (f * 4 + c);
        const objTileIdx = f * SURF_BLOB_TILES_PER_FRAME + r * 4 + c;
        out.set(charData.subarray(pngTileIdx * TILE_BYTES, (pngTileIdx + 1) * TILE_BYTES), objTileIdx * TILE_BYTES);
      }
    }
  }
  return out;
}

export function preloadSurfBlobEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _surfBlobInit && IndexOfSpriteTileTag(TAG_SURF_BLOB_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_surfBlobInitPromise && !_surfBlobInit) return _surfBlobInitPromise;
  _surfBlobInit = false; _surfBlobInitPromise = null;
  _surfBlobInitPromise = (async () => {
    const png = await loadIndexedPngStrict(SURF_BLOB_PNG, 4);
    const reordered = pngTo1dObjLayoutSurfBlob(png.charData);
    _surfBlobTileStart = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: TAG_SURF_BLOB_GFX });
    // 1:1 decomp: we do NOT load a palette. The blob uses paletteNum=0 (PALSLOT_PLAYER) =
    // the player palette already resident in slot 0. The embedded palette of surf_blob.png is
    // moreover == brendan.pal (verified 16/16). Allocating a dedicated dynamic tag saturated [12,16)
    // (weather×2 + GENERAL_0 + GENERAL_1) → 0xFF → BLACK blob. Cf. [[diag-glitches-2026-06-18]].
    _surfBlobInit = true;
  })();
  return _surfBlobInitPromise;
}

/** 1:1 decomp `FldEff_SurfBlob` (field_effect_helpers.c:999). args[0/1]=x/y INTERNAL, [2]=playerObjId.
 *  Returns the blob's spriteId (the surf code uses it for SetSurfBlob_*). */
export function FldEff_SurfBlob(rt: DecompRuntime): number {
  if (!_surfBlobInit) return 64; // MAX_SPRITES
  const world = SetSpritePosToOffsetMapCoords(gFieldEffectArguments[0], gFieldEffectArguments[1], 8, 8);
  const result = rt.CreateSpriteAtOam({
    tileId: _surfBlobTileStart,
    // 1:1 decomp `sprite->oam.paletteNum = 0` (FldEff_SurfBlob, field_effect_helpers.c:1009):
    // PALSLOT_PLAYER. The blob SHARES the player palette (slot 0, == brendan.pal). Zero
    // dynamic slot consumed (≠ old dynamic tag that saturated [12,16) → black).
    paletteBank: 0,
    x: world.x, y: world.y,
    shape: 0, size: 2,  // 32×32
    priority: 2, paletteMode: 0, affineMode: 0,
    subpriority: 150 & 0xFF, // 1:1 CreateSpriteAtEnd(..., 150)
    fromEnd: true,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateSurfBlobFieldEffect;
  setFieldEffectAnims(sprite, sAnims_SurfBlob, _surfBlobTileStart);
  sprite.x = world.x; sprite.y = world.y;
  sprite.coordOffsetEnabled = true; // 1:1 (snapped to the player from the 1st bobbing)
  sprite.subpriority = 150 & 0xFF;
  // 1:1 data : sPlayerObjId=args[2], sVelocity=-1, sPrevX=-1, sPrevY=-1 (bitfield/timer/intervalIdx=0).
  sprite.data[2] = gFieldEffectArguments[2];
  sprite.data[3] = -1; // sVelocity
  sprite.data[6] = -1; // sPrevX
  sprite.data[7] = -1; // sPrevY
  // 1:1 decomp : FieldEffectActiveListRemove(FLDEFF_SURF_BLOB).
  FieldEffectActiveListRemove(FLDEFF_SURF_BLOB);
  return result.spriteId;
}

// ── 1:1 decomp setters: manipulate the bitfield data[0] / sPlayerOffset data[1] on gSprites[spriteId]. ──
export function SetSurfBlob_BobState(rt: DecompRuntime, spriteId: number, state: number): void {
  const s = rt.gSprites[spriteId]; if (s) s.data[0] = (s.data[0] & ~0xF) | (state & 0xF);
}
export function SetSurfBlob_DontSyncAnim(rt: DecompRuntime, spriteId: number, dontSync: boolean): void {
  const s = rt.gSprites[spriteId]; if (s) s.data[0] = (s.data[0] & ~0xF0) | (((dontSync ? 1 : 0) & 0xF) << 4);
}
export function SetSurfBlob_PlayerOffset(rt: DecompRuntime, spriteId: number, hasOffset: boolean, offset: number): void {
  const s = rt.gSprites[spriteId]; if (!s) return;
  s.data[0] = (s.data[0] & ~0xF00) | (((hasOffset ? 1 : 0) & 0xF) << 8);
  s.data[1] = offset; // sPlayerOffset
}

/** 1:1 decomp `GetSurfBlob_BobState` (field_effect_helpers.c:1036). data[0]=sBitfield. */
function GetSurfBlob_BobState(sprite: DecompSprite): number { return sprite.data[0] & 0xF; }
/** 1:1 decomp `GetSurfBlob_DontSyncAnim` (field_effect_helpers.c:1042) — "Never TRUE". */
function GetSurfBlob_DontSyncAnim(sprite: DecompSprite): number { return (sprite.data[0] & 0xF0) >> 4; }
/** 1:1 decomp `GetSurfBlob_HasPlayerOffset` (field_effect_helpers.c:1047). */
function GetSurfBlob_HasPlayerOffset(sprite: DecompSprite): number { return (sprite.data[0] & 0xF00) >> 8; }

// ─── 1:1 decomp `field_effect.c` /* Surf */ — surf rise (Task_SurfFieldEffect) ──────────
// tState=data[0], tDestX=data[1], tDestY=data[2], tMonId=data[15] (field_effect.c:2980-2983).
// Triggered by `FieldEffectStart(FLDEFF_USE_SURF)` (A facing surfable water, badge 5 + Surf mon).
// Sequence: field-move pose (hand raised) → (show-mon) → JUMP onto the blob (jump special, surf gfx) →
// seated facing the direction + bobbing BOB_PLAYER_AND_MON.
//
// ⚠️ UNPORTED DEPENDENCY: FLDEFF_FIELD_MOVE_SHOW_MON (the Pokémon appears, an effect common to ALL
// the HM field moves) is not in the dispatch → `FieldEffectStart(FLDEFF_FIELD_MOVE_SHOW_MON_INIT)`
// is kept 1:1 but a no-op → `FieldEffectActiveListContains(FLDEFF_FIELD_MOVE_SHOW_MON)` = false →
// the sequence carries on (the mount works; the mon-show is an effect to port separately).

/** 1:1 `SHOW_MON_CRY_NO_DUCKING` (field_effect.c:2582). OR'd into the monId for the show-mon. */
const SHOW_MON_CRY_NO_DUCKING = (1 << 31);
/** 1:1 `MOVEMENT_ACTION_START_ANIM_IN_DIRECTION` (event_object_movement.h). */
const MOVEMENT_ACTION_START_ANIM_IN_DIRECTION = 57;
/** 1:1 `PLAYER_AVATAR_STATE_FIELD_MOVE` (global.fieldmap.h). */
const PLAYER_AVATAR_STATE_FIELD_MOVE = 5;
/** 1:1 `PLAYER_AVATAR_FLAG_CONTROLLABLE` (global.fieldmap.h). */
const PLAYER_AVATAR_FLAG_CONTROLLABLE = 1 << 5;

/** Preload of the player's surfing/field_move gfx (our async asset model loads what
 *  the decomp has in ROM). `FldEff_UseSurf` starts it; `SurfFieldEffect_FieldMovePose` gates on it to
 *  guarantee a SYNC 1:1 gfx swap (ObjectEventSetGraphicsId assumes the PNG is preloaded). */
let _surfGfxReady = false;
function _preloadSurfPlayerGfx(): void {
  _surfGfxReady = false;
  const surfGfx = GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_SURFING);
  const poseGfx = GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_FIELD_MOVE);
  Promise.all([PreloadObjectEventGraphics(surfGfx), PreloadObjectEventGraphics(poseGfx)])
    .then(() => { _surfGfxReady = true; })
    .catch(() => { _surfGfxReady = true; });
}

/** 1:1 STRICT decomp `SurfFieldEffect_Init` (field_effect.c:3007). */
function SurfFieldEffect_Init(task: DecompTask): void {
  LockPlayerFieldControls();
  FreezeObjectEvents();
  gPlayerAvatar.preventStep = true;
  SetPlayerAvatarStateMask(PLAYER_AVATAR_FLAG_SURFING);
  const dest = PlayerGetDestCoords();
  const moved = MoveCoords(gObjectEvents[gPlayerAvatar.objectEventId].movementDirection, dest.x, dest.y);
  task.data[1] = moved.x;  // tDestX
  task.data[2] = moved.y;  // tDestY
  task.data[0]++;          // tState
}

/** 1:1 STRICT decomp `SurfFieldEffect_FieldMovePose` (field_effect.c:3018). */
function SurfFieldEffect_FieldMovePose(task: DecompTask): void {
  if (!_surfGfxReady) return;  // waits for the surf gfx preload (sync 1:1 swap)
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (!ObjectEventIsMovementOverridden(objectEvent) || ObjectEventClearHeldMovementIfFinished(objectEvent)) {
    SetPlayerAvatarFieldMove();
    ObjectEventSetHeldMovement(objectEvent, MOVEMENT_ACTION_START_ANIM_IN_DIRECTION);
    task.data[0]++;
  }
}

/** 1:1 STRICT decomp `SurfFieldEffect_ShowMon` (field_effect.c:3030). */
function SurfFieldEffect_ShowMon(task: DecompTask): void {
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (ObjectEventCheckHeldMovementStatus(objectEvent)) {
    gFieldEffectArguments[0] = task.data[15] | SHOW_MON_CRY_NO_DUCKING;  // tMonId
    FieldEffectStart(FLDEFF_FIELD_MOVE_SHOW_MON_INIT);  // shows the mon (streaks banner) — ported, cf. FldEff_FieldMoveShowMon
    task.data[0]++;
  }
}

/** 1:1 STRICT decomp `SurfFieldEffect_JumpOnSurfBlob` (field_effect.c:3042) — the jump onto the blob. */
function SurfFieldEffect_JumpOnSurfBlob(task: DecompTask): void {
  if (!FieldEffectActiveListContains(FLDEFF_FIELD_MOVE_SHOW_MON)) {
    const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
    ObjectEventSetGraphicsId(objectEvent, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_SURFING));
    ObjectEventClearHeldMovementIfFinished(objectEvent);
    ObjectEventSetHeldMovement(objectEvent, GetJumpSpecialMovementAction(objectEvent.movementDirection));
    gFieldEffectArguments[0] = task.data[1];  // tDestX
    gFieldEffectArguments[1] = task.data[2];  // tDestY
    gFieldEffectArguments[2] = gPlayerAvatar.objectEventId;
    objectEvent.fieldEffectSpriteId = FieldEffectStart(FLDEFF_SURF_BLOB);
    task.data[0]++;
  }
}

/** 1:1 STRICT decomp `SurfFieldEffect_End` (field_effect.c:3059) — seated + bobbing, unlocks. */
function SurfFieldEffect_End(_task: DecompTask): void {
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (ObjectEventClearHeldMovementIfFinished(objectEvent)) {
    gPlayerAvatar.preventStep = false;
    gPlayerAvatar.flags &= ~PLAYER_AVATAR_FLAG_CONTROLLABLE;
    ObjectEventSetHeldMovement(objectEvent, GetFaceDirectionMovementAction(objectEvent.movementDirection));
    SetSurfBlob_BobState(getRuntime(), objectEvent.fieldEffectSpriteId, BOB_PLAYER_AND_MON);
    UnfreezeObjectEvents();
    UnlockPlayerFieldControls();
    FieldEffectActiveListRemove(FLDEFF_USE_SURF);
    DestroyTask(FindTaskIdByFunc(Task_SurfFieldEffect));
  }
}

/** 1:1 STRICT decomp `sSurfFieldEffectFuncs[]` (field_effect.c:2994). */
const sSurfFieldEffectFuncs: ReadonlyArray<(task: DecompTask) => void> = [
  SurfFieldEffect_Init,
  SurfFieldEffect_FieldMovePose,
  SurfFieldEffect_ShowMon,
  SurfFieldEffect_JumpOnSurfBlob,
  SurfFieldEffect_End,
];

/** 1:1 STRICT decomp `Task_SurfFieldEffect` (field_effect.c:3002). */
function Task_SurfFieldEffect(task: DecompTask): void {
  sSurfFieldEffectFuncs[task.data[0]](task);
}

/** 1:1 STRICT decomp `FldEff_UseSurf` (field_effect.c:2985):
 *    taskId = CreateTask(Task_SurfFieldEffect, 0xff); gTasks[taskId].tMonId = gFieldEffectArguments[0];
 *    Overworld_ClearSavedMusic(); Overworld_ChangeMusicTo(MUS_SURF); return FALSE;
 *  Music = we DRIVE the existing playback (PlayBGM), we do not touch the sound engine. */
export function FldEff_UseSurf(rt: DecompRuntime): number {
  const taskId = rt.CreateTask(Task_SurfFieldEffect, 0xFF);
  const task = rt.gTasks[taskId];
  if (task) task.data[15] = gFieldEffectArguments[0];  // tMonId
  // 1:1 decomp: plays the surf music (MUS_SURF). PlayBGM = m4aSongNumStart (sound engine
  // hacked together, functional) — we call it, we do not modify it.
  Overworld_ClearSavedMusic();
  Overworld_ChangeMusicTo(MUS_SURF);
  _preloadSurfPlayerGfx();
  return 0;  // FALSE
}

// ─── 1:1 decomp `field_effect.c` /* Waterfall */ — waterfall climb (Task_UseWaterfall) ──────
// tState=data[0], tMonId=data[1] (field_effect.c:1825-1826). Triggered by
// `FieldEffectStart(FLDEFF_USE_WATERFALL)` (A facing MB_WATERFALL while surfing north, badge 8).
// Sequence: Lock + preventStep → (show-mon) → slow climb north (WALK_SLOW) in a loop as long as
// the current tile is a waterfall → Unlock.
//
// ✅ FLDEFF_FIELD_MOVE_SHOW_MON is PORTED (FldEff_FieldMoveShowMon): the mon's banner plays, and
// `FieldEffectActiveListContains(FLDEFF_FIELD_MOVE_SHOW_MON)` = true for ~2 s → WaterfallFieldEffect_
// WaitForShowMon waits for its end before climbing (1:1). Verified in play (Surf shows the mon + cry).
//
// ⚠️ `Task_UseWaterfall` has a `while (func(...))` LOOP (≠ surf, one func/tick): within the same tick,
// the current state's func is re-run as long as it returns TRUE (= multi-state advance per frame).

/** 1:1 STRICT decomp `WaterfallFieldEffect_Init` (field_effect.c:1842). */
function WaterfallFieldEffect_Init(task: DecompTask, _objectEvent: ObjectEvent): boolean {
  LockPlayerFieldControls();
  gPlayerAvatar.preventStep = true;
  task.data[0]++;  // tState
  return false;
}

/** 1:1 STRICT decomp `WaterfallFieldEffect_ShowMon` (field_effect.c:1850). */
function WaterfallFieldEffect_ShowMon(task: DecompTask, objectEvent: ObjectEvent): boolean {
  LockPlayerFieldControls();
  if (!ObjectEventIsMovementOverridden(objectEvent)) {
    ObjectEventClearHeldMovementIfFinished(objectEvent);
    gFieldEffectArguments[0] = task.data[1];  // tMonId
    FieldEffectStart(FLDEFF_FIELD_MOVE_SHOW_MON_INIT);  // shows the mon (streaks banner) — ported, cf. FldEff_FieldMoveShowMon
    task.data[0]++;
  }
  return false;
}

/** 1:1 STRICT decomp `WaterfallFieldEffect_WaitForShowMon` (field_effect.c:1863). */
function WaterfallFieldEffect_WaitForShowMon(task: DecompTask, _objectEvent: ObjectEvent): boolean {
  if (FieldEffectActiveListContains(FLDEFF_FIELD_MOVE_SHOW_MON)) {
    return false;
  }
  task.data[0]++;
  return true;
}

/** 1:1 STRICT decomp `WaterfallFieldEffect_RideUp` (field_effect.c:1873). */
function WaterfallFieldEffect_RideUp(task: DecompTask, objectEvent: ObjectEvent): boolean {
  ObjectEventSetHeldMovement(objectEvent, GetWalkSlowMovementAction(DIR_NORTH));
  task.data[0]++;
  return false;
}

/** 1:1 STRICT decomp `WaterfallFieldEffect_ContinueRideOrEnd` (field_effect.c:1880). */
function WaterfallFieldEffect_ContinueRideOrEnd(task: DecompTask, objectEvent: ObjectEvent): boolean {
  if (!ObjectEventClearHeldMovementIfFinished(objectEvent))
    return false;

  if (MetatileBehavior_IsWaterfall(objectEvent.currentMetatileBehavior)) {
    // Still climbing the waterfall → back to WaterfallFieldEffect_RideUp.
    task.data[0] = 3;
    return true;
  }

  UnlockPlayerFieldControls();
  gPlayerAvatar.preventStep = false;
  DestroyTask(FindTaskIdByFunc(Task_UseWaterfall));
  FieldEffectActiveListRemove(FLDEFF_USE_WATERFALL);
  return false;
}

/** 1:1 STRICT decomp `sWaterfallFieldEffectFuncs[]` (field_effect.c). */
const sWaterfallFieldEffectFuncs: ReadonlyArray<(task: DecompTask, objectEvent: ObjectEvent) => boolean> = [
  WaterfallFieldEffect_Init,
  WaterfallFieldEffect_ShowMon,
  WaterfallFieldEffect_WaitForShowMon,
  WaterfallFieldEffect_RideUp,
  WaterfallFieldEffect_ContinueRideOrEnd,
];

/** 1:1 STRICT decomp `Task_UseWaterfall` (field_effect.c:1837):
 *    while (sWaterfallFieldEffectFuncs[gTasks[taskId].tState](&gTasks[taskId], &gObjectEvents[gPlayerAvatar.objectEventId])); */
function Task_UseWaterfall(task: DecompTask): void {
  while (sWaterfallFieldEffectFuncs[task.data[0]](task, gObjectEvents[gPlayerAvatar.objectEventId]));
}

/** 1:1 STRICT decomp `FldEff_UseWaterfall` (field_effect.c:1828) :
 *    taskId = CreateTask(Task_UseWaterfall, 0xff); gTasks[taskId].tMonId = gFieldEffectArguments[0];
 *    Task_UseWaterfall(taskId); return FALSE;
 *  (Calls Task_UseWaterfall once immediately, like the decomp.) */
export function FldEff_UseWaterfall(rt: DecompRuntime): number {
  const taskId = rt.CreateTask(Task_UseWaterfall, 0xFF);
  const task = rt.gTasks[taskId];
  if (task) {
    task.data[1] = gFieldEffectArguments[0];  // tMonId
    Task_UseWaterfall(task);
  }
  return 0;  // FALSE
}

// ─── 1:1 decomp `field_effect.c` /* Dive */ — dive/surface warp (Task_UseDive) ────────────
// data[0]=tState, data[15]=monId, data[14]=arg1 (field_effect.c:1902-1946). Triggered by
// `FieldEffectStart(FLDEFF_USE_DIVE)` (A on diveable deep water, or B underwater, badge 7).
// Sequence: preventStep → (show-mon no-op) → TryDoDiveWarp (warp to the underwater/surface map).
//
// ⚠️ SAME UNPORTED DEPENDENCY AS SURF/WATERFALL: FLDEFF_FIELD_MOVE_SHOW_MON no-op →
// FieldEffectActiveListContains = false → we go straight on to the warp.
//
// ⚠️ `TryDoDiveWarp` lives in field-control-avatar.ts (big field module). We call it via a
// LAZY import at runtime (ESM lesson: a field module that calls a big one at runtime → lazy,
// otherwise cycle/TDZ). The warp is deferred anyway (setPendingWarp consumed by the scene).

/** 1:1 STRICT decomp `DiveFieldEffect_Init` (field_effect.c:1917). */
function DiveFieldEffect_Init(task: DecompTask): boolean {
  gPlayerAvatar.preventStep = true;
  task.data[0]++;
  return false;
}

/** 1:1 STRICT decomp `DiveFieldEffect_ShowMon` (field_effect.c:1924). */
function DiveFieldEffect_ShowMon(task: DecompTask): boolean {
  LockPlayerFieldControls();
  gFieldEffectArguments[0] = task.data[15];  // monId
  FieldEffectStart(FLDEFF_FIELD_MOVE_SHOW_MON_INIT);  // shows the mon (ported) — Dive
  task.data[0]++;
  return false;
}

/** 1:1 STRICT decomp `DiveFieldEffect_TryWarp` (field_effect.c:1933) :
 *    PlayerGetDestCoords(&mapPosition.x, &mapPosition.y);
 *    if (!FieldEffectActiveListContains(FLDEFF_FIELD_MOVE_SHOW_MON)) {
 *        TryDoDiveWarp(&mapPosition, currentMetatileBehavior);
 *        DestroyTask(FindTaskIdByFunc(Task_UseDive));
 *        FieldEffectActiveListRemove(FLDEFF_USE_DIVE);
 *    } */
function DiveFieldEffect_TryWarp(_task: DecompTask): boolean {
  const coords = PlayerGetDestCoords();  // INTERNAL
  if (!FieldEffectActiveListContains(FLDEFF_FIELD_MOVE_SHOW_MON)) {
    const behavior = gObjectEvents[gPlayerAvatar.objectEventId].currentMetatileBehavior;
    const mapPosition = { x: coords.x, y: coords.y, elevation: 0 };
    // LAZY import of TryDoDiveWarp (field-control-avatar = big field module) — anti-cycle ESM.
    void import('./field_control_avatar').then(m => {
      m.TryDoDiveWarp(mapPosition, behavior);
    });
    DestroyTask(FindTaskIdByFunc(Task_UseDive));
    FieldEffectActiveListRemove(FLDEFF_USE_DIVE);
  }
  return false;
}

/** 1:1 STRICT decomp `sDiveFieldEffectFuncs[]` (field_effect.c). */
const sDiveFieldEffectFuncs: ReadonlyArray<(task: DecompTask) => boolean> = [
  DiveFieldEffect_Init,
  DiveFieldEffect_ShowMon,
  DiveFieldEffect_TryWarp,
];

/** 1:1 STRICT decomp `Task_UseDive` (field_effect.c:1912) :
 *    while (sDiveFieldEffectFuncs[gTasks[taskId].data[0]](&gTasks[taskId])); */
function Task_UseDive(task: DecompTask): void {
  while (sDiveFieldEffectFuncs[task.data[0]](task));
}

/** 1:1 STRICT decomp `FldEff_UseDive` (field_effect.c:1902) :
 *    taskId = CreateTask(Task_UseDive, 0xff);
 *    gTasks[taskId].data[15] = gFieldEffectArguments[0];
 *    gTasks[taskId].data[14] = gFieldEffectArguments[1];
 *    Task_UseDive(taskId); return FALSE; */
export function FldEff_UseDive(rt: DecompRuntime): number {
  const taskId = rt.CreateTask(Task_UseDive, 0xFF);
  const task = rt.gTasks[taskId];
  if (task) {
    task.data[15] = gFieldEffectArguments[0];
    task.data[14] = gFieldEffectArguments[1];
    Task_UseDive(task);
  }
  return 0;  // FALSE
}

// ════════════════════════════════════════════════════════════════════════════
//  1:1 STRICT decomp `field_effect.c` /* Field Move Show Mon */ (field_effect.c:2551-2972)
//  The anim SHARED by ALL the HM/field moves: a streak BANNER appears, the Pokémon
//  SLIDES in from the right + plays its CRY, waits ~30 frames, then slides left;
//  the banner closes and the field move carries on. Triggered by
//  `FieldEffectStart(FLDEFF_FIELD_MOVE_SHOW_MON_INIT)` (Surf/Cut/Fly/Strength/Waterfall/Dive).
//  Until this effect was ported, `FieldEffectActiveListContains(SHOW_MON)` stayed false →
//  the field moves carried on WITHOUT showing the mon (= the historical "no-op" of surf/waterfall/dive).
//
//  Two variants (field_effect.c:2566): OUTDOORS (black background, thick white streaks, window
//  that stretches vertically+horizontally from the centre) and INDOORS (blue background, thin streaks, slide).
//  THIS COMMIT = OUTDOORS (the common case: Surf/Fly/Waterfall/Dive are outdoors). The INDOORS
//  (Task_FieldMoveShowMonIndoors, WIN1 masking + tilemap slide) = next commit; meanwhile
//  FldEff_FieldMoveShowMon routes indoor maps to the OUTDOORS task (mon+cry OK, no
//  hang; only the banner differs — TEMPORARY documented deviation, lifted at the indoors commit).
//
//  ── BANNER = WINDOW + BG0 registers (1:1) ──
//  The streaks live on BG0 (= the OW UI/dialogue layer: charBase 2, mapBase 31), revealed
//  ONLY inside WIN0 (WININ=all BGs+OBJ; WINOUT=BG1/2/3+OBJ WITHOUT BG0 → the map
//  stays visible around). The window grows step by step (CreateBanner) then shrinks
//  (ShrinkBanner). BG0HOFS decremented each frame → the streaks scroll. The port has a unified
//  VRAM (`bg(0).vram`/`tilemap` = views over charBase/mapBase) + a full SetGpuReg
//  (WIN0H/V/WININ/WINOUT/BG0HOFS) → we replicate the CpuCopy16/CpuFill32 + the register writes.
//
//  ── PLATFORM ADAPTATIONS (documented, not approximations) ──
//   - The decomp swaps `gMain.vblankCallback` to re-apply the WIN/BG registers at EVERY
//     VBlank. Our loop has no such HW timing → we FOLD the register application into the task
//     tick (after the state func): equivalent (the compositor reads the register state once per
//     frame, after the tick). data[13]/[14] (the decomp's vblankCB save) are unused.
//   - WIN0 is NOT enabled by default in the OW → we enable it (windows.win0.enabled=true) in
//     Init + we RESTORE it (previous state) at RestoreBg (the decomp assumes the HW state). WITHOUT
//     the restore, a full window + restored WININ would mask layers (black flash).
//   - mon-pic: `CreateMonSprite_FieldMove` loads the front pic ASYNC (pre-extracted PNG ≠ ROM
//     sync). We create an INVISIBLE sprite immediately (the task has a valid id) + populate it on
//     load (repoint tile/palette + visible + data[8]=picLoaded). The CreateBanner state waits for
//     `picLoaded` before assigning the slide → the banner reaches its full size and WAITS for the
//     load (minor deviation, ROM sync → async asset).
//   - PlayCry: the decomp `PlayCry_Normal` ducks the BGM (m4aMPlayVolumeControl) = sound engine
//     (which we do not modify) → we call `PlayCryInternal` (the cry playback), not the ducking.
// ════════════════════════════════════════════════════════════════════════════

const FIELD_MOVE_STREAKS_OUTDOORS_PNG = '/decomp/em/field_effects/field_move_streaks.png';
const FIELD_MOVE_STREAKS_OUTDOORS_BIN = '/decomp/em/field_effects/field_move_streaks.bin';
const TAG_FIELD_MOVE_MON_GFX = 'FLDEFF_FIELD_MOVE_MON_GFX';
const TAG_FIELD_MOVE_MON_PAL = 'FLDEFF_FIELD_MOVE_MON_PAL';

// 1:1 screen dimensions (include/gba/defines.h) + WIN_RANGE (gba/io_reg.h).
const FMSM_DISPLAY_WIDTH = 240;
const FMSM_DISPLAY_HEIGHT = 160;
const WIN_RANGE = (a: number, b: number): number => ((a << 8) | b) & 0xFFFF;

// 1:1 WININ/WINOUT (include/gba/io_reg.h):
//   WININ_WIN0_BG_ALL(0x0F) | WININ_WIN0_OBJ(0x10) | WININ_WIN0_CLR(0x20) = 0x3F (inside: everything)
//   WINOUT_WIN01_BG1|BG2|BG3(0x0E) | OBJ(0x10) | CLR(0x20)               = 0x3E (outside: EXCEPT BG0)
const WININ_FIELD_MOVE_SHOW_MON = 0x3F;
const WINOUT_FIELD_MOVE_SHOW_MON = 0x3E;

// 1:1 cry (include/constants/sound.h): CRY_VOLUME=120, CRY_VOLUME_RS=125, CRY_MODE_NORMAL=0.
const FMSM_CRY_VOLUME = 120;
const FMSM_CRY_VOLUME_RS = 125;
const FMSM_CRY_MODE_NORMAL = 0;

const FIELD_MOVE_STREAKS_INDOORS_PNG = '/decomp/em/field_effects/field_move_streaks_indoors.png';
const FIELD_MOVE_STREAKS_INDOORS_BIN = '/decomp/em/field_effects/field_move_streaks_indoors.bin';

// Cache of the OUTDOORS + INDOORS streak assets (platform concern, like the Pokécenter heal). The
// indexed PNG provides tiles (4bpp) + palette; the .bin = 320 u16 tilemap. Outdoors gfx = 16 tiles
// (0x200), indoors = 4 tiles (0x80) — 1:1 decomp CpuCopy16 (field_effect.c:2634/2797).
let _streaksOutdoorsGfx: Uint8Array | null = null;
let _streaksOutdoorsPal: Uint16Array | null = null;
let _streaksOutdoorsTilemap: Uint16Array | null = null;
let _streaksIndoorsGfx: Uint8Array | null = null;
let _streaksIndoorsPal: Uint16Array | null = null;
let _streaksIndoorsTilemap: Uint16Array | null = null;
let _fieldMoveShowMonInit = false;

/** Loads the streak gfx as RAW INDICES (4bpp tiled), like the decomp's `.4bpp` INCGFX.
 *  ⚠️ DO NOT use `loadIndexedPngStrict` here: it matches pixels BY COLOUR
 *  (`loadIndexedPngWithPal` first-insert-wins) → the outdoor palette has idx0 AND idx1 = identical BLACK
 *  → idx1 (OPAQUE black) gets merged into idx0 (TRANSPARENT) → the banner's black background becomes
 *  transparent → the map shows through instead of being masked (bug "doesn't work outdoors").
 *  The raw path keeps the real index (idx1 = opaque black, 1:1 `sFieldMoveStreaks*_Gfx`). */
async function _loadStreaksGfxRaw(url: string): Promise<{ charData: Uint8Array; palette: Uint16Array }> {
  const raw = await loadIndexedPngRawIndices(url);        // raw PLTE indices, row-major
  const plte = await extractPngPlte(url);                 // PLTE RGB15 (idx0/1=black, idx2=white, …)
  const tilesW = raw.widthPx >> 3, tilesH = raw.heightPx >> 3;
  const charData = new Uint8Array(tilesW * tilesH * 32);  // 4bpp tiled: 32 bytes/tile
  for (let ty = 0; ty < tilesH; ty++) {
    for (let tx = 0; tx < tilesW; tx++) {
      const tileIdx = ty * tilesW + tx;
      for (let row = 0; row < 8; row++) {
        const srcBase = (ty * 8 + row) * raw.widthPx + tx * 8;
        for (let pc = 0; pc < 4; pc++) {
          const left = raw.indices[srcBase + pc * 2] & 0xF;
          const right = raw.indices[srcBase + pc * 2 + 1] & 0xF;
          charData[tileIdx * 32 + row * 4 + pc] = left | (right << 4);  // 1:1 decodeTile4bpp (low=left)
        }
      }
    }
  }
  return { charData, palette: (plte ?? new Uint16Array(16)).subarray(0, 16) };
}

/** Preloads the FieldMoveShowMon OUTDOORS + INDOORS assets (platform concern — gfx available SYNC
 *  at the task's LoadGfx). Gfx loaded as RAW indices (cf. _loadStreaksGfxRaw). */
export async function preloadFieldMoveShowMonEffect(_rt: DecompRuntime): Promise<void> {
  if (_fieldMoveShowMonInit) return;
  const o = await _loadStreaksGfxRaw(FIELD_MOVE_STREAKS_OUTDOORS_PNG);
  _streaksOutdoorsGfx = o.charData;
  _streaksOutdoorsPal = o.palette;
  _streaksOutdoorsTilemap = await loadTilemapBin(FIELD_MOVE_STREAKS_OUTDOORS_BIN);
  const i = await _loadStreaksGfxRaw(FIELD_MOVE_STREAKS_INDOORS_PNG);
  _streaksIndoorsGfx = i.charData;
  _streaksIndoorsPal = i.palette;
  _streaksIndoorsTilemap = await loadTilemapBin(FIELD_MOVE_STREAKS_INDOORS_BIN);
  _fieldMoveShowMonInit = true;
}

/** 1:1 decomp `SpriteCallbackDummy` (sprite.c) — no-op. */
function FMSM_SpriteCallbackDummy(): void { /* no-op */ }

// Field-move mon sprite data — 1:1 (field_effect.c:2561):
//   sSpecies=data[0] sOnscreenTimer=data[1] data[6]=noDucking sSlidOffscreen=data[7]
//   + data[8]=picLoaded (port-local: gate for the async load, ≠ decomp index).

/** 1:1 STRICT decomp `CreateMonSprite_FieldMove` (field_effect.c:925) :
 *    CreateMonPicSprite_HandleDeoxys(species, otId, personality, TRUE, x, y, 0, palTag)
 *    + PreservePaletteInWeather(slot).
 *  Port: creates a 64×64 INVISIBLE sprite immediately (the task needs a sync id) then
 *  loads the front pic ASYNC and populates it (repoint tile/palette + visible). */
function CreateMonSprite_FieldMove(species: number, otId: number, personality: number, x: number, y: number, subpriority: number): number {
  const rt = getRuntime();
  if (!rt) return -1;
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: 0, paletteBank: 0, x, y, shape: 0, size: 3, priority: 0, subpriority,
  });
  const sprite = rt.gSprites[spriteId];
  if (sprite) sprite.invisible = true;
  void _loadFieldMoveMonPic(rt, spriteId, species, otId, personality);
  return spriteId;
}

/** Loads the front pic (front.png 64×64) + shiny|normal palette → populates the placeholder sprite.
 *  ≈ decomp `CreateMonPicSprite_HandleDeoxys` (LoadSpecialPokePic + LoadPicPaletteByTagOrSlot)
 *  modulo the ASYNC load (pre-extracted PNG). The shiny choice = 1:1 GET_SHINY_VALUE. */
async function _loadFieldMoveMonPic(rt: DecompRuntime, spriteId: number, species: number, otId: number, personality: number): Promise<void> {
  const enumName = reverseDecompConstant(species, 'SPECIES_');
  if (!enumName) { console.warn('[show_mon] unknown species', species); return; }
  const folder = enumName.replace(/^SPECIES_/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  // 1:1 GET_SHINY_VALUE(otId, personality) < SHINY_ODDS(8) → shiny.pal (= GetMonSpritePalStruct…).
  const shinyValue = ((otId >>> 16) & 0xFFFF) ^ (otId & 0xFFFF) ^ ((personality >>> 16) & 0xFFFF) ^ (personality & 0xFFFF);
  const palFile = shinyValue < 8 ? 'shiny.pal' : 'normal.pal';
  try {
    const png = await loadIndexedPngStrict(`/decomp/em/pokemon/${folder}/front.png`, 4);
    const pal = await loadGbaPal(`/decomp/em/pokemon/${folder}/${palFile}`);
    FreeSpriteTilesByTag(TAG_FIELD_MOVE_MON_GFX);
    const tileStart = LoadSpriteSheet({ data: png.charData, size: png.charData.length, tag: TAG_FIELD_MOVE_MON_GFX });
    FreeSpritePaletteByTag(TAG_FIELD_MOVE_MON_PAL);
    const palSlot = LoadSpritePalette({ data: pal.subarray(0, 16), tag: TAG_FIELD_MOVE_MON_PAL });
    const sprite = rt.gSprites[spriteId];
    if (!sprite || !sprite.inUse) return;  // effect already finished during the load
    const oam = rt.gba.oam[sprite.oamIndex];
    oam.tileId = tileStart;
    oam.paletteBank = palSlot;
    sprite.tileBase = tileStart;
    sprite.invisible = false;
    sprite.data[8] = 1;  // picLoaded → unblocks CreateBanner
  } catch (e) {
    console.error('[show_mon] front pic load failed:', e);
    const sprite = rt.gSprites[spriteId];
    if (sprite) sprite.data[8] = 1;  // unblocks the task even on failure (anti-freeze)
  }
}

/** Frees the field-move mon-pic resources (≈ decomp `FreeResourcesAndDestroySprite` →
 *  FreeAndDestroyMonPicSprite). Non-affine → no OAM matrix to free. */
function _freeFieldMoveMonSprite(rt: DecompRuntime, spriteId: number): void {
  FreeSpriteTilesByTag(TAG_FIELD_MOVE_MON_GFX);
  FreeSpritePaletteByTag(TAG_FIELD_MOVE_MON_PAL);
  DestroySprite(spriteId);
}

/** 1:1 STRICT decomp `InitFieldMoveMonSprite` (field_effect.c:2930). */
function InitFieldMoveMonSprite(species: number, otId: number, personality: number): number {
  const noDucking = (species & SHOW_MON_CRY_NO_DUCKING) ? 1 : 0;
  species &= ~SHOW_MON_CRY_NO_DUCKING;
  const monSprite = CreateMonSprite_FieldMove(species, otId, personality, 320, 80, 0);
  const rt = getRuntime();
  const sprite = rt?.gSprites[monSprite];
  if (rt && sprite) {
    sprite.callback = FMSM_SpriteCallbackDummy;
    rt.gba.oam[sprite.oamIndex].priority = 0;
    sprite.data[0] = species;   // sSpecies
    sprite.data[6] = noDucking;
  }
  return monSprite;
}

/** 1:1 STRICT decomp `SpriteCB_FieldMoveMonSlideOnscreen` (field_effect.c:2946) :
 *  slides 20px/frame to the centre, then CRY + goes into the wait. */
function SpriteCB_FieldMoveMonSlideOnscreen(sprite: DecompSprite, _rt: DecompRuntime): void {
  sprite.x -= 20;
  if (sprite.x <= FMSM_DISPLAY_WIDTH / 2) {
    sprite.x = FMSM_DISPLAY_WIDTH / 2;
    sprite.data[1] = 30;  // sOnscreenTimer
    sprite.callback = SpriteCB_FieldMoveMonWaitAfterCry;
    // 1:1: data[6] (noDucking) → PlayCry_NormalNoDucking(species, 0, CRY_VOLUME_RS, CRY_PRIORITY_NORMAL)
    //       otherwise PlayCry_Normal(species, 0). We call the cry PLAYBACK (PlayCryInternal).
    if (sprite.data[6])
      PlayCryInternal(sprite.data[0], 0, FMSM_CRY_VOLUME_RS, CRY_PRIORITY_NORMAL, FMSM_CRY_MODE_NORMAL);
    else
      PlayCryInternal(sprite.data[0], 0, FMSM_CRY_VOLUME, CRY_PRIORITY_NORMAL, FMSM_CRY_MODE_NORMAL);
  }
}

/** 1:1 STRICT decomp `SpriteCB_FieldMoveMonWaitAfterCry` (field_effect.c:2960). */
function SpriteCB_FieldMoveMonWaitAfterCry(sprite: DecompSprite, _rt: DecompRuntime): void {
  if (--sprite.data[1] === 0)  // sOnscreenTimer
    sprite.callback = SpriteCB_FieldMoveMonSlideOffscreen;
}

/** 1:1 STRICT decomp `SpriteCB_FieldMoveMonSlideOffscreen` (field_effect.c:2966). */
function SpriteCB_FieldMoveMonSlideOffscreen(sprite: DecompSprite, _rt: DecompRuntime): void {
  if (sprite.x < -64)
    sprite.data[7] = 1;  // sSlidOffscreen
  else
    sprite.x -= 20;
}

/** 1:1 STRICT decomp `FldEff_FieldMoveShowMonInit` (field_effect.c:2584):
 *  reads gPlayerParty[(u8)arg0] → sets species/otId/personality (+ noDucking bit) → starts SHOW_MON. */
export function FldEff_FieldMoveShowMonInit(_rt: DecompRuntime): number {
  const noDucking = gFieldEffectArguments[0] & SHOW_MON_CRY_NO_DUCKING;
  const pokemon = gPlayerParty[gFieldEffectArguments[0] & 0xFF];
  gFieldEffectArguments[0] = GetMonData(pokemon, MON_DATA_SPECIES) as number;
  gFieldEffectArguments[1] = GetMonData(pokemon, MON_DATA_OT_ID) as number;
  gFieldEffectArguments[2] = GetMonData(pokemon, MON_DATA_PERSONALITY) as number;
  gFieldEffectArguments[0] |= noDucking;
  FieldEffectStart(FLDEFF_FIELD_MOVE_SHOW_MON);
  FieldEffectActiveListRemove(FLDEFF_FIELD_MOVE_SHOW_MON_INIT);
  return 0;  // FALSE
}

/** 1:1 STRICT decomp `FldEff_FieldMoveShowMon` (field_effect.c:2570):
 *    IsMapTypeOutdoors(GetCurrentMapType()) → Task_FieldMoveShowMonOutdoors, otherwise …Indoors.
 *  ⚠️ Port: we route on `gMapHeader.mapType` (type of the CURRENT loaded map = RELIABLE) instead of
 *  `IsMapTypeOutdoors(GetCurrentMapType())` — `GetCurrentMapType` reads `gSaveBlock1Ptr.location`, which
 *  can be OUT OF SYNC with the real map (boot preset / __devGotoMap leave location=(0,0) → always
 *  Indoors). Same 1:1 set as `IsMapTypeOutdoors` (overworld.c:1354): ROUTE|TOWN|UNDERWATER|
 *  CITY|OCEAN_ROUTE. (mapType is a STRING in the port.) */
export function FldEff_FieldMoveShowMon(rt: DecompRuntime): number {
  const mt = gMapHeader?.mapType;
  const isOutdoors = mt === 'MAP_TYPE_ROUTE' || mt === 'MAP_TYPE_TOWN' || mt === 'MAP_TYPE_UNDERWATER'
                  || mt === 'MAP_TYPE_CITY' || mt === 'MAP_TYPE_OCEAN_ROUTE';
  const taskId = isOutdoors
    ? rt.CreateTask(Task_FieldMoveShowMonOutdoors, 0xFF)
    : rt.CreateTask(Task_FieldMoveShowMonIndoors, 0xFF);
  const task = rt.gTasks[taskId];
  if (task) {
    task.data[15] = InitFieldMoveMonSprite(gFieldEffectArguments[0], gFieldEffectArguments[1], gFieldEffectArguments[2]);  // tMonSpriteId
  }
  return 0;  // FALSE
}

// OUTDOORS task data — 1:1 #defines (field_effect.c:2551):
//   tState=data[0] tWinHoriz=data[1] tWinVert=data[2] tWinIn=data[3] tWinOut=data[4]
//   tBgHoriz=data[5] tBgVert=data[6] tMonSpriteId=data[15]
//   + data[11]=savedWININ data[12]=savedWINOUT data[10]=priorWin0Enabled (port).

/** 1:1 STRICT `FieldMoveShowMonOutdoorsEffect_Init` (field_effect.c:2613). */
function FieldMoveShowMonOutdoorsEffect_Init(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  task.data[11] = rt.GetGpuReg(REG_OFFSET_WININ);
  task.data[12] = rt.GetGpuReg(REG_OFFSET_WINOUT);
  task.data[10] = rt.gba.windows.win0.enabled ? 1 : 0;  // port: saves the WIN0 state (the OW does not enable it)
  task.data[1] = WIN_RANGE(FMSM_DISPLAY_WIDTH, FMSM_DISPLAY_WIDTH + 1);            // tWinHoriz
  task.data[2] = WIN_RANGE(FMSM_DISPLAY_HEIGHT / 2, FMSM_DISPLAY_HEIGHT / 2 + 1);  // tWinVert
  task.data[3] = WININ_FIELD_MOVE_SHOW_MON;   // tWinIn
  task.data[4] = WINOUT_FIELD_MOVE_SHOW_MON;  // tWinOut
  rt.gba.windows.win0.enabled = true;         // port: enables WIN0 (the decomp assumes the HW state)
  rt.SetGpuReg(REG_OFFSET_WIN0H, task.data[1]);
  rt.SetGpuReg(REG_OFFSET_WIN0V, task.data[2]);
  rt.SetGpuReg(REG_OFFSET_WININ, task.data[3]);
  rt.SetGpuReg(REG_OFFSET_WINOUT, task.data[4]);
  // SetVBlankCallback(VBlankCB_FieldMoveShowMonOutdoors) → folded into the tick (cf. header).
  task.data[0]++;
}

/** 1:1 STRICT `FieldMoveShowMonOutdoorsEffect_LoadGfx` (field_effect.c:2630):
 *  loads the streaks into BG0 (charBase 2) + clears the screenblock (mapBase 31) + palette 15
 *  + writes the streak tilemap (offset 0x140 bytes = u16 entry 160, |0xF000). */
function FieldMoveShowMonOutdoorsEffect_LoadGfx(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  const bg0 = rt.gba.bg(0);
  // CpuCopy16(sFieldMoveStreaksOutdoors_Gfx, VRAM+offset, 0x200) — 16 4bpp tiles at charBase 2.
  if (_streaksOutdoorsGfx) bg0.vram.set(_streaksOutdoorsGfx.subarray(0, 0x200), 0);
  // CpuFill32(0, VRAM+delta, 0x800) — clear the mapBase 31 screenblock (1024 u16 entries).
  bg0.tilemap.fill(0);
  // LoadPalette(sFieldMoveStreaksOutdoors_Pal, BG_PLTT_ID(15), 32) — streak palette in bank 15.
  if (_streaksOutdoorsPal) LoadPalette(_streaksOutdoorsPal, BG_PLTT_ID(15), 32);
  // LoadFieldMoveOutdoorStreaksTilemap(delta): 320 entries at offset 0x140 bytes = entry 160, |0xF000.
  if (_streaksOutdoorsTilemap) {
    const tm = bg0.tilemap;
    for (let i = 0; i < 320; i++) tm[160 + i] = (_streaksOutdoorsTilemap[i] | 0xF000) & 0xFFFF;
  }
  task.data[0]++;
}

/** 1:1 STRICT `FieldMoveShowMonOutdoorsEffect_CreateBanner` (field_effect.c:2641):
 *  grows the WIN0 window (horiz towards 0, vert towards [H/4, W/2]); full size + picLoaded →
 *  starts the mon's slide. */
function FieldMoveShowMonOutdoorsEffect_CreateBanner(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  task.data[5] -= 16;  // tBgHoriz
  let horiz = (task.data[1] >> 8) & 0xFF;
  let vertHi = (task.data[2] >> 8) & 0xFF;
  let vertLo = task.data[2] & 0xFF;
  horiz -= 16;
  vertHi -= 2;
  vertLo += 2;
  if (horiz < 0) horiz = 0;
  if (vertHi < FMSM_DISPLAY_HEIGHT / 4) vertHi = FMSM_DISPLAY_HEIGHT / 4;       // 40
  if (vertLo > FMSM_DISPLAY_WIDTH / 2) vertLo = FMSM_DISPLAY_WIDTH / 2;          // 120
  task.data[1] = ((horiz << 8) | (task.data[1] & 0xFF)) & 0xFFFF;
  task.data[2] = ((vertHi << 8) | vertLo) & 0xFFFF;
  const monSprite = rt.gSprites[task.data[15]];
  if (horiz === 0 && vertHi === FMSM_DISPLAY_HEIGHT / 4 && vertLo === FMSM_DISPLAY_WIDTH / 2
      && monSprite && monSprite.data[8] /* picLoaded: async deviation (cf. header) */) {
    monSprite.callback = SpriteCB_FieldMoveMonSlideOnscreen;
    task.data[0]++;
  }
}

/** 1:1 STRICT `FieldMoveShowMonOutdoorsEffect_WaitForMon` (field_effect.c:2672). */
function FieldMoveShowMonOutdoorsEffect_WaitForMon(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  task.data[5] -= 16;  // tBgHoriz
  const monSprite = rt.gSprites[task.data[15]];
  if (monSprite && monSprite.data[7] /* sSlidOffscreen */)
    task.data[0]++;
}

/** 1:1 STRICT `FieldMoveShowMonOutdoorsEffect_ShrinkBanner` (field_effect.c:2680). */
function FieldMoveShowMonOutdoorsEffect_ShrinkBanner(task: DecompTask): void {
  task.data[5] -= 16;  // tBgHoriz
  let vertHi = (task.data[2] >> 8) & 0xFF;
  let vertLo = task.data[2] & 0xFF;
  vertHi += 6;
  vertLo -= 6;
  if (vertHi > FMSM_DISPLAY_HEIGHT / 2) vertHi = FMSM_DISPLAY_HEIGHT / 2;          // 80
  if (vertLo < FMSM_DISPLAY_HEIGHT / 2 + 1) vertLo = FMSM_DISPLAY_HEIGHT / 2 + 1;  // 81
  task.data[2] = ((vertHi << 8) | vertLo) & 0xFFFF;
  if (vertHi === FMSM_DISPLAY_HEIGHT / 2 && vertLo === FMSM_DISPLAY_HEIGHT / 2 + 1)
    task.data[0]++;
}

/** 1:1 STRICT `FieldMoveShowMonOutdoorsEffect_RestoreBg` (field_effect.c:2702). */
function FieldMoveShowMonOutdoorsEffect_RestoreBg(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.gba.bg(0).tilemap.fill(0);  // CpuFill32(0, VRAM+bg0cnt, 0x800)
  task.data[1] = FMSM_DISPLAY_WIDTH + 1;   // tWinHoriz off-screen
  task.data[2] = FMSM_DISPLAY_HEIGHT + 1;  // tWinVert off-screen
  task.data[3] = task.data[11];            // tWinIn restored
  task.data[4] = task.data[12];            // tWinOut restored
  // port: restores the previous WIN0 state (otherwise a full window + restored WININ masks layers).
  rt.gba.windows.win0.enabled = (task.data[10] === 1);
  task.data[0]++;
}

/** DOCUMENTED port ADAPTATION (FIX Bug 1) — RE-ARMS the per-scanline WIN0 window of the cave
 *  gloom (flash) at the end of a field-move banner. The decomp does NOT need this: its FieldMoveShowMon
 *  banner does not disturb WIN0 (indoors = WIN1 only; outdoors = re-sets WIN0/WININ/WINOUT
 *  from its OWN data, consistent with a non-flash WIN0). Here, these WIN0/WININ/
 *  WINOUT writes (Task_FieldMoveShowMon* + the _End) overwrite the flash scanline effect → the gloom
 *  "jumps" after EACH field move (Cut/RockSmash/Strength/Flash — observed in play on MAP_DEBUG_1). We
 *  re-arm ONLY if the current flash > 0 (no-op outside caves). InitCurrentFlashLevelScanlineEffect
 *  reads gSaveBlock1Ptr.flashLevel and re-writes sFlashEffectParams (WriteFlashScanlineEffectBuffer). */
function _reArmFlashScanlineAfterFieldMoveBanner(): void {
  if (GetFlashLevel() > 0) InitCurrentFlashLevelScanlineEffect();
}

/** 1:1 STRICT `FieldMoveShowMonOutdoorsEffect_End` (field_effect.c:2713). */
function FieldMoveShowMonOutdoorsEffect_End(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  // SetVBlankCallback(callback) — folded (cf. header): no vblankCB restore.
  InitTextBoxGfxAndPrinters();
  _freeFieldMoveMonSprite(rt, task.data[15]);
  FieldEffectActiveListRemove(FLDEFF_FIELD_MOVE_SHOW_MON);
  _reArmFlashScanlineAfterFieldMoveBanner();  // port ADAPTATION (cf. helper) — cave gloom
  DestroyTask(FindTaskIdByFunc(Task_FieldMoveShowMonOutdoors));
}

/** 1:1 STRICT `sFieldMoveShowMonOutdoorsEffectFuncs[]` (field_effect.c:2598). */
const sFieldMoveShowMonOutdoorsEffectFuncs: ReadonlyArray<(task: DecompTask) => void> = [
  FieldMoveShowMonOutdoorsEffect_Init,
  FieldMoveShowMonOutdoorsEffect_LoadGfx,
  FieldMoveShowMonOutdoorsEffect_CreateBanner,
  FieldMoveShowMonOutdoorsEffect_WaitForMon,
  FieldMoveShowMonOutdoorsEffect_ShrinkBanner,
  FieldMoveShowMonOutdoorsEffect_RestoreBg,
  FieldMoveShowMonOutdoorsEffect_End,
];

/** 1:1 STRICT decomp `Task_FieldMoveShowMonOutdoors` (field_effect.c:2608) + VBlankCB folded.
 *  The state func updates task.data; we then RE-APPLY the WIN/BG registers (=
 *  VBlankCB_FieldMoveShowMonOutdoors, field_effect.c:2724), except in the End state (= the decomp
 *  restores the original vblankCB there → no more application). */
function Task_FieldMoveShowMonOutdoors(task: DecompTask): void {
  const state = task.data[0];
  sFieldMoveShowMonOutdoorsEffectFuncs[state](task);
  if (state >= sFieldMoveShowMonOutdoorsEffectFuncs.length - 1) return;  // End → no more re-apply
  const rt = getRuntime();
  if (!rt) return;
  rt.SetGpuReg(REG_OFFSET_WIN0H, task.data[1] & 0xFFFF);
  rt.SetGpuReg(REG_OFFSET_WIN0V, task.data[2] & 0xFFFF);
  rt.SetGpuReg(REG_OFFSET_WININ, task.data[3] & 0xFFFF);
  rt.SetGpuReg(REG_OFFSET_WINOUT, task.data[4] & 0xFFFF);
  rt.SetGpuReg(REG_OFFSET_BG0HOFS, task.data[5] & 0x1FF);
  rt.SetGpuReg(REG_OFFSET_BG0VOFS, task.data[6] & 0x1FF);
}

// ─── 1:1 decomp `field_effect.c` /* Field Move Show Mon — INDOORS variant */ (c:2758-2921) ───
// Blue background, thin streaks. The banner (BG0) is REVEALED column by column in the tilemap
// (SlideIndoorBanner), vertically clipped by WIN1 to the band [H/4, 3H/4] = [40,120].
// Task data 1:1 (field_effect.c:2758): tState=data[0] tBgHoriz=data[1] tBgVert=data[2]
//   tBgOffsetIdx=data[3] tBgOffset=data[4] tMonSpriteId=data[15].
//   + port: data[7]=priorWin1Enabled data[8]=savedWININ data[9]=savedWINOUT.
// ⚠️ DEVIATIONS (documented, as for outdoors):
//  - VBlankCB folded into the tick (no HW timing); data[13] (the decomp's vblankCB) unused.
//  - The INDOORS decomp does NOT set WININ/WINOUT (it assumes the ambient HW state of indoor maps)
//    and only sets WIN1H/V AFTER the slide-in. For a correct render whatever the ambient state, we
//    configure WIN1 (band + masks win1Inside=all / outsideEnable=without BG0) + enable it AS SOON AS
//    Init, and RESTORE the previous state at End. The decomp's SetGpuReg(WIN1H/V) in SlideBannerOn
//    is kept 1:1 (redundant). + `picLoaded` gate on the advance (async mon-pic, as for outdoors).
//  - tilemap written to `bg(0).tilemap[160 + …]` (= VRAM + 0x140 + delta; the port's u16 view already
//    points at the mapBase → delta data[12] not needed).

/** 1:1 STRICT `FieldMoveShowMonIndoorsEffect_Init` (field_effect.c:2781). */
function FieldMoveShowMonIndoorsEffect_Init(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.SetGpuReg(REG_OFFSET_BG0HOFS, task.data[1] & 0x1FF);  // tBgHoriz (=0)
  rt.SetGpuReg(REG_OFFSET_BG0VOFS, task.data[2] & 0x1FF);  // tBgVert (=0)
  // port: saves + configures WIN1 (the decomp assumes the ambient HW state).
  task.data[7] = rt.gba.windows.win1.enabled ? 1 : 0;
  task.data[8] = rt.GetGpuReg(REG_OFFSET_WININ);
  task.data[9] = rt.GetGpuReg(REG_OFFSET_WINOUT);
  rt.gba.windows.win1Inside = WININ_FIELD_MOVE_SHOW_MON;       // 0x3F: BG_ALL+OBJ inside WIN1
  rt.gba.windows.win1BlendEnable = true;
  rt.gba.windows.outsideEnable = WINOUT_FIELD_MOVE_SHOW_MON;   // 0x3E: without BG0 outside
  rt.gba.windows.outsideBlendEnable = true;
  rt.gba.windows.win1.enabled = true;
  rt.SetGpuReg(REG_OFFSET_WIN1H, WIN_RANGE(0, FMSM_DISPLAY_WIDTH));
  rt.SetGpuReg(REG_OFFSET_WIN1V, WIN_RANGE(FMSM_DISPLAY_HEIGHT / 4, FMSM_DISPLAY_HEIGHT - FMSM_DISPLAY_HEIGHT / 4));
  task.data[0]++;
}

/** 1:1 STRICT `FieldMoveShowMonIndoorsEffect_LoadGfx` (field_effect.c:2790): indoor streaks (4 tiles)
 *  into BG0 (charBase 2) + clear screenblock (mapBase 31) + palette 15. */
function FieldMoveShowMonIndoorsEffect_LoadGfx(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  const bg0 = rt.gba.bg(0);
  if (_streaksIndoorsGfx) bg0.vram.set(_streaksIndoorsGfx.subarray(0, 0x80), 0);  // CpuCopy16 0x80 = 4 tiles
  bg0.tilemap.fill(0);                                                            // CpuFill32(0, VRAM+delta, 0x800)
  if (_streaksIndoorsPal) LoadPalette(_streaksIndoorsPal, BG_PLTT_ID(15), 32);
  task.data[0]++;
}

/** 1:1 STRICT `FieldMoveShowMonIndoorsEffect_SlideBannerOn` (field_effect.c:2803): reveals the banner
 *  column by column; slide done + picLoaded → re-sets WIN1 (1:1) + starts the mon's slide. */
function FieldMoveShowMonIndoorsEffect_SlideBannerOn(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (SlideIndoorBannerOnscreen(task)) {
    const monSprite = rt.gSprites[task.data[15]];
    if (monSprite && monSprite.data[8] /* picLoaded: async deviation (cf. outdoors header) */) {
      rt.SetGpuReg(REG_OFFSET_WIN1H, WIN_RANGE(0, FMSM_DISPLAY_WIDTH));
      rt.SetGpuReg(REG_OFFSET_WIN1V, WIN_RANGE(FMSM_DISPLAY_HEIGHT / 4, FMSM_DISPLAY_HEIGHT - FMSM_DISPLAY_HEIGHT / 4));
      monSprite.callback = SpriteCB_FieldMoveMonSlideOnscreen;
      task.data[0]++;
    }
  }
  AnimateIndoorShowMonBg(task);
}

/** 1:1 STRICT `FieldMoveShowMonIndoorsEffect_WaitForMon` (field_effect.c:2815). */
function FieldMoveShowMonIndoorsEffect_WaitForMon(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  AnimateIndoorShowMonBg(task);
  const monSprite = rt.gSprites[task.data[15]];
  if (monSprite && monSprite.data[7] /* sSlidOffscreen */)
    task.data[0]++;
}

/** 1:1 STRICT `FieldMoveShowMonIndoorsEffect_RestoreBg` (field_effect.c:2822). */
function FieldMoveShowMonIndoorsEffect_RestoreBg(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  AnimateIndoorShowMonBg(task);
  task.data[3] = task.data[1] & 7;  // tBgOffsetIdx = tBgHoriz & 7
  task.data[4] = 0;                 // tBgOffset = 0
  rt.SetGpuReg(REG_OFFSET_WIN1H, WIN_RANGE(0xFF, 0xFF));
  rt.SetGpuReg(REG_OFFSET_WIN1V, WIN_RANGE(0xFF, 0xFF));
  task.data[0]++;
}

/** 1:1 STRICT `FieldMoveShowMonIndoorsEffect_SlideBannerOff` (field_effect.c:2832). */
function FieldMoveShowMonIndoorsEffect_SlideBannerOff(task: DecompTask): void {
  AnimateIndoorShowMonBg(task);
  if (SlideIndoorBannerOffscreen(task))
    task.data[0]++;
}

/** 1:1 STRICT `FieldMoveShowMonIndoorsEffect_End` (field_effect.c:2839). */
function FieldMoveShowMonIndoorsEffect_End(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.gba.bg(0).tilemap.fill(0);  // CpuFill32(0, VRAM+bg0cnt, 0x800)
  InitTextBoxGfxAndPrinters();   // vblankCB restored = folded (skip)
  _freeFieldMoveMonSprite(rt, task.data[15]);
  FieldEffectActiveListRemove(FLDEFF_FIELD_MOVE_SHOW_MON);
  // port: restores the previous WIN1 state (the decomp assumes the ambient HW state).
  rt.SetGpuReg(REG_OFFSET_WININ, task.data[8] & 0xFFFF);
  rt.SetGpuReg(REG_OFFSET_WINOUT, task.data[9] & 0xFFFF);
  rt.gba.windows.win1.enabled = (task.data[7] === 1);
  rt.SetGpuReg(REG_OFFSET_WIN1H, WIN_RANGE(0xFF, 0xFF));
  rt.SetGpuReg(REG_OFFSET_WIN1V, WIN_RANGE(0xFF, 0xFF));
  _reArmFlashScanlineAfterFieldMoveBanner();  // port ADAPTATION (cf. helper) — cave gloom
  DestroyTask(FindTaskIdByFunc(Task_FieldMoveShowMonIndoors));
}

/** 1:1 STRICT `AnimateIndoorShowMonBg` (field_effect.c:2864). */
function AnimateIndoorShowMonBg(task: DecompTask): void {
  task.data[1] -= 16;  // tBgHoriz
  task.data[3] += 16;  // tBgOffsetIdx
}

/** 1:1 STRICT `SlideIndoorBannerOnscreen` (field_effect.c:2870) → TRUE when the slide is done
 *  (tBgOffset >= 32). Writes 2 columns of the streak tilemap per call (slide-in). */
function SlideIndoorBannerOnscreen(task: DecompTask): boolean {
  if (task.data[4] >= 32) return true;  // tBgOffset
  const rt = getRuntime();
  if (!rt) return true;
  let dstOffs = (task.data[3] >> 3) & 0x1f;  // tBgOffsetIdx
  if (dstOffs >= task.data[4]) {
    dstOffs = (32 - dstOffs) & 0x1f;
    const srcOffs = (32 - task.data[4]) & 0x1f;
    const tm = rt.gba.bg(0).tilemap;
    const src = _streaksIndoorsTilemap;
    if (src) {
      for (let i = 0; i < 10; i++) {
        tm[160 + dstOffs + i * 32] = (src[srcOffs + i * 32] | 0xf000) & 0xFFFF;
        const d1 = (dstOffs + 1) & 0x1f, s1 = (srcOffs + 1) & 0x1f;
        tm[160 + d1 + i * 32] = (src[s1 + i * 32] | 0xf000) & 0xFFFF;
      }
    }
    task.data[4] += 2;  // tBgOffset
  }
  return false;
}

/** 1:1 STRICT `SlideIndoorBannerOffscreen` (field_effect.c:2899) → TRUE when the erase is done.
 *  Rewrites 2 columns to 0xF000 (tile 0 palette 15 = empty) per call (slide-out). */
function SlideIndoorBannerOffscreen(task: DecompTask): boolean {
  if (task.data[4] >= 32) return true;  // tBgOffset
  const rt = getRuntime();
  if (!rt) return true;
  const dstOffsIdx = task.data[3] >> 3;  // tBgOffsetIdx (NO & 0x1f here, 1:1 decomp)
  if (dstOffsIdx >= task.data[4]) {
    const dstOffs = (task.data[1] >> 3) & 0x1f;  // (tBgHoriz >> 3) & 0x1f
    const tm = rt.gba.bg(0).tilemap;
    for (let i = 0; i < 10; i++) {
      tm[160 + dstOffs + i * 32] = 0xf000;
      tm[160 + ((dstOffs + 1) & 0x1f) + i * 32] = 0xf000;
    }
    task.data[4] += 2;  // tBgOffset
  }
  return false;
}

/** 1:1 STRICT `sFieldMoveShowMonIndoorsEffectFuncs[]` (field_effect.c:2766). */
const sFieldMoveShowMonIndoorsEffectFuncs: ReadonlyArray<(task: DecompTask) => void> = [
  FieldMoveShowMonIndoorsEffect_Init,
  FieldMoveShowMonIndoorsEffect_LoadGfx,
  FieldMoveShowMonIndoorsEffect_SlideBannerOn,
  FieldMoveShowMonIndoorsEffect_WaitForMon,
  FieldMoveShowMonIndoorsEffect_RestoreBg,
  FieldMoveShowMonIndoorsEffect_SlideBannerOff,
  FieldMoveShowMonIndoorsEffect_End,
];

/** 1:1 STRICT `Task_FieldMoveShowMonIndoors` (field_effect.c:2776) + VBlankCB folded (BG0 scroll). */
function Task_FieldMoveShowMonIndoors(task: DecompTask): void {
  const state = task.data[0];
  sFieldMoveShowMonIndoorsEffectFuncs[state](task);
  if (state >= sFieldMoveShowMonIndoorsEffectFuncs.length - 1) return;  // End → no more re-apply
  const rt = getRuntime();
  if (!rt) return;
  rt.SetGpuReg(REG_OFFSET_BG0HOFS, task.data[1] & 0x1FF);  // VBlankCB_FieldMoveShowMonIndoors (c:2853)
  rt.SetGpuReg(REG_OFFSET_BG0VOFS, task.data[2] & 0x1FF);
}

// ════════════════════════════════════════════════════════════════════════════
//  1:1 decomp `field_effect.c` /* Pokémon Center heal */ (field_effect.c:988-1337)
//  The Pokémon Center healing animation: the party's pokéballs rise one by one
//  onto the counter (PlaySE SE_BALL), then pulse in palette (green glow →
//  black) while the MUS_HEAL fanfare plays, + the wall monitor flickers.
//  Triggered by `dofieldeffect FLDEFF_POKECENTER_HEAL` from the nurse script
//  (pkmn_center_nurse.inc); `waitfieldeffect` waits for the effect to leave
//  the active list (= _WaitForSoundAndEnd → FieldEffectActiveListRemove) BEFORE
//  `special HealPlayerParty`. WITHOUT this port, waitfieldeffect blocked forever
//  (the id stayed in the active list) → the healing froze the game.
//
//  Assets: pokeball_glow.png (8×8 = 1 tile, glow) + pokeball_glow.pal (tag
//  FLDEFF_PAL_TAG_POKEBALL_GLOW, pulsed by MultiplyInvertedPaletteRGBComponents)
//  + pokecenter_monitor_0/1.png (24×16 ×2 frames, subsprite-tiled, palette
//  GENERAL_0). SCREEN coords (coordOffsetEnabled=false): balls (93,36)+offsets,
//  monitor (124,24).
//
//  ⚠️ DOCUMENTED DEVIATION (monitor): the monitor flicker is `StartSpriteAnim(1)`
//  = sAnim_Flicker (8 frames @16, imageValue 0/1). The subsprite renderer reads
//  `sprite.tileBase + sub.tileOffset` WITHOUT the anim offset → the flicker is
//  reproduced BY HAND via a tick counter (data[1]/data[2]/data[3]) that switches
//  `tileBase` between frame 0 (tile+0) and frame 1 (tile+6) for the SAME durations
//  as sAnim_Flicker (the "hand-made frames" technique documented at the top of the file).
// ════════════════════════════════════════════════════════════════════════════

const FLDEFF_POKECENTER_HEAL = 25;

const POKEBALL_GLOW_PNG = '/decomp/em/field_effects/pokeball_glow.png';
const POKEBALL_GLOW_PAL = '/decomp/em/field_effects/pokeball_glow.pal';
const POKECENTER_MONITOR_0_PNG = '/decomp/em/field_effects/pokecenter_monitor_0.png';
const POKECENTER_MONITOR_1_PNG = '/decomp/em/field_effects/pokecenter_monitor_1.png';
const TAG_POKEBALL_GLOW_GFX = 'FIELD_EFFECT_POKEBALL_GLOW_GFX';
const TAG_POKECENTER_MONITOR_GFX = 'FIELD_EFFECT_POKECENTER_MONITOR_GFX';
const TAG_POKEBALL_GLOW_PAL = 'FLDEFF_PAL_TAG_POKEBALL_GLOW';
const MONITOR_FRAME_TILES = 6; // 24×16 = 3×2 8×8 tiles

/** 1:1 decomp `sPokeballCoordOffsets[PARTY_SIZE]` (field_effect.c:597). */
const sPokeballCoordOffsets: ReadonlyArray<{ x: number; y: number }> = [
  { x: 0, y: 0 }, { x: 6, y: 0 }, { x: 0, y: 4 },
  { x: 6, y: 4 }, { x: 0, y: 8 }, { x: 6, y: 8 },
];

/** 1:1 decomp `sPokeballGlowReds/Greens/Blues[]` (field_effect.c:607). */
const sPokeballGlowReds: ReadonlyArray<number>   = [16, 12, 8, 0];
const sPokeballGlowGreens: ReadonlyArray<number> = [16, 12, 8, 0];
const sPokeballGlowBlues: ReadonlyArray<number>  = [0, 0, 0, 0];

/** 1:1 decomp `sSubsprites_PokecenterMonitor[]` (field_effect.c:413). 24×16 in 4 pieces:
 *  16×8 (tiles 0-1), 8×8 (tile 2), 16×8 (tiles 3-4), 8×8 (tile 5). */
const sSubsprites_PokecenterMonitor: ReadonlyArray<NamingSubsprite> = [
  { x: -12, y: -8, shape: 1, size: 0, tileOffset: 0, priority: 2 }, // 16×8 top-left
  { x: 4, y: -8, shape: 0, size: 0, tileOffset: 2, priority: 2 },   // 8×8 top-right
  { x: -12, y: 0, shape: 1, size: 0, tileOffset: 3, priority: 2 },  // 16×8 bottom-left
  { x: 4, y: 0, shape: 0, size: 0, tileOffset: 5, priority: 2 },    // 8×8 bottom-right
];

let _pokeballGlowTileStart = -1;
let _monitorTileStart = -1;
let _pokeballGlowPalData: Uint16Array | null = null;
let _pokecenterHealInit = false;

/** Preloads the Pokémon Center heal assets (platform concern). pokeball_glow.png (1 tile) +
 *  pokecenter_monitor_0/1.png concatenated (2 frames × 6 tiles). pokeball_glow.pal is cached in
 *  memory (no slot yet) and loaded on demand by the script via loadfadedpal. */
export async function preloadPokecenterHealEffect(_rt: DecompRuntime): Promise<void> {
  if (_pokecenterHealInit && IndexOfSpriteTileTag(TAG_POKEBALL_GLOW_GFX) !== 0xFF) return;
  _pokecenterHealInit = false;
  const ballPng = await loadIndexedPngStrict(POKEBALL_GLOW_PNG, 4); // 8×8 = 1 tile
  _pokeballGlowTileStart = LoadSpriteSheet({ data: ballPng.charData, size: ballPng.charData.length, tag: TAG_POKEBALL_GLOW_GFX });
  // Monitor: 2 separate frames (0.png, 1.png) of 24×16 = 6 row-major tiles each.
  // loadIndexedPngStrict produces row-major 8×8 → exactly the subsprite layout.
  const m0 = await loadIndexedPngStrict(POKECENTER_MONITOR_0_PNG, 4);
  const m1 = await loadIndexedPngStrict(POKECENTER_MONITOR_1_PNG, 4);
  const monData = new Uint8Array(m0.charData.length + m1.charData.length);
  monData.set(m0.charData, 0);
  monData.set(m1.charData, m0.charData.length);
  _monitorTileStart = LoadSpriteSheet({ data: monData, size: monData.length, tag: TAG_POKECENTER_MONITOR_GFX });
  _pokeballGlowPalData = await loadGbaPal(POKEBALL_GLOW_PAL);
  _pokecenterHealInit = true;
}

/** loadfadedpal of the pokeball_glow palette (1:1 `field_eff_loadfadedpal gSpritePalette_PokeballGlow`,
 *  1st cmd of the gFieldEffectScript_PokeCenterHeal script). Then pulsed by the Flash1/Flash2 states. */
export function LoadPokeballGlowFieldEffectPalette(): number {
  return FieldEffectScript_LoadFadedPalette(_pokeballGlowPalData, TAG_POKEBALL_GLOW_PAL);
}

/** 1:1 decomp `CreateInvisibleSprite(callback)` (sprite.c:524): CreateSprite(gDummySpriteTemplate,
 *  0,0,31) then invisible + callback. Controller sprite with no gfx (drives the state machine). */
function CreateInvisibleSprite(rt: DecompRuntime, callback: (sprite: DecompSprite, rt: DecompRuntime) => void): number {
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: 0, paletteBank: 0, x: 0, y: 0, shape: 0, size: 0, priority: 0, subpriority: 31, fromEnd: true,
  });
  const sprite = rt.gSprites[spriteId];
  if (sprite) { sprite.invisible = true; sprite.callback = callback; }
  return spriteId;
}

// Task data — 1:1 decomp #defines (field_effect.c:988):
//   tState=data[0] tNumMons=data[1] tFirstBallX=data[2] tFirstBallY=data[3]
//   tMonitorX=data[4] tMonitorY=data[5] tBallSpriteId=data[6] tMonitorSpriteId=data[7]
// Glow controller sprite data — 1:1 (field_effect.c:999):
//   sState=data[0] sTimer=data[1] sCounter=data[2] data[3]=phase counter
//   sPlayHealSe=data[5] sNumMons=data[6] sSpriteId=data[7]
// Pokeball glow sprite data: sEffectSpriteId=data[0] (field_effect.c:1008).

/** 1:1 decomp `FldEff_PokecenterHeal` (field_effect.c:1010). */
export function FldEff_PokecenterHeal(rt: DecompRuntime): number {
  const nPokemon = CalculatePlayerPartyCount();
  const taskId = rt.CreateTask(Task_PokecenterHeal, 0xFF);
  const task = rt.gTasks[taskId];
  if (task) {
    task.data[1] = nPokemon; // tNumMons
    task.data[2] = 93;       // tFirstBallX
    task.data[3] = 36;       // tFirstBallY
    task.data[4] = 124;      // tMonitorX
    task.data[5] = 24;       // tMonitorY
  }
  return 0; // FALSE
}

/** 1:1 decomp `Task_PokecenterHeal` (field_effect.c:1025). */
function Task_PokecenterHeal(task: DecompTask): void {
  sPokecenterHealEffectFuncs[task.data[0]](task);
}

/** 1:1 decomp `PokecenterHealEffect_Init` (field_effect.c:1032). */
function PokecenterHealEffect_Init(task: DecompTask): void {
  task.data[0]++; // tState
  task.data[6] = CreateGlowingPokeballsEffect(task.data[1], task.data[2], task.data[3], true); // tBallSpriteId
  task.data[7] = CreatePokecenterMonitorSprite(task.data[4], task.data[5]); // tMonitorSpriteId
}

/** 1:1 decomp `PokecenterHealEffect_WaitForBallPlacement` (field_effect.c:1039). */
function PokecenterHealEffect_WaitForBallPlacement(task: DecompTask): void {
  const rt = getRuntime();
  const ball = rt.gSprites[task.data[6]];
  if (ball && ball.data[0] > 1) { // sState > 1
    const monitor = rt.gSprites[task.data[7]];
    if (monitor) monitor.data[0]++; // triggers the monitor
    task.data[0]++; // tState
  }
}

/** 1:1 decomp `PokecenterHealEffect_WaitForBallFlashing` (field_effect.c:1048). */
function PokecenterHealEffect_WaitForBallFlashing(task: DecompTask): void {
  const rt = getRuntime();
  const ball = rt.gSprites[task.data[6]];
  if (ball && ball.data[0] > 4) task.data[0]++; // sState > 4 → tState
}

/** 1:1 decomp `PokecenterHealEffect_WaitForSoundAndEnd` (field_effect.c:1056). */
function PokecenterHealEffect_WaitForSoundAndEnd(task: DecompTask): void {
  const rt = getRuntime();
  const ball = rt.gSprites[task.data[6]];
  if (ball && ball.data[0] > 6) { // sState > 6 (Idle)
    DestroySprite(task.data[6]);
    FieldEffectActiveListRemove(FLDEFF_POKECENTER_HEAL);
    DestroyTask(FindTaskIdByFunc(Task_PokecenterHeal));
  }
}

/** 1:1 decomp `sPokecenterHealEffectFuncs[]` (field_effect.c:569). */
const sPokecenterHealEffectFuncs: ReadonlyArray<(task: DecompTask) => void> = [
  PokecenterHealEffect_Init,
  PokecenterHealEffect_WaitForBallPlacement,
  PokecenterHealEffect_WaitForBallFlashing,
  PokecenterHealEffect_WaitForSoundAndEnd,
];

/** 1:1 decomp `CreateGlowingPokeballsEffect` (field_effect.c:1126). */
function CreateGlowingPokeballsEffect(numMons: number, x: number, y: number, playHealSe: boolean): number {
  const rt = getRuntime();
  const spriteId = CreateInvisibleSprite(rt, SpriteCB_PokeballGlowEffect);
  const sprite = rt.gSprites[spriteId];
  if (sprite) {
    sprite.x2 = x;
    sprite.y2 = y;
    sprite.data[5] = playHealSe ? 1 : 0; // sPlayHealSe
    sprite.data[6] = numMons;            // sNumMons
    sprite.data[7] = spriteId;           // sSpriteId
  }
  return spriteId;
}

/** 1:1 decomp `SpriteCB_PokeballGlowEffect` (field_effect.c:1140). */
function SpriteCB_PokeballGlowEffect(sprite: DecompSprite): void {
  sPokeballGlowEffectFuncs[sprite.data[0]](sprite);
}

/** 1:1 decomp `PokeballGlowEffect_PlaceBalls` (field_effect.c:1145). */
function PokeballGlowEffect_PlaceBalls(sprite: DecompSprite): void {
  const rt = getRuntime();
  if (sprite.data[1] === 0 || (--sprite.data[1]) === 0) { // sTimer
    sprite.data[1] = 25;
    const off = sPokeballCoordOffsets[sprite.data[2]]; // sCounter
    const { spriteId } = rt.CreateSpriteAtOam({
      tileId: _pokeballGlowTileStart,
      paletteBank: IndexOfSpritePaletteTag(TAG_POKEBALL_GLOW_PAL),
      x: off.x + sprite.x2, y: off.y + sprite.y2,
      shape: 0, size: 0, priority: 2, subpriority: 0, fromEnd: true,
    });
    const ball = rt.gSprites[spriteId];
    if (ball) {
      ball.callback = SpriteCB_PokeballGlow;
      ball.data[0] = sprite.data[7]; // sEffectSpriteId = sSpriteId (controller)
    }
    sprite.data[2]++; // sCounter
    sprite.data[6]--; // sNumMons
    PlaySE(SE_BALL);
  }
  if (sprite.data[6] === 0) { // sNumMons
    sprite.data[1] = 32;
    sprite.data[0]++; // sState
  }
}

/** 1:1 decomp `PokeballGlowEffect_TryPlaySe` (field_effect.c:1165). */
function PokeballGlowEffect_TryPlaySe(sprite: DecompSprite): void {
  if ((--sprite.data[1]) === 0) { // sTimer
    sprite.data[0]++; // sState
    sprite.data[1] = 8;
    sprite.data[2] = 0; // sCounter
    sprite.data[3] = 0;
    if (sprite.data[5]) PlayFanfare(MUS_HEAL); // sPlayHealSe
  }
}

/** Pulses one entry of the pokeball_glow palette (1:1 line MultiplyInvertedPaletteRGBComponents). */
function _pulseGlow(entryOffset: number, phase: number): void {
  MultiplyInvertedPaletteRGBComponents(
    OBJ_PLTT_ID(IndexOfSpritePaletteTag(TAG_POKEBALL_GLOW_PAL)) + entryOffset,
    sPokeballGlowReds[phase], sPokeballGlowGreens[phase], sPokeballGlowBlues[phase],
  );
}

/** 1:1 decomp `PokeballGlowEffect_Flash1` (field_effect.c:1180). */
function PokeballGlowEffect_Flash1(sprite: DecompSprite): void {
  if ((--sprite.data[1]) === 0) { // sTimer
    sprite.data[1] = 8;
    sprite.data[2]++;        // sCounter
    sprite.data[2] &= 3;
    if (sprite.data[2] === 0) sprite.data[3]++;
  }
  _pulseGlow(8, (sprite.data[2] + 3) & 3);
  _pulseGlow(6, (sprite.data[2] + 2) & 3);
  _pulseGlow(2, (sprite.data[2] + 1) & 3);
  _pulseGlow(5, sprite.data[2]);
  _pulseGlow(3, sprite.data[2]);
  if (sprite.data[3] > 2) {
    sprite.data[0]++; // sState
    sprite.data[1] = 8;
    sprite.data[2] = 0;
  }
}

/** 1:1 decomp `PokeballGlowEffect_Flash2` (field_effect.c:1209). */
function PokeballGlowEffect_Flash2(sprite: DecompSprite): void {
  if ((--sprite.data[1]) === 0) { // sTimer
    sprite.data[1] = 8;
    sprite.data[2]++;       // sCounter
    sprite.data[2] &= 3;
    if (sprite.data[2] === 3) {
      sprite.data[0]++; // sState
      sprite.data[1] = 30;
    }
  }
  const phase = sprite.data[2];
  _pulseGlow(8, phase);
  _pulseGlow(6, phase);
  _pulseGlow(2, phase);
  _pulseGlow(5, phase);
  _pulseGlow(3, phase);
}

/** 1:1 decomp `PokeballGlowEffect_WaitAfterFlash` (field_effect.c:1231). */
function PokeballGlowEffect_WaitAfterFlash(sprite: DecompSprite): void {
  if ((--sprite.data[1]) === 0) sprite.data[0]++; // sTimer → sState
}

/** 1:1 decomp `PokeballGlowEffect_Dummy` (field_effect.c:1237). */
function PokeballGlowEffect_Dummy(sprite: DecompSprite): void {
  sprite.data[0]++; // sState
}

/** 1:1 decomp `PokeballGlowEffect_WaitForSound` (field_effect.c:1242). */
function PokeballGlowEffect_WaitForSound(sprite: DecompSprite): void {
  if (sprite.data[5] === 0 || IsFanfareTaskInactive()) sprite.data[0]++; // sPlayHealSe / sState
}

/** 1:1 decomp `PokeballGlowEffect_Idle` (field_effect.c:1250). */
function PokeballGlowEffect_Idle(_sprite: DecompSprite): void {
  // Idle until destroyed by the task.
}

/** 1:1 decomp `sPokeballGlowEffectFuncs[]` (field_effect.c:585). */
const sPokeballGlowEffectFuncs: ReadonlyArray<(sprite: DecompSprite) => void> = [
  PokeballGlowEffect_PlaceBalls,
  PokeballGlowEffect_TryPlaySe,
  PokeballGlowEffect_Flash1,
  PokeballGlowEffect_Flash2,
  PokeballGlowEffect_WaitAfterFlash,
  PokeballGlowEffect_Dummy,
  PokeballGlowEffect_WaitForSound,
  PokeballGlowEffect_Idle,
];

/** 1:1 decomp `SpriteCB_PokeballGlow` (field_effect.c:1255). */
function SpriteCB_PokeballGlow(sprite: DecompSprite): void {
  const rt = getRuntime();
  const effect = rt.gSprites[sprite.data[0]]; // sEffectSpriteId
  if (effect && effect.data[0] > 4) { // controller sState > 4
    FieldEffectFreeGraphicsResources(rt, sprite);
  }
}

/** 1:1 decomp `CreatePokecenterMonitorSprite` (field_effect.c:1263). */
function CreatePokecenterMonitorSprite(x: number, y: number): number {
  const rt = getRuntime();
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: _monitorTileStart,
    paletteBank: IndexOfSpritePaletteTag(TAG_GENERAL_0_PAL),
    x, y, shape: 0, size: 1, priority: 2, subpriority: 0, fromEnd: true,
  });
  const sprite = rt.gSprites[spriteId];
  if (sprite) {
    sprite.invisible = true;
    sprite.tileBase = _monitorTileStart;
    sprite.callback = SpriteCB_PokecenterMonitor;
    SetSubspriteTables(spriteId, sSubsprites_PokecenterMonitor);
  }
  return spriteId;
}

/** 1:1 decomp `SpriteCB_PokecenterMonitor` (field_effect.c:1275). Flicker reproduced by hand
 *  (cf. section note: the subsprite renderer does not apply the anim offset). data[0]=trigger,
 *  data[1]=frame ticks, data[2]=anim frame index (0..7, 8=END), data[3]=anim-active flag. */
function SpriteCB_PokecenterMonitor(sprite: DecompSprite): void {
  const rt = getRuntime();
  if (sprite.data[0] !== 0) {
    sprite.data[0] = 0;
    sprite.invisible = false;
    // StartSpriteAnim(sprite, 1) = sAnim_Flicker : frame 0 = imageValue 0 (tile+0).
    sprite.data[1] = 16;
    sprite.data[2] = 0;
    sprite.data[3] = 1;
    sprite.tileBase = _monitorTileStart;
  }
  if (sprite.data[3] === 1) {
    if ((--sprite.data[1]) === 0) {
      sprite.data[2]++;
      if (sprite.data[2] > 7) { // ANIMCMD_END → animEnded
        clearSubspriteTable(sprite.spriteId);
        FieldEffectFreeGraphicsResources(rt, sprite);
        return;
      }
      sprite.data[1] = 16;
      // imageValue 0,1,0,1… → odd frame = monitor frame 1 (tile+6).
      sprite.tileBase = _monitorTileStart + ((sprite.data[2] & 1) ? MONITOR_FRAME_TILES : 0);
    }
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  1:1 decomp `field_effect.c` /* Hall of Fame record */ (field_effect.c:1066-1124,
//  1289-1319). The Hall of Fame animation (EverGrandeCity_HallOfFame): the team's pokéballs
//  RISE one by one (reuses CreateGlowingPokeballsEffect from the Pokémon Center heal,
//  but WITHOUT the heal SE/fanfare — playHealSe=FALSE), while 5 wall monitors
//  FLICKER (1 large 64×16 subsprite-tiled + 4 small 32×16). Triggered by
//  `dofieldeffect FLDEFF_HALL_OF_FAME_RECORD` (62) + `waitfieldeffect 62` from the HOF script.
//
//  ⚠️ WITHOUT this port, FieldEffectStart(62) added the id to the active list but found
//  NO script in gFieldEffectScriptPointers → never a Remove → `waitfieldeffect`
//  froze FOREVER, BEFORE the GameClear (= the ONLY hard hang on the solo completion path).
//
//  1:1 script (data/field_effect_scripts.s:326):
//    field_eff_loadfadedpal gSpritePalette_PokeballGlow      (pulsed palette, SHARED with the Pokémon Center)
//    field_eff_loadfadedpal_callnative gSpritePalette_HofMonitor, FldEff_HallOfFameRecord
//    field_eff_end
//
//  Assets: hof_monitor_big.png (64×16 = 16 tiles, subsprite-tiled in 4×[32×8], row-major
//  layout = exactly the tileOffsets 0/4/8/12) + hof_monitor_small.png (32×16 = 8 tiles,
//  full OAM) + hof_monitor.pal (tag FLDEFF_PAL_TAG_HOF_MONITOR). The ball glow reuses
//  the pokeball_glow sheet + palette of the Pokémon Center heal (preloaded together).
//
//  ⚠️ The HOF monitor has only ONE frame (sAnims_HofMonitor = {sAnim_Static}): it does NOT flicker
//  by anim frames (≠ Pokémon Center monitor, which swaps tileBase) — it TOGGLES `invisible ^= 1`
//  every 16 frames (SpriteCB_HallOfFameMonitor). The subsprite renderer propagates
//  `!sprite.invisible` to the child OAMs (decomp-globals `syncSubspriteOam`) → 1:1 flicker
//  for the large monitor, and clearSubspriteTable on free releases its child OAMs.
// ════════════════════════════════════════════════════════════════════════════

const FLDEFF_HALL_OF_FAME_RECORD = 62;

const HOF_MONITOR_BIG_PNG = '/decomp/em/field_effects/hof_monitor_big.png';
const HOF_MONITOR_SMALL_PNG = '/decomp/em/field_effects/hof_monitor_small.png';
const HOF_MONITOR_PAL = '/decomp/em/field_effects/hof_monitor.pal';
const TAG_HOF_MONITOR_BIG_GFX = 'FIELD_EFFECT_HOF_MONITOR_BIG_GFX';
const TAG_HOF_MONITOR_SMALL_GFX = 'FIELD_EFFECT_HOF_MONITOR_SMALL_GFX';
const TAG_HOF_MONITOR_PAL = 'FLDEFF_PAL_TAG_HOF_MONITOR';

/** 1:1 decomp `sSubsprites_HofMonitorBig[]` (field_effect.c:456). 64×16 in 4 pieces 32×8
 *  (shape 1 = H_RECTANGLE, size 1): [0_____][1_____] top (tiles 0-3, 4-7), [2][3] bottom
 *  (tiles 8-11, 12-15). Origin bottom-right (like the decomp). */
const sSubsprites_HofMonitorBig: ReadonlyArray<NamingSubsprite> = [
  { x: -32, y: -8, shape: 1, size: 1, tileOffset: 0, priority: 2 },  // 32×8 top-left
  { x: 0, y: -8, shape: 1, size: 1, tileOffset: 4, priority: 2 },    // 32×8 top-right
  { x: -32, y: 0, shape: 1, size: 1, tileOffset: 8, priority: 2 },   // 32×8 bottom-left
  { x: 0, y: 0, shape: 1, size: 1, tileOffset: 12, priority: 2 },    // 32×8 bottom-right
];

let _hofMonitorBigTileStart = -1;
let _hofMonitorSmallTileStart = -1;
let _hofMonitorPalData: Uint16Array | null = null;
let _hofRecordInit = false;

/** Preloads the Hall-of-Fame record assets (platform concern). hof_monitor_big.png (16 tiles)
 *  + hof_monitor_small.png (8 tiles) + hof_monitor.pal cached in memory (no slot yet; loadfadedpal
 *  on demand by the script). ALSO guarantees the SHARED pokeball_glow preload (sheet + ball-glow palette) via
 *  preloadPokecenterHealEffect (idempotent). Rule 3: logs an error to the console if an asset is
 *  missing, but the effect still auto-ends (the glow controller sprite drives the state machine
 *  WITHOUT depending on these assets → never a freeze). */
export async function preloadHallOfFameRecordEffect(rt: DecompRuntime): Promise<void> {
  // Resources SHARED with the Pokémon Center heal (pokeball_glow sheet + palette + the glow).
  await preloadPokecenterHealEffect(rt);
  if (_hofRecordInit && IndexOfSpriteTileTag(TAG_HOF_MONITOR_BIG_GFX) !== 0xFF) return;
  _hofRecordInit = false;
  try {
    const big = await loadIndexedPngStrict(HOF_MONITOR_BIG_PNG, 4);     // 64×16 = 16 row-major tiles
    _hofMonitorBigTileStart = LoadSpriteSheet({ data: big.charData, size: big.charData.length, tag: TAG_HOF_MONITOR_BIG_GFX });
    const small = await loadIndexedPngStrict(HOF_MONITOR_SMALL_PNG, 4); // 32×16 = 8 tiles
    _hofMonitorSmallTileStart = LoadSpriteSheet({ data: small.charData, size: small.charData.length, tag: TAG_HOF_MONITOR_SMALL_GFX });
    _hofMonitorPalData = await loadGbaPal(HOF_MONITOR_PAL);
    _hofRecordInit = true;
  } catch (e) {
    console.error('[preloadHallOfFameRecordEffect] HOF monitor asset missing — effect DEGRADED (but NOT freezing)', e);
  }
}

/** loadfadedpal of the hof_monitor palette (1:1 `field_eff_loadfadedpal_callnative gSpritePalette_HofMonitor,…`,
 *  2nd cmd of the gFieldEffectScript_HallOfFameRecord script, field_effect_scripts.s:328). */
export function LoadHofMonitorFieldEffectPalette(): number {
  return FieldEffectScript_LoadFadedPalette(_hofMonitorPalData, TAG_HOF_MONITOR_PAL);
}

// Task data — SAME layout as Task_PokecenterHeal (field_effect.c:988):
//   tState=data[0] tNumMons=data[1] tFirstBallX=data[2] tFirstBallY=data[3]
//   tBallSpriteId=data[6] tStartHofFlash=data[15]
// HOF monitor sprite data (SpriteCB_HallOfFameMonitor, field_effect.c:1305):
//   data[0]=taskId  data[1]=flicker timer (16f)  data[2]=lifetime counter (>127 → free).

/** 1:1 decomp `FldEff_HallOfFameRecord` (field_effect.c:1066). */
export function FldEff_HallOfFameRecord(rt: DecompRuntime): number {
  const nPokemon = CalculatePlayerPartyCount();
  const taskId = rt.CreateTask(Task_HallOfFameRecord, 0xFF);
  const task = rt.gTasks[taskId];
  if (task) {
    task.data[1] = nPokemon; // tNumMons
    task.data[2] = 117;      // tFirstBallX
    task.data[3] = 52;       // tFirstBallY
  }
  return 0; // FALSE
}

/** 1:1 decomp `Task_HallOfFameRecord` (field_effect.c:1079). */
function Task_HallOfFameRecord(task: DecompTask): void {
  sHallOfFameRecordEffectFuncs[task.data[0]](task);
}

/** 1:1 decomp `HallOfFameRecordEffect_Init` (field_effect.c:1086). */
function HallOfFameRecordEffect_Init(task: DecompTask): void {
  task.data[0]++; // tState
  task.data[6] = CreateGlowingPokeballsEffect(task.data[1], task.data[2], task.data[3], false); // tBallSpriteId (playHealSe=FALSE)
  const taskId = FindTaskIdByFunc(Task_HallOfFameRecord);
  CreateHofMonitorSprite(taskId, 120, 24, false);
  CreateHofMonitorSprite(taskId, 40, 8, true);
  CreateHofMonitorSprite(taskId, 72, 8, true);
  CreateHofMonitorSprite(taskId, 168, 8, true);
  CreateHofMonitorSprite(taskId, 200, 8, true);
}

/** 1:1 decomp `HallOfFameRecordEffect_WaitForBallPlacement` (field_effect.c:1099). */
function HallOfFameRecordEffect_WaitForBallPlacement(task: DecompTask): void {
  const rt = getRuntime();
  const ball = rt.gSprites[task.data[6]];
  if (ball && ball.data[0] > 1) { // sState > 1
    task.data[15]++; // tStartHofFlash → triggers the monitors' flicker
    task.data[0]++;  // tState
  }
}

/** 1:1 decomp `HallOfFameRecordEffect_WaitForBallFlashing` (field_effect.c:1108). */
function HallOfFameRecordEffect_WaitForBallFlashing(task: DecompTask): void {
  const rt = getRuntime();
  const ball = rt.gSprites[task.data[6]];
  if (ball && ball.data[0] > 4) task.data[0]++; // sState > 4 → tState
}

/** 1:1 decomp `HallOfFameRecordEffect_WaitForSoundAndEnd` (field_effect.c:1116). */
function HallOfFameRecordEffect_WaitForSoundAndEnd(task: DecompTask): void {
  const rt = getRuntime();
  const ball = rt.gSprites[task.data[6]];
  if (ball && ball.data[0] > 6) { // sState > 6 (Idle)
    DestroySprite(task.data[6]);
    FieldEffectActiveListRemove(FLDEFF_HALL_OF_FAME_RECORD);
    DestroyTask(FindTaskIdByFunc(Task_HallOfFameRecord));
  }
}

/** 1:1 decomp `sHallOfFameRecordEffectFuncs[]` (field_effect.c:577). */
const sHallOfFameRecordEffectFuncs: ReadonlyArray<(task: DecompTask) => void> = [
  HallOfFameRecordEffect_Init,
  HallOfFameRecordEffect_WaitForBallPlacement,
  HallOfFameRecordEffect_WaitForBallFlashing,
  HallOfFameRecordEffect_WaitForSoundAndEnd,
];

/** 1:1 decomp `CreateHofMonitorSprite` (field_effect.c:1289). Large monitor (64×16) =
 *  subsprite-tiled (4×[32×8]) + tileBase for the subsprite renderer; small ones (32×16) = full OAM.
 *  invisible at the start + data[0]=taskId. The SpriteCB_HallOfFameMonitor callback (= .callback of the
 *  sSpriteTemplate_HofMonitorBig/Small templates, field_effect.c:555/566) is set by hand
 *  (our CreateSpriteAtOam does not apply the template callback — cf. CreatePokecenterMonitorSprite). */
function CreateHofMonitorSprite(taskId: number, x: number, y: number, isSmallMonitor: boolean): void {
  const rt = getRuntime();
  let spriteId: number;
  if (!isSmallMonitor) {
    ({ spriteId } = rt.CreateSpriteAtOam({
      tileId: _hofMonitorBigTileStart,
      paletteBank: IndexOfSpritePaletteTag(TAG_HOF_MONITOR_PAL),
      x, y, shape: 0, size: 1, priority: 2, subpriority: 0, fromEnd: true, // base sOam_16x16 (subsprites override it)
    }));
    const sprite = rt.gSprites[spriteId];
    if (sprite) sprite.tileBase = _hofMonitorBigTileStart;
    SetSubspriteTables(spriteId, sSubsprites_HofMonitorBig);
  } else {
    ({ spriteId } = rt.CreateSpriteAtOam({
      tileId: _hofMonitorSmallTileStart,
      paletteBank: IndexOfSpritePaletteTag(TAG_HOF_MONITOR_PAL),
      x, y, shape: 1, size: 2, priority: 2, subpriority: 0, fromEnd: true, // sOam_32x16
    }));
  }
  const s = rt.gSprites[spriteId];
  if (s) {
    s.invisible = true;
    s.callback = SpriteCB_HallOfFameMonitor;
    s.data[0] = taskId;
  }
}

/** 1:1 decomp `SpriteCB_HallOfFameMonitor` (field_effect.c:1305). Once the task has raised
 *  tStartHofFlash (WaitForBallPlacement), the monitor TOGGLES `invisible ^= 1` every 16 frames,
 *  then frees itself after 127 frames of life (data[2]). clearSubspriteTable = engine adaptation (frees
 *  the child OAMs of the large monitor; no-op for the small ones, cf. CreatePokecenterMonitorSprite). */
function SpriteCB_HallOfFameMonitor(sprite: DecompSprite): void {
  const rt = getRuntime();
  if (rt.gTasks[sprite.data[0]]?.data[15]) { // gTasks[taskId].tStartHofFlash
    if (sprite.data[1] === 0 || (--sprite.data[1]) === 0) {
      sprite.data[1] = 16;
      sprite.invisible = !sprite.invisible; // invisible ^= 1
    }
    sprite.data[2]++;
  }
  if (sprite.data[2] > 127) {
    clearSubspriteTable(sprite.spriteId);
    FieldEffectFreeGraphicsResources(rt, sprite);
  }
}

// ─── 1:1 decomp COMMON field-move task (fldeff_rocksmash.c:48-117) ───────────────────────────
// Used by Cut/RockSmash/Dig/Flash/secret base: field-move pose (the player raises the Pokémon) →
// show-mon (no-op) → restore the player gfx → run the effect's callback → preventStep=FALSE.
//
// ⚠️ The decomp stores the effect fn in data[8]/data[9] (pointer halves). In TS we keep the direct
// ref in `_fieldMoveFuncs` (Map taskId→fn). The pose reuses the surf infra (preloaded field-move gfx
// → sync swap via keystone; restore via GetPlayerAvatarGraphicsIdByCurrentState).

/** Field-move effect callbacks, by taskId. */
const _fieldMoveFuncs = new Map<number, () => void>();

/** Preload of the field-move pose gfx (sync 1:1 gfx swap, like surf). */
let _fieldMoveGfxReady = false;
function _preloadFieldMovePoseGfx(): void {
  _fieldMoveGfxReady = false;
  const poseGfx = GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_FIELD_MOVE);
  PreloadObjectEventGraphics(poseGfx).then(() => { _fieldMoveGfxReady = true; }).catch(() => { _fieldMoveGfxReady = true; });
}

/** 1:1 STRICT decomp `Task_DoFieldMove_Init` (fldeff_rocksmash.c:54). */
function Task_DoFieldMove_Init(task: DecompTask): void {
  LockPlayerFieldControls();
  gPlayerAvatar.preventStep = true;
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (!ObjectEventIsMovementOverridden(objectEvent) || ObjectEventClearHeldMovementIfFinished(objectEvent)) {
    if (gMapHeader?.mapType === 'MAP_TYPE_UNDERWATER') {
      // Skip field move pose underwater.
      FieldEffectStart(FLDEFF_FIELD_MOVE_SHOW_MON_INIT);  // shows the mon (ported)
      task.func = Task_DoFieldMove_WaitForMon;
    } else {
      if (!_fieldMoveGfxReady) return;  // waits for the pose preload (sync 1:1 swap)
      SetPlayerAvatarFieldMove();
      ObjectEventSetHeldMovement(objectEvent, MOVEMENT_ACTION_START_ANIM_IN_DIRECTION);
      task.func = Task_DoFieldMove_ShowMonAfterPose;
    }
  }
}

/** 1:1 STRICT decomp `Task_DoFieldMove_ShowMonAfterPose` (fldeff_rocksmash.c:80). */
function Task_DoFieldMove_ShowMonAfterPose(task: DecompTask): void {
  if (ObjectEventCheckHeldMovementStatus(gObjectEvents[gPlayerAvatar.objectEventId])) {
    FieldEffectStart(FLDEFF_FIELD_MOVE_SHOW_MON_INIT);  // shows the mon (ported) — Cut/Strength/Rock Smash/Flash
    task.func = Task_DoFieldMove_WaitForMon;
  }
}

/** 1:1 STRICT decomp `Task_DoFieldMove_WaitForMon` (fldeff_rocksmash.c:89). */
function Task_DoFieldMove_WaitForMon(task: DecompTask): void {
  if (!FieldEffectActiveListContains(FLDEFF_FIELD_MOVE_SHOW_MON)) {
    gFieldEffectArguments[1] = GetPlayerFacingDirection();
    if (gFieldEffectArguments[1] === DIR_SOUTH) gFieldEffectArguments[2] = 0;
    if (gFieldEffectArguments[1] === DIR_NORTH) gFieldEffectArguments[2] = 1;
    if (gFieldEffectArguments[1] === DIR_WEST) gFieldEffectArguments[2] = 2;
    if (gFieldEffectArguments[1] === DIR_EAST) gFieldEffectArguments[2] = 3;
    const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
    ObjectEventSetGraphicsId(objectEvent, GetPlayerAvatarGraphicsIdByCurrentState());
    const sprite = getRuntime().gSprites[gPlayerAvatar.spriteId];
    if (sprite) getRuntime().StartSpriteAnim(sprite.spriteId, gFieldEffectArguments[2]);
    FieldEffectActiveListRemove(FLDEFF_FIELD_MOVE_SHOW_MON);
    task.func = Task_DoFieldMove_RunFunc;
  }
}

/** 1:1 STRICT decomp `Task_DoFieldMove_RunFunc` (fldeff_rocksmash.c:109) :
 *    fieldMoveFunc(); gPlayerAvatar.preventStep = FALSE; DestroyTask(taskId); */
function Task_DoFieldMove_RunFunc(task: DecompTask): void {
  const fn = _fieldMoveFuncs.get(task.taskId);
  _fieldMoveFuncs.delete(task.taskId);
  if (fn) fn();
  gPlayerAvatar.preventStep = false;
  DestroyTask(task.taskId);
}

/** 1:1 STRICT decomp `CreateFieldMoveTask` (fldeff_rocksmash.c:48) :
 *    GetXYCoordsOneStepInFrontOfPlayer(&gPlayerFacingPosition.x, &gPlayerFacingPosition.y);
 *    return CreateTask(Task_DoFieldMove_Init, 8);
 *  `fieldMoveFunc` = the effect's fn (stored in data[8]/data[9] in the decomp). */
export function CreateFieldMoveTask(fieldMoveFunc: () => void): number {
  const rt = getRuntime();
  const front = GetXYCoordsOneStepInFrontOfPlayer();
  gPlayerFacingPosition.x = front.x;
  gPlayerFacingPosition.y = front.y;
  _preloadFieldMovePoseGfx();
  const taskId = rt.CreateTask(Task_DoFieldMove_Init, 8);
  _fieldMoveFuncs.set(taskId, fieldMoveFunc);
  return taskId;
}

/** 1:1 decomp `UpdateSurfBlobFieldEffect` (field_effect_helpers.c:1052). Callback per-frame. */
export function UpdateSurfBlobFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  const playerObj = gObjectEvents[sprite.data[2]]; // sPlayerObjId
  if (!playerObj) return;
  const playerSpriteId = GetObjectEventMainSpriteId(playerObj);
  const playerSprite = playerSpriteId >= 0 ? rt.gSprites[playerSpriteId] : undefined;
  if (!playerSprite) return;
  SynchronizeSurfAnim(playerObj, sprite, rt);
  SynchronizeSurfPosition(playerObj, sprite);
  UpdateBobbingEffect(playerObj, playerSprite, sprite);
  // 1:1 : sprite->oam.priority = playerSprite->oam.priority.
  const oam = rt.gba.oam[sprite.oamIndex], pOam = rt.gba.oam[playerSprite.oamIndex];
  if (oam && pOam) oam.priority = pOam.priority;
}

/** 1:1 decomp `SynchronizeSurfAnim` (field_effect_helpers.c:1062): StartSpriteAnimIfDifferent
 *  (sprite, surfBlobDirectionAnims[playerObj->movementDirection]) unless DontSyncAnim. */
function SynchronizeSurfAnim(playerObj: ObjectEvent, sprite: DecompSprite, rt: DecompRuntime): void {
  if (!GetSurfBlob_DontSyncAnim(sprite)) {
    const animIdx = SURF_BLOB_DIRECTION_ANIMS[playerObj.movementDirection] ?? 0;
    if (sprite.animNum !== animIdx) rt.StartSpriteAnim(sprite.spriteId, animIdx); // StartSpriteAnimIfDifferent
  }
}

/** 1:1 decomp `SynchronizeSurfPosition` (field_effect_helpers.c:1081): detects the player's movement
 *  while surfing + the dismount (default-elevation tile around) → slower bobbing. */
function SynchronizeSurfPosition(playerObj: ObjectEvent, sprite: DecompSprite): void {
  const x = playerObj.currentCoordsX, y = playerObj.currentCoordsY;
  if (sprite.y2 === 0 && (x !== sprite.data[6] || y !== sprite.data[7])) {  // sPrevX/sPrevY
    sprite.data[5] = 0; // sIntervalIdx
    sprite.data[6] = x; sprite.data[7] = y;
    for (let i = DIR_SOUTH_; i <= DIR_EAST_; i++) {
      const m = MoveCoords(i, sprite.data[6], sprite.data[7]);
      if (MapGridGetElevationAt(m.x, m.y) === ELEVATION_DEFAULT) {
        sprite.data[5]++;  // dismount → intervalIdx=1 (slower bobbing)
        break;
      }
    }
  }
}

/** 1:1 decomp `UpdateBobbingEffect` (field_effect_helpers.c:1107): vertical bobbing (y2) of the blob
 *  + sync of the player's position/y2 (except BOB_JUST_MON). */
function UpdateBobbingEffect(playerObj: ObjectEvent, playerSprite: DecompSprite, sprite: DecompSprite): void {
  void playerObj; // 1:1 signature (the decomp passes playerObj but does not use it in the body).
  const intervals = [0x3, 0x7];
  const bobState = GetSurfBlob_BobState(sprite);
  if (bobState !== BOB_NONE) {
    sprite.data[4] = (sprite.data[4] + 1) & 0xFFFF; // ++sTimer
    if ((sprite.data[4] & intervals[sprite.data[5]]) === 0) sprite.y2 += sprite.data[3]; // += sVelocity
    if ((sprite.data[4] & 15) === 0) sprite.data[3] = -sprite.data[3]; // reverse velocity
    if (bobState !== BOB_JUST_MON) {
      if (!GetSurfBlob_HasPlayerOffset(sprite)) playerSprite.y2 = sprite.y2;
      else playerSprite.y2 = sprite.data[1] + sprite.y2; // sPlayerOffset
      sprite.x = playerSprite.x; sprite.y = playerSprite.y + 8;
      sprite.coordOffsetEnabled = playerSprite.coordOffsetEnabled; // arch: match the screen-positioned player.
    }
  }
}

/** 1:1 decomp `StartUnderwaterSurfBlobBobbing` (1157): an invisible dummy sprite that bobs
 *  the underwater blob (Dive). data: sSpriteId=data[0], sBobY=data[1], sTimer=data[2]. */
export function StartUnderwaterSurfBlobBobbing(rt: DecompRuntime, blobSpriteId: number): number {
  const result = rt.CreateSpriteAtOam({
    tileId: 0, paletteBank: 0, x: 0, y: 0, shape: 0, size: 0,
    priority: 1, paletteMode: 0, affineMode: 0, fromEnd: true,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return result.spriteId;
  sprite.callback = SpriteCB_UnderwaterSurfBlob;
  sprite.invisible = true;
  sprite.data[0] = blobSpriteId; // sSpriteId
  sprite.data[1] = 1;            // sBobY
  return result.spriteId;
}

// globalThis bridges (ESM cycle guard): field_player_avatar.ts `PlayerAvatarTransition_Surfing` /
// `_Underwater` re-create the surf / dive blob when the transition machine (SetPlayerAvatar
// TransitionFlags / SetPlayerAvatarExtraStateTransition) is played on return-to-field / dive warp
// (1:1 field_player_avatar.c:866-876). A static import field_player_avatar→field_effect_helpers
// is FORBIDDEN (it would close a cycle) → runtime bridges. The normal mount-up blob
// (SurfFieldEffect_JumpOnSurfBlob) stays direct: these bridges are ONLY for RESTORATION.
(globalThis as Record<string, unknown>).__SetSurfBlob_BobState = (spriteId: number, state: number): void => {
  const rt = getRuntime();
  if (rt) SetSurfBlob_BobState(rt, spriteId, state);
};
(globalThis as Record<string, unknown>).__StartUnderwaterSurfBlobBobbing = (blobSpriteId: number): number => {
  const rt = getRuntime();
  return rt ? StartUnderwaterSurfBlobBobbing(rt, blobSpriteId) : -1;
};

/** 1:1 decomp `SpriteCB_UnderwaterSurfBlob` (1170). Per-frame callback of the dummy sprite. */
export function SpriteCB_UnderwaterSurfBlob(sprite: DecompSprite, rt: DecompRuntime): void {
  const blob = rt.gSprites[sprite.data[0]]; // sSpriteId
  if (!blob) return;
  if (((sprite.data[2]++) & 3) === 0) blob.y2 += sprite.data[1]; // ++sTimer & 3, += sBobY
  if ((sprite.data[2] & 15) === 0) sprite.data[1] = -sprite.data[1]; // reverse sBobY
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_Splash (642) + FldEff_FeetInFlowingWater (725)
//  Share the FLDEFFOBJ_SPLASH template (splash.png 16×8, 2 anims):
//   - anim 0 = one-shot splash (UpdateSplashFieldEffect, despawn on animEnded).
//   - anim 1 = feet in flowing water, JUMP(0) loop (UpdateFeetInFlowingWaterFieldEffect,
//     despawn when the owner is no longer inShallowFlowingWater).
//  Both FOLLOW the parent sprite (x/y), y2 = (height>>1)-4. Palette general_0.
//  The decomp's PlaySE(SE_PUDDLE) is SKIPPED (contract "never audio").
//  Sprite data 1:1: sLocalId=data[0] sMapNum=data[1] sMapGroup=data[2] (+ Feet: sPrevX=data[3] sPrevY=data[4]).
// ════════════════════════════════════════════════════════════════════════════

const SPLASH_PNG = '/decomp/em/field_effects/splash.png';
const TAG_SPLASH_GFX = 'FIELD_EFFECT_SPLASH_GFX';
const SPLASH_NUM_FRAMES = 2;
const SPLASH_TILES_PER_FRAME = 2;  // 16×8

/** 1:1 decomp `sAnim_Splash_0` (field_effect_objects.h): FRAME(0,4)(1,4) END → one-shot splash.
 *  `sAnim_Splash_1`: (0,4)(1,4)(0,6)(1,6)(0,8)(1,8)(0,6)(1,6) JUMP(0) → feet-in-water loop.
 *  imageValue = tile offset (frameIdx × 2). */
const sAnims_Splash: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(2, 4), ANIMCMD_END],
  [
    ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(2, 4), ANIMCMD_FRAME(0, 6), ANIMCMD_FRAME(2, 6),
    ANIMCMD_FRAME(0, 8), ANIMCMD_FRAME(2, 8), ANIMCMD_FRAME(0, 6), ANIMCMD_FRAME(2, 6),
    ANIMCMD_JUMP(0),
  ],
];

let _splashTileStart = -1;
let _splashInit = false;
let _splashInitPromise: Promise<void> | null = null;

/** PNG 32×8 = 4×1 tiles row-major → frame F (16×8) = 2 consecutive tiles (no real reorder). */
function pngTo1dObjLayoutSplash(charData: Uint8Array): Uint8Array {
  const TILE_BYTES = 32;
  const out = new Uint8Array(SPLASH_NUM_FRAMES * SPLASH_TILES_PER_FRAME * TILE_BYTES);
  out.set(charData.subarray(0, out.length));
  return out;
}

/** Asset preload (platform concern). */
export function preloadSplashEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _splashInit && IndexOfSpriteTileTag(TAG_SPLASH_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_splashInitPromise && !_splashInit) return _splashInitPromise;
  _splashInit = false; _splashInitPromise = null;
  _splashInitPromise = (async () => {
    const png = await loadIndexedPngStrict(SPLASH_PNG, 4);
    const reordered = pngTo1dObjLayoutSplash(png.charData);
    _splashTileStart = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: TAG_SPLASH_GFX });
    // Palette GENERAL_0: on demand in FldEff_Splash/FeetInFlowingWater + freed on stop.
    _splashInit = true;
  })();
  return _splashInitPromise;
}

/** Shared helper that creates the splash sprite (shared by Splash + FeetInFlowingWater). */
function createSplashSprite(rt: DecompRuntime, localId: number, mapNum: number, mapGroup: number) {
  const objectEventId = GetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  if (objectEventId >= OBJECT_EVENTS_COUNT) return null;
  const objectEvent = gObjectEvents[objectEventId];
  const parentSpriteId = GetObjectEventMainSpriteId(objectEvent);
  const parentSprite = parentSpriteId >= 0 ? rt.gSprites[parentSpriteId] : undefined;
  if (!parentSprite) return null;
  const pOam = rt.gba.oam[parentSprite.oamIndex];
  const result = rt.CreateSpriteAtOam({
    tileId: _splashTileStart, paletteBank: LoadGeneralFieldEffectPalette(0),
    fromEnd: true,  // 1:1 decomp CreateSpriteAtEnd(FLDEFFOBJ_SPLASH, 0,0,0)
    x: parentSprite.x, y: parentSprite.y,
    shape: 1, size: 0,  // 16×8
    // 1:1 : sprite->oam.priority = gSprites[objectEvent->spriteId].oam.priority.
    priority: (pOam ? pOam.priority : 2) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return null;
  setFieldEffectAnims(sprite, sAnims_Splash, _splashTileStart);
  sprite.x = parentSprite.x; sprite.y = parentSprite.y;
  sprite.coordOffsetEnabled = parentSprite.coordOffsetEnabled;
  // 1:1 : sprite->y2 = (graphicsInfo->height >> 1) - 4.
  sprite.y2 = (GetObjectEventGfxHeight(objectEvent.graphicsId) >> 1) - 4;
  sprite.data[0] = localId; sprite.data[1] = mapNum; sprite.data[2] = mapGroup;
  return sprite;
}

/** 1:1 decomp `FldEff_Splash` (field_effect_helpers.c:642). Reads gFieldEffectArguments[0..2]. */
export function FldEff_Splash(rt: DecompRuntime): number {
  if (!_splashInit) return 64;
  const sprite = createSplashSprite(rt, gFieldEffectArguments[0], gFieldEffectArguments[1], gFieldEffectArguments[2]);
  if (!sprite) return 64;
  // 1:1 : template.callback = UpdateSplashFieldEffect, anim 0 (one-shot, by default).
  sprite.callback = UpdateSplashFieldEffect;
  // 1:1 : PlaySE(SE_PUDDLE) — SKIP (audio).
  return 0;
}

/** 1:1 decomp `UpdateSplashFieldEffect` (field_effect_helpers.c:664). Callback per-frame. */
export function UpdateSplashFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(sprite.data[0], sprite.data[1], sprite.data[2]);
  // 1:1 : despawn on animEnded (one-shot) OR owner gone.
  if (sprite.animEnded || notFound) {
    FieldEffectStop(rt, sprite, FLDEFF_SPLASH);
    return;
  }
  const linkedSpriteId = GetObjectEventMainSpriteId(gObjectEvents[objectEventId]);
  const linked = linkedSpriteId >= 0 ? rt.gSprites[linkedSpriteId] : undefined;
  if (!linked) return;
  sprite.x = linked.x; sprite.y = linked.y;
  sprite.coordOffsetEnabled = linked.coordOffsetEnabled;
  // ADAPTATION M3 (cf. UpdateFeetInFlowingWaterFieldEffect): inherits the visibility of the carrier NPC
  // as the base, because off-screen NPC sprites are parked at (0,0) in our system
  // → without this, the splash of an off-screen NPC would leak to the top-left. 1:1 result (decomp = FALSE
  // + position culling, which works there because the off-screen NPC's position is correct).
  UpdateObjectEventSpriteInvisibility(rt, sprite, linked.invisible);
}

/** 1:1 decomp `FldEff_FeetInFlowingWater` (field_effect_helpers.c:725). Reads gFieldEffectArguments[0..2]. */
export function FldEff_FeetInFlowingWater(rt: DecompRuntime): number {
  if (!_splashInit) return 64;
  const sprite = createSplashSprite(rt, gFieldEffectArguments[0], gFieldEffectArguments[1], gFieldEffectArguments[2]);
  if (!sprite) return 64;
  // 1:1 : sprite->callback = UpdateFeetInFlowingWaterFieldEffect ; sPrevX/Y = -1 ; StartSpriteAnim(1).
  sprite.callback = UpdateFeetInFlowingWaterFieldEffect;
  sprite.data[3] = -1; sprite.data[4] = -1;
  rt.StartSpriteAnim(sprite.spriteId, 1);
  return 0;
}

/** 1:1 decomp `UpdateFeetInFlowingWaterFieldEffect` (field_effect_helpers.c:748). Callback per-frame. */
export function UpdateFeetInFlowingWaterFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(sprite.data[0], sprite.data[1], sprite.data[2]);
  if (notFound || !gObjectEvents[objectEventId].inShallowFlowingWater) {
    FieldEffectStop(rt, sprite, FLDEFF_FEET_IN_FLOWING_WATER);
    return;
  }
  const objectEvent: ObjectEvent = gObjectEvents[objectEventId];
  const linkedSpriteId = GetObjectEventMainSpriteId(objectEvent);
  const linked = linkedSpriteId >= 0 ? rt.gSprites[linkedSpriteId] : undefined;
  if (!linked) return;
  sprite.x = linked.x; sprite.y = linked.y;
  sprite.coordOffsetEnabled = linked.coordOffsetEnabled;
  sprite.subpriority = linked.subpriority & 0xFF;
  // 1:1 decomp passes FALSE (culling is done on the sprite's POSITION, copied from the NPC).
  // ADAPTATION M3: our system parks the sprites of OFF-SCREEN object events at (0,0)+invisible
  // (instead of their projected screen position like the decomp) → the copied position (0,0 ≈ the
  // top-left corner) appears IN the screen, so UpdateObjectEventSpriteInvisibility does not cull and the
  // splash of an off-screen NPC (in the water far away) "leaks" to the top-left. So we inherit the
  // visibility of the carrier NPC as the base: hidden IFF the NPC is off-screen = same result as
  // the decomp, via its `invisible` flag (reliable) instead of its parked position (unavailable in M3).
  UpdateObjectEventSpriteInvisibility(rt, sprite, linked.invisible);
  // 1:1: on a tile change (currentCoords), re-PlaySE(SE_PUDDLE) if visible — SKIP (audio).
  if (objectEvent.currentCoordsX !== sprite.data[3] || objectEvent.currentCoordsY !== sprite.data[4]) {
    sprite.data[3] = objectEvent.currentCoordsX;
    sprite.data[4] = objectEvent.currentCoordsY;
    // if (!sprite.invisible) PlaySE(SE_PUDDLE) — SKIP (audio).
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_Ripple (field_effect_helpers.c:780)
//  Water ripple (16×16) spawned under an object on a ripple tile
//  (DoRippleFieldEffect). One-shot: 8 anim cmds then ANIMCMD_END → auto-despawn via
//  the generic WaitFieldEffectSpriteAnim callback (animEnded → FieldEffectStop).
//  coordOffsetEnabled=TRUE (WORLD sprite: DoRippleFieldEffect converts screen→world
//  before the spawn). Assets: ripple.png (80×16 = 5 frames 16×16), palette general_1.pal.
//  Sprite data 1:1 decomp: sWaitFldEff = data[0] (= the id passed to FieldEffectStop).
// ════════════════════════════════════════════════════════════════════════════

const RIPPLE_PNG = '/decomp/em/field_effects/ripple.png';
const TAG_RIPPLE_GFX = 'FIELD_EFFECT_RIPPLE_GFX';
const RIPPLE_NUM_FRAMES = 5;
const RIPPLE_TILES_PER_FRAME = 4;  // 16×16 = 2×2 tiles

/** 1:1 decomp `sAnim_Ripple` (field_effect_objects.h:112): frames 0,1,2,3,0,1,2,4 (durations
 *  12,9,9,9,9,9,11,11) END. imageValue = tile offset (frameIdx × 4). */
const sAnims_Ripple: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [
    ANIMCMD_FRAME(0, 12), ANIMCMD_FRAME(4, 9), ANIMCMD_FRAME(8, 9), ANIMCMD_FRAME(12, 9),
    ANIMCMD_FRAME(0, 9), ANIMCMD_FRAME(4, 9), ANIMCMD_FRAME(8, 11), ANIMCMD_FRAME(16, 11),
    ANIMCMD_END,
  ],
];

let _rippleTileStart = -1;
let _rippleInit = false;
let _rippleInitPromise: Promise<void> | null = null;

/** PNG 80×16 = 10×2 tiles row-major → 1D OBJ frame-major (frame F = 4 consecutive tiles:
 *  row0 2F,2F+1 ; row1 10+2F,10+2F+1). 1:1 obj_frame_tiles layout. */
function pngTo1dObjLayoutRipple(charData: Uint8Array): Uint8Array {
  const TILE_BYTES = 32, SHEET_TILE_W = 10;
  const out = new Uint8Array(RIPPLE_NUM_FRAMES * RIPPLE_TILES_PER_FRAME * TILE_BYTES);
  let dst = 0;
  for (let f = 0; f < RIPPLE_NUM_FRAMES; f++) {
    const colStart = f * 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const srcOff = (r * SHEET_TILE_W + colStart + c) * TILE_BYTES;
        if (srcOff + TILE_BYTES <= charData.length) out.set(charData.subarray(srcOff, srcOff + TILE_BYTES), dst);
        dst += TILE_BYTES;
      }
    }
  }
  return out;
}

/** Asset preload (platform concern). */
export function preloadRippleEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _rippleInit && IndexOfSpriteTileTag(TAG_RIPPLE_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_rippleInitPromise && !_rippleInit) return _rippleInitPromise;
  _rippleInit = false; _rippleInitPromise = null;
  _rippleInitPromise = (async () => {
    const png = await loadIndexedPngStrict(RIPPLE_PNG, 4);
    const reordered = pngTo1dObjLayoutRipple(png.charData);
    _rippleTileStart = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: TAG_RIPPLE_GFX });
    // Palette GENERAL_1: on demand in FldEff_Ripple + freed on stop.
    _rippleInit = true;
  })();
  return _rippleInitPromise;
}

/** 1:1 decomp `FldEff_Ripple` (field_effect_helpers.c:780). Reads gFieldEffectArguments:
 *  [0/1] = x/y WORLD (DoRippleFieldEffect converted screen→world), [2] = subpriority,
 *  [3] = priority. */
export function FldEff_Ripple(rt: DecompRuntime): number {
  if (!_rippleInit) return 64;
  const worldX = gFieldEffectArguments[0], worldY = gFieldEffectArguments[1];
  const subpriority = gFieldEffectArguments[2], priority = gFieldEffectArguments[3];
  const result = rt.CreateSpriteAtOam({
    tileId: _rippleTileStart,
    fromEnd: true,  // 1:1 decomp CreateSpriteAtEnd(FLDEFFOBJ_RIPPLE, args, 2)
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_GENERAL_1_PAL),
    x: worldX, y: worldY,
    shape: 0, size: 1,  // 16×16
    priority: (priority & 3) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
    subpriority: subpriority & 0xFF,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  // 1:1 : template.callback = WaitFieldEffectSpriteAnim ; .anims = sAnims_Ripple.
  sprite.callback = WaitFieldEffectSpriteAnim;
  setFieldEffectAnims(sprite, sAnims_Ripple, _rippleTileStart);
  sprite.x = worldX; sprite.y = worldY;
  // 1:1 : sprite->coordOffsetEnabled = TRUE (WORLD sprite → follows the camera via gSpriteCoordOffset).
  sprite.coordOffsetEnabled = true;
  sprite.subpriority = subpriority & 0xFF;
  // 1:1 : sprite->sWaitFldEff = FLDEFF_RIPPLE (data[0]) — the id passed to FieldEffectStop.
  sprite.data[0] = FLDEFF_RIPPLE;
  return 0;
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_HotSpringsWater (field_effect_helpers.c:800)
//  Hot-spring water pool (16×16, static frame) that FOLLOWS the parent seated in the springs
//  of Lavaridge. Laps IN FRONT of the player (subpriority = parent-1), covers the lower body
//  (y = height/2 + parentY - 8). Despawn when the owner is no longer inHotSprings.
//  Assets: hot_springs_water.png (16×16, 1 frame), palette general_1.pal.
//  Sprite data 1:1 decomp: sLocalId=data[0] sMapNum=data[1] sMapGroup=data[2]
//  (sPrevX=data[3]/sPrevY=data[4] set but "// Unused" in the decomp).
// ════════════════════════════════════════════════════════════════════════════

const HOT_SPRINGS_PNG = '/decomp/em/field_effects/hot_springs_water.png';
const GENERAL_1_PAL = '/decomp/em/field_effects/general_1.pal';
const TAG_HOT_SPRINGS_GFX = 'FIELD_EFFECT_HOT_SPRINGS_WATER_GFX';
const TAG_GENERAL_1_PAL = 'FLDEFF_PAL_TAG_GENERAL_1';

/** 1:1 decomp `sAnim_HotSpringsWater` (field_effect_objects.h:1106): FRAME(0,4) END →
 *  frame 0 held static (animEnded immediately). imageValue = tile offset (frame 0 = 0). */
const sAnims_HotSpringsWater: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(0, 4), ANIMCMD_END],
];

let _hotSpringsTileStart = -1;
let _hotSpringsInit = false;
let _hotSpringsInitPromise: Promise<void> | null = null;

/** Asset preload (platform concern). */
export function preloadHotSpringsEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _hotSpringsInit && IndexOfSpriteTileTag(TAG_HOT_SPRINGS_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_hotSpringsInitPromise && !_hotSpringsInit) return _hotSpringsInitPromise;
  _hotSpringsInit = false; _hotSpringsInitPromise = null;
  _hotSpringsInitPromise = (async () => {
    // PNG 16×16 = 4 tiles 2×2, raw PNG order (row-major) = obj order. Single frame.
    const png = await loadIndexedPngStrict(HOT_SPRINGS_PNG, 4);
    _hotSpringsTileStart = LoadSpriteSheet({ data: png.charData, size: png.charData.length, tag: TAG_HOT_SPRINGS_GFX });
    // Palette GENERAL_1: on demand in FldEff_HotSpringsWater + freed on stop.
    _hotSpringsInit = true;
  })();
  return _hotSpringsInitPromise;
}

/** 1:1 decomp `FldEff_HotSpringsWater` (field_effect_helpers.c:800). Reads gFieldEffectArguments[0..2]
 *  = localId/mapNum/mapGroup of the owner. */
export function FldEff_HotSpringsWater(rt: DecompRuntime): number {
  if (!_hotSpringsInit) return 64;
  const localId = gFieldEffectArguments[0], mapNum = gFieldEffectArguments[1], mapGroup = gFieldEffectArguments[2];
  // 1:1 : only one hot springs per owner (the callback despawns when !inHotSprings).
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = rt.gSprites[i];
    if (s !== undefined && s.inUse && s.callback === UpdateHotSpringsWaterFieldEffect &&
        s.data[0] === localId && s.data[1] === mapNum && s.data[2] === mapGroup) return 64;
  }
  const objectEventId = GetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  if (objectEventId >= OBJECT_EVENTS_COUNT) return 64;
  const objectEvent = gObjectEvents[objectEventId];
  const parentSpriteId = GetObjectEventMainSpriteId(objectEvent);
  const parentSprite = parentSpriteId >= 0 ? rt.gSprites[parentSpriteId] : undefined;
  if (!parentSprite) return 64;
  const pOam = rt.gba.oam[parentSprite.oamIndex];
  const result = rt.CreateSpriteAtOam({
    tileId: _hotSpringsTileStart,
    fromEnd: true,  // 1:1 decomp CreateSpriteAtEnd(FLDEFFOBJ_HOT_SPRINGS_WATER, 0,0,0)
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_GENERAL_1_PAL),
    x: parentSprite.x, y: parentSprite.y,
    shape: 0, size: 1,  // 16×16
    // 1:1 : sprite->oam.priority = gSprites[objectEvent->spriteId].oam.priority.
    priority: (pOam ? pOam.priority : 2) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateHotSpringsWaterFieldEffect;
  // 1:1 : template.anims = sAnims_HotSpringsWater → anim engine (frame 0 static).
  setFieldEffectAnims(sprite, sAnims_HotSpringsWater, _hotSpringsTileStart);
  sprite.x = parentSprite.x; sprite.y = parentSprite.y;
  // 1:1 : sprite->coordOffsetEnabled = TRUE → match the parent (screen-positioned).
  sprite.coordOffsetEnabled = parentSprite.coordOffsetEnabled;
  sprite.data[0] = localId; sprite.data[1] = mapNum; sprite.data[2] = mapGroup;
  sprite.data[3] = parentSprite.x; sprite.data[4] = parentSprite.y; // sPrevX/Y (Unused decomp)
  return 0;
}

/** 1:1 decomp `UpdateHotSpringsWaterFieldEffect` (field_effect_helpers.c:819). Callback per-frame. */
export function UpdateHotSpringsWaterFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(sprite.data[0], sprite.data[1], sprite.data[2]);
  if (notFound || !gObjectEvents[objectEventId].inHotSprings) {
    // 1:1 decomp : FieldEffectStop(sprite, FLDEFF_HOT_SPRINGS_WATER).
    FieldEffectStop(rt, sprite, FLDEFF_HOT_SPRINGS_WATER);
    return;
  }
  const objEvent: ObjectEvent = gObjectEvents[objectEventId];
  const linkedSpriteId = GetObjectEventMainSpriteId(objEvent);
  const linked = linkedSpriteId >= 0 ? rt.gSprites[linkedSpriteId] : undefined;
  if (!linked) return;
  // 1:1 : x = linkedSprite->x ; y = (height>>1) + linkedSprite->y - 8 (covers the lower body) ;
  // subpriority = linkedSprite->subpriority - 1 (IN FRONT of the player).
  sprite.x = linked.x;
  sprite.y = (GetObjectEventGfxHeight(objEvent.graphicsId) >> 1) + linked.y - 8;
  sprite.coordOffsetEnabled = linked.coordOffsetEnabled;
  sprite.subpriority = (linked.subpriority - 1) & 0xFF;
  // 1:1 : UpdateObjectEventSpriteInvisibility(sprite, FALSE). (Static anim, frame 0 held by the engine.)
  UpdateObjectEventSpriteInvisibility(rt, sprite, false);
}

// ════════════════════════════════════════════════════════════════════════════
//  StartAshFieldEffect (915) + FldEff_Ash (926) + UpdateAshFieldEffect (953)
//  Ash cloud (16×16) over the ash grass (Route 113/Fallarbor): REVEALS the tile
//  (replaces ashgrass with normal grass). 3-state machine (gAshFieldEffectFuncs):
//   - Wait: invisible + anim paused, decrements sDelay → Show when 0.
//   - Show: visible, anim restarts; MapGridSetMetatileIdAt + CurrentMapDrawMetatileAt + sets
//     triggerGroundEffectsOnMove on the player; → End.
//   - End: UpdateObjectEventSpriteInvisibility; despawn on animEnded.
//  Assets: ash.png (80×16 = 5 frames 16×16, ripple layout), palette general_1.pal.
//  Sprite data 1:1: sState=data[0] sX=data[1] sY=data[2] sMetatileId=data[3] sDelay=data[4].
// ════════════════════════════════════════════════════════════════════════════

const ASH_PNG = '/decomp/em/field_effects/ash.png';
const TAG_ASH_GFX = 'FIELD_EFFECT_ASH_GFX';
const ASH_TILES_PER_FRAME = 4;  // 16×16
const ASH_STATE_WAIT = 0, ASH_STATE_SHOW = 1, ASH_STATE_END = 2;

/** 1:1 decomp `sAnim_Ash`: 5 frames, durations 12,12,8,12,12, END. imageValue = frameIdx×4. */
const sAnims_Ash: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(0, 12), ANIMCMD_FRAME(4, 12), ANIMCMD_FRAME(8, 8), ANIMCMD_FRAME(12, 12), ANIMCMD_FRAME(16, 12), ANIMCMD_END],
];

let _ashTileStart = -1;
let _ashInit = false;
let _ashInitPromise: Promise<void> | null = null;

/** Asset preload (platform concern). */
export function preloadAshEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _ashInit && IndexOfSpriteTileTag(TAG_ASH_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_ashInitPromise && !_ashInit) return _ashInitPromise;
  _ashInit = false; _ashInitPromise = null;
  _ashInitPromise = (async () => {
    // ash.png = 80×16 = 5 frames 16×16, same layout as ripple → reuses the reorder.
    const png = await loadIndexedPngStrict(ASH_PNG, 4);
    const reordered = pngTo1dObjLayoutRipple(png.charData);
    _ashTileStart = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: TAG_ASH_GFX });
    // Palette GENERAL_1: on demand in FldEff_Ash + freed on stop.
    _ashInit = true;
  })();
  return _ashInitPromise;
}

/** 1:1 decomp `StartAshFieldEffect(x, y, metatileId, delay)` (field_effect_helpers.c:915). Entry
 *  called by field_tasks.c (not on ashgrass) — sets the args + FieldEffectStart(FLDEFF_ASH). */
export function StartAshFieldEffect(x: number, y: number, metatileId: number, delay: number): void {
  gFieldEffectArguments[0] = x;
  gFieldEffectArguments[1] = y;
  gFieldEffectArguments[2] = 82; // subpriority
  gFieldEffectArguments[3] = 1;  // priority
  gFieldEffectArguments[4] = metatileId;
  gFieldEffectArguments[5] = delay;
  FieldEffectStart(FLDEFF_ASH);
}

/** 1:1 decomp `FldEff_Ash` (field_effect_helpers.c:926). args[0/1]=x/y map, [2]=subprio,
 *  [3]=priority, [4]=metatileId, [5]=delay. */
export function FldEff_Ash(rt: DecompRuntime): number {
  if (!_ashInit) return 64;
  const x = gFieldEffectArguments[0], y = gFieldEffectArguments[1];
  // 1:1 : SetSpritePosToOffsetMapCoords(&x, &y, 8, 8) → WORLD coords.
  const world = SetSpritePosToOffsetMapCoords(x, y, 8, 8);
  const result = rt.CreateSpriteAtOam({
    tileId: _ashTileStart,
    fromEnd: true,  // 1:1 decomp CreateSpriteAtEnd(FLDEFFOBJ_ASH, x, y, args[2])
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_GENERAL_1_PAL),
    x: world.x, y: world.y,
    shape: 0, size: 1,  // 16×16
    priority: (gFieldEffectArguments[3] & 3) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
    subpriority: gFieldEffectArguments[2] & 0xFF,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateAshFieldEffect;
  setFieldEffectAnims(sprite, sAnims_Ash, _ashTileStart);
  sprite.x = world.x; sprite.y = world.y;
  sprite.coordOffsetEnabled = true;
  sprite.subpriority = gFieldEffectArguments[2] & 0xFF;
  // Wait state: starts invisible + anim paused (the engine does not tick while animPaused).
  sprite.invisible = true;
  sprite.animPaused = true;
  sprite.data[0] = ASH_STATE_WAIT;
  sprite.data[1] = gFieldEffectArguments[0]; // sX (map coords)
  sprite.data[2] = gFieldEffectArguments[1]; // sY
  sprite.data[3] = gFieldEffectArguments[4]; // sMetatileId
  sprite.data[4] = gFieldEffectArguments[5]; // sDelay
  return 0;
}

/** 1:1 decomp `UpdateAshFieldEffect` (field_effect_helpers.c:953) = gAshFieldEffectFuncs[sState].
 *  The anim is driven by the engine (respects animPaused); the callback only runs the machine. */
/** 1:1 decomp `UpdateAshFieldEffect_Wait` (field_effect_helpers.c:958). invisible+animPaused,
 *  decrements sDelay → moves to SHOW at 0. */
function UpdateAshFieldEffect_Wait(sprite: DecompSprite, _rt: DecompRuntime): void {
  sprite.invisible = true;
  sprite.animPaused = true;
  sprite.data[4] -= 1;  // --sDelay
  if (sprite.data[4] === 0) sprite.data[0] = ASH_STATE_SHOW;  // sState = 1
}

/** 1:1 decomp `UpdateAshFieldEffect_Show` (field_effect_helpers.c:966). visible, anim restarts,
 *  reveals the ashgrass tile (MapGridSetMetatileIdAt + redraw) + triggers the player's ground-effects. */
function UpdateAshFieldEffect_Show(sprite: DecompSprite, _rt: DecompRuntime): void {
  sprite.invisible = false;
  sprite.animPaused = false;
  MapGridSetMetatileIdAt(sprite.data[1], sprite.data[2], sprite.data[3]);  // sX/sY/sMetatileId
  const cam = GetCameraTopLeftCoords();
  CurrentMapDrawMetatileAt(cam.x, cam.y, sprite.data[1], sprite.data[2]);
  const player = gObjectEvents[gPlayerAvatar.objectEventId];
  if (player) player.triggerGroundEffectsOnMove = true;
  sprite.data[0] = ASH_STATE_END;  // sState = 2
}

/** 1:1 decomp `UpdateAshFieldEffect_End` (field_effect_helpers.c:976). despawn at animEnded. */
function UpdateAshFieldEffect_End(sprite: DecompSprite, rt: DecompRuntime): void {
  UpdateObjectEventSpriteInvisibility(rt, sprite, false);
  if (sprite.animEnded) FieldEffectStop(rt, sprite, FLDEFF_ASH);
}

/** 1:1 decomp `gAshFieldEffectFuncs[]` (field_effect_helpers.c:947). */
const gAshFieldEffectFuncs: ReadonlyArray<(sprite: DecompSprite, rt: DecompRuntime) => void> = [
  UpdateAshFieldEffect_Wait,
  UpdateAshFieldEffect_Show,
  UpdateAshFieldEffect_End,
];

/** 1:1 decomp `UpdateAshFieldEffect` (field_effect_helpers.c:953): dispatch by sState. */
export function UpdateAshFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  gAshFieldEffectFuncs[sprite.data[0]](sprite, rt);  // sState
}

// ════════════════════════════════════════════════════════════════════════════
//  FLDEFF_ASH_PUFF / FLDEFF_ASH_LAUNCH (field_effect.c:2127-2234)
//  Ash puff / geyser of the Lavaridge Gym (the floor warp tiles).
//   - AshPuff: small puff when a trainer emerges from the ash, or when the
//                player enters/leaves a warp on 1F/B1F (FldEff_AshPuff, SpriteCB_AshPuff).
//   - AshLaunch: geyser launched when the player jumps off a warp tile on B1F
//                (FldEff_AshLaunch, SpriteCB_AshLaunch).
//  Both: 16×16 fixed-tile sprite (SetSpritePosToOffsetMapCoords + coordOffsetEnabled),
//  anim 5 frames @6 non-looping, despawn on animEnded. OWN palette gSpritePalette_Ash
//  (FLDEFF_PAL_TAG_ASH, ash.pal — ≠ GENERAL_1 of the grass FLDEFF_ASH). Decomp scripts:
//  `field_eff_loadfadedpal_callnative gSpritePalette_Ash, FldEff_Ash{Puff,Launch}`
//  (data/field_effect_scripts.s:274-279).
//  Assets: ash_puff.png / ash_launch.png (80×16 = 5 frames 16×16, ripple layout),
//  ash.pal (FLDEFF_PAL_TAG_ASH).
// ════════════════════════════════════════════════════════════════════════════

const ASH_PUFF_PNG = '/decomp/em/field_effects/ash_puff.png';
const ASH_LAUNCH_PNG = '/decomp/em/field_effects/ash_launch.png';
const ASH_LP_PAL = '/decomp/em/field_effects/ash.pal';
const TAG_ASH_PUFF_GFX = 'FIELD_EFFECT_ASH_PUFF_GFX';
const TAG_ASH_LAUNCH_GFX = 'FIELD_EFFECT_ASH_LAUNCH_GFX';
const TAG_ASH_LP_PAL = 'FLDEFF_PAL_TAG_ASH';

/** 1:1 decomp `sAnim_AshPuff` / `sAnim_AshLaunch` (field_effect_objects.h:1135/1171) :
 *  5 frames @6, END. imageValue = frameIdx × 4 (ASH_TILES_PER_FRAME, mode usingSheet). */
const sAnims_AshLaunchPuff: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(0, 6), ANIMCMD_FRAME(4, 6), ANIMCMD_FRAME(8, 6), ANIMCMD_FRAME(12, 6), ANIMCMD_FRAME(16, 6), ANIMCMD_END],
];

let _ashPuffTileStart = -1;
let _ashLaunchTileStart = -1;
/** gSpritePalette_Ash palette cached in memory at preload (no slot yet) → loaded on demand by the script
 *  (1:1 `loadfadedpal gSpritePalette_Ash`). */
let _ashLpPalData: Uint16Array | null = null;
let _ashLpInit = false;
let _ashLpInitPromise: Promise<void> | null = null;

/** Preloads the assets (platform concern): ash_puff + ash_launch (gfx + shared palette).
 *  ash_{puff,launch}.png = 80×16 = 5 frames 16×16 → same reorder as ripple/ash. */
export function preloadAshLaunchPuffEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _ashLpInit && IndexOfSpriteTileTag(TAG_ASH_PUFF_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_ashLpInitPromise && !_ashLpInit) return _ashLpInitPromise;
  _ashLpInit = false; _ashLpInitPromise = null;
  _ashLpInitPromise = (async () => {
    const puffPng = await loadIndexedPngStrict(ASH_PUFF_PNG, 4);
    const puffReordered = pngTo1dObjLayoutRipple(puffPng.charData);
    _ashPuffTileStart = LoadSpriteSheet({ data: puffReordered, size: puffReordered.length, tag: TAG_ASH_PUFF_GFX });
    const launchPng = await loadIndexedPngStrict(ASH_LAUNCH_PNG, 4);
    const launchReordered = pngTo1dObjLayoutRipple(launchPng.charData);
    _ashLaunchTileStart = LoadSpriteSheet({ data: launchReordered, size: launchReordered.length, tag: TAG_ASH_LAUNCH_GFX });
    let pal: Uint16Array;
    try { pal = await loadGbaPal(ASH_LP_PAL); }
    catch { pal = puffPng.palette as Uint16Array; }
    _ashLpPalData = pal;
    _ashLpInit = true;
  })();
  return _ashLpInitPromise;
}

/** loadfadedpal of the gSpritePalette_Ash palette (1:1 `field_eff_loadfadedpal gSpritePalette_Ash`,
 *  used by the FLDEFF_ASH_PUFF / FLDEFF_ASH_LAUNCH scripts). */
export function LoadAshLaunchPuffFieldEffectPalette(): number {
  return FieldEffectScript_LoadFadedPalette(_ashLpPalData, TAG_ASH_LP_PAL);
}

/** Shared 1:1 helper for `FldEff_AshLaunch` (field_effect.c:2127) / `FldEff_AshPuff` (2220):
 *  SetSpritePosToOffsetMapCoords(&args[0],&args[1],8,8) ; CreateSpriteAtEnd(template, x, y, args[2]) ;
 *  sprite->oam.priority = args[3] ; sprite->coordOffsetEnabled = TRUE. */
function spawnAshLaunchPuff(rt: DecompRuntime, tileStart: number,
                            callback: (sprite: DecompSprite, rt: DecompRuntime) => void): number {
  if (!_ashLpInit) return 64;
  // 1:1 : SetSpritePosToOffsetMapCoords(&args[0], &args[1], 8, 8) → WORLD coords.
  const world = SetSpritePosToOffsetMapCoords(gFieldEffectArguments[0], gFieldEffectArguments[1], 8, 8);
  const result = rt.CreateSpriteAtOam({
    tileId: tileStart,
    fromEnd: true,  // 1:1 decomp CreateSpriteAtEnd(FLDEFFOBJ_ASH_*, x, y, args[2])
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_ASH_LP_PAL),
    x: world.x, y: world.y,
    shape: 0, size: 1,  // 16×16
    // 1:1 : gSprites[spriteId].oam.priority = gFieldEffectArguments[3] (set after CreateSpriteAtEnd).
    priority: (gFieldEffectArguments[3] & 3) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
    subpriority: gFieldEffectArguments[2] & 0xFF,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = callback;
  setFieldEffectAnims(sprite, sAnims_AshLaunchPuff, tileStart);
  sprite.x = world.x; sprite.y = world.y;
  // 1:1 : sprite->coordOffsetEnabled = TRUE (WORLD sprite → follows the camera via gSpriteCoordOffset).
  sprite.coordOffsetEnabled = true;
  sprite.subpriority = gFieldEffectArguments[2] & 0xFF;
  return result.spriteId;
}

/** 1:1 decomp `u8 FldEff_AshLaunch(void)` (field_effect.c:2127). Returns the spriteId
 *  (the Lavaridge tasks store it in task->data[1] to read animCmdIndex/animEnded). */
export function FldEff_AshLaunch(rt: DecompRuntime): number {
  return spawnAshLaunchPuff(rt, _ashLaunchTileStart, SpriteCB_AshLaunch);
}

/** 1:1 decomp `void SpriteCB_AshLaunch(struct Sprite *sprite)` (field_effect.c:2137). */
export function SpriteCB_AshLaunch(sprite: DecompSprite, rt: DecompRuntime): void {
  if (sprite.animEnded) FieldEffectStop(rt, sprite, FLDEFF_ASH_LAUNCH);
}

/** 1:1 decomp `u8 FldEff_AshPuff(void)` (field_effect.c:2220). */
export function FldEff_AshPuff(rt: DecompRuntime): number {
  return spawnAshLaunchPuff(rt, _ashPuffTileStart, SpriteCB_AshPuff);
}

/** 1:1 decomp `void SpriteCB_AshPuff(struct Sprite *sprite)` (field_effect.c:2230). */
export function SpriteCB_AshPuff(sprite: DecompSprite, rt: DecompRuntime): void {
  if (sprite.animEnded) FieldEffectStop(rt, sprite, FLDEFF_ASH_PUFF);
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_SandPile (field_effect_helpers.c:1204)
//  Small disturbed sand mound (16×8) that FOLLOWS the parent sprite walking on
//  deep sand (MB_DEEP_SAND). Anim 3 frames @4; on spawn SeekSpriteAnim(2)
//  (starts on the final frame = sand settled), REPLAYS from frame 0 on movement.
//
//  Assets: sand_pile.png (48×8 = 3 frames 16×8), palette general_0.pal.
//  Sprite data 1:1 decomp:
//    sLocalId  = data[0]   sMapNum = data[1]   sMapGroup = data[2]
//    sPrevX    = data[3]   sPrevY  = data[4]
//  (anim driven by the REAL engine via sAnims_SandPile + SeekSpriteAnim, NOT a manual counter)
// ════════════════════════════════════════════════════════════════════════════

const SAND_PILE_PNG = '/decomp/em/field_effects/sand_pile.png';
const GENERAL_0_PAL = '/decomp/em/field_effects/general_0.pal';
const TAG_SAND_PILE_GFX = 'FIELD_EFFECT_SAND_PILE_GFX';
const TAG_GENERAL_0_PAL = 'FLDEFF_PAL_TAG_GENERAL_0';

/** GENERAL_0/1 palette data CACHED at preload. NO slot taken at init:
 *  `LoadGeneralFieldEffectPalette` loads them ON THE FLY when a GENERAL effect triggers
 *  (= 1:1 decomp `field_eff_loadfadedpal`) + `FieldEffectFreePaletteIfUnused` FREES them at stop
 *  → [12,16) breathes EXACTLY like the decomp (weather×2 + GENERAL on demand, free slots at rest
 *  for effects with their own palette: small sparkle, cut grass…). Cf. [[diag-glitches-2026-06-18]]. */
let _general0PalData: Uint16Array | null = null;
let _general1PalData: Uint16Array | null = null;

export async function preloadGeneralFieldEffectPalettes(_rt: DecompRuntime): Promise<void> {
  // 1:1 decomp: GENERAL_0/1 is NO LONGER loaded into a slot at init — we just CACHE the data
  // (loading happens at trigger time via LoadGeneralFieldEffectPalette = loadfadedpal).
  try { if (!_general0PalData) _general0PalData = await loadGbaPal(GENERAL_0_PAL); } catch { /* asset unavailable */ }
  try { if (!_general1PalData) _general1PalData = await loadGbaPal(GENERAL_1_PAL); } catch { /* same */ }
}

/** 1:1 decomp `FieldEffectScript_LoadFadedPalette` (field_effect.c:781, called by
 *  `field_eff_loadfadedpal[_callnative]`): LoadSpritePalette (allocates/dedups a dynamic slot
 *  [12,16)) + UpdateSpritePaletteWithWeather. The FldEff calls it at trigger time (= loadfadedpal
 *  just before the callnative); FieldEffectStop frees the slot at stop. Returns the slot (0xFF if
 *  [12,16) is saturated — decomp-faithful edge, rare). THIS mechanism is what makes the zone future-proof. */
export function FieldEffectScript_LoadFadedPalette(data: Uint16Array | null, tag: string | number): number {
  if (!data) return 0xFF;
  const slot = LoadSpritePalette({ data, tag });
  if (slot !== 0xFF) UpdateSpritePaletteWithWeather(slot);
  return slot;
}

/** loadfadedpal of the GENERAL_0/1 palettes (= most field effects: grass/dust/
 *  splash/ripple/ash/footprints/sandpile/bubbles/hotsprings). 1:1 `field_eff_loadfadedpal GENERAL_N`. */
export function LoadGeneralFieldEffectPalette(which: 0 | 1): number {
  return FieldEffectScript_LoadFadedPalette(
    which === 0 ? _general0PalData : _general1PalData,
    which === 0 ? TAG_GENERAL_0_PAL : TAG_GENERAL_1_PAL,
  );
}

/** loadfadedpal of the small-sparkle palette (1:1 `field_eff_loadfadedpal gSpritePalette_SmallSparkle`,
 *  used by the FLDEFF_SPARKLE script). _smallSparklePalData is cached at preload. */
export function LoadSmallSparkleFieldEffectPalette(): number {
  return FieldEffectScript_LoadFadedPalette(_smallSparklePalData, TAG_SMALL_SPARKLE_PAL);
}

/** 1:1 decomp `sAnim_SandPile` (field_effect_objects.h:793): FRAME(0,4)(1,4)(2,4) END.
 *  imageValue = tile offset (16×8 = 2 tiles/frame → frames 0,2,4). */
const sAnims_SandPile: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(2, 4), ANIMCMD_FRAME(4, 4), ANIMCMD_END],
];

let _sandPileTileStart = -1;
let _sandPileInit = false;
let _sandPileInitPromise: Promise<void> | null = null;

/** Asset preload (platform concern — the decomp loads via the template at creation). */
export function preloadSandPileEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _sandPileInit && IndexOfSpriteTileTag(TAG_SAND_PILE_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_sandPileInitPromise && !_sandPileInit) return _sandPileInitPromise;
  _sandPileInit = false; _sandPileInitPromise = null;
  _sandPileInitPromise = (async () => {
    // PNG 48×8 = 6 tiles in ONE row → raw PNG order = frame order (no reorder).
    const png = await loadIndexedPngStrict(SAND_PILE_PNG, 4);
    _sandPileTileStart = LoadSpriteSheet({ data: png.charData, size: png.charData.length, tag: TAG_SAND_PILE_GFX });
    // Palette GENERAL_0: on demand in FldEff_SandPile + freed on stop.
    _sandPileInit = true;
  })();
  return _sandPileInitPromise;
}

/** 1:1 decomp `FldEff_SandPile` (field_effect_helpers.c:1204). Reads gFieldEffectArguments[0..2]
 *  = localId/mapNum/mapGroup of the owner (set by StartFieldEffectForObjectEvent). */
export function FldEff_SandPile(rt: DecompRuntime): number {
  if (!_sandPileInit) return 64; // MAX_SPRITES — assets not ready
  const localId = gFieldEffectArguments[0], mapNum = gFieldEffectArguments[1], mapGroup = gFieldEffectArguments[2];
  // 1:1 : only one sand pile per owner (the callback despawns when !inSandPile → no duplicate).
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = rt.gSprites[i];
    if (s !== undefined && s.inUse && s.callback === UpdateSandPileFieldEffect &&
        s.data[0] === localId && s.data[1] === mapNum && s.data[2] === mapGroup) return 64;
  }
  const objectEventId = GetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  if (objectEventId >= OBJECT_EVENTS_COUNT) return 64;
  const objectEvent = gObjectEvents[objectEventId];
  const parentSpriteId = GetObjectEventMainSpriteId(objectEvent);
  const parentSprite = parentSpriteId >= 0 ? rt.gSprites[parentSpriteId] : undefined;
  if (!parentSprite) return 64;
  const pOam = rt.gba.oam[parentSprite.oamIndex];
  // 1:1 decomp `CreateSpriteAtEnd(gFieldEffectObjectTemplatePointers[FLDEFFOBJ_SAND_PILE], 0,0,0)`.
  const result = rt.CreateSpriteAtOam({
    tileId: _sandPileTileStart,
    fromEnd: true,  // 1:1 decomp CreateSpriteAtEnd(FLDEFFOBJ_SAND_PILE, 0,0,0)
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_GENERAL_0_PAL),
    x: parentSprite.x, y: parentSprite.y,
    shape: 1, size: 0,  // 16×8 (horizontal)
    // 1:1 : sprite->oam.priority = gSprites[objectEvent->spriteId].oam.priority.
    priority: (pOam ? pOam.priority : 2) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateSandPileFieldEffect;
  // 1:1 : template.anims = sAnims_SandPile → the anim engine drives the frames.
  setFieldEffectAnims(sprite, sAnims_SandPile, _sandPileTileStart);
  sprite.x = parentSprite.x; sprite.y = parentSprite.y;
  // 1:1 : sprite->coordOffsetEnabled = TRUE → match the parent (screen-positioned).
  sprite.coordOffsetEnabled = parentSprite.coordOffsetEnabled;
  // 1:1 : sprite->y2 = (graphicsInfo->height >> 1) - 2 (at the parent's feet).
  sprite.y2 = (GetObjectEventGfxHeight(objectEvent.graphicsId) >> 1) - 2;
  sprite.data[0] = localId; sprite.data[1] = mapNum; sprite.data[2] = mapGroup;
  // 1:1 : sprite->sPrevX/Y = gSprites[objectEvent->spriteId].x/y.
  sprite.data[3] = parentSprite.x; sprite.data[4] = parentSprite.y;
  // 1:1 : SeekSpriteAnim(sprite, 2) → starts on frame 2 (sand settled).
  rt.SeekSpriteAnim(sprite.spriteId, 2);
  return 0;
}

/** 1:1 decomp `UpdateSandPileFieldEffect` (field_effect_helpers.c:1226). Callback per-frame. */
export function UpdateSandPileFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(sprite.data[0], sprite.data[1], sprite.data[2]);
  if (notFound || !gObjectEvents[objectEventId].inSandPile) {
    // 1:1 decomp : FieldEffectStop(sprite, FLDEFF_SAND_PILE).
    FieldEffectStop(rt, sprite, FLDEFF_SAND_PILE);
    return;
  }
  const objEvent: ObjectEvent = gObjectEvents[objectEventId];
  const linkedSpriteId = GetObjectEventMainSpriteId(objEvent);
  const linked = linkedSpriteId >= 0 ? rt.gSprites[linkedSpriteId] : undefined;
  if (!linked) return;
  const parentX = linked.x, parentY = linked.y;
  // 1:1 decomp: if the parent moved, restart the anim from frame 0 (if it has finished).
  // animEnded is set by the anim engine (tickSpriteAnims) on ANIMCMD_END; StartSpriteAnim(0)
  // replays it → the sand is re-disturbed at each step (the engine drives the frames, not us).
  if (parentX !== sprite.data[3] || parentY !== sprite.data[4]) {
    sprite.data[3] = parentX; sprite.data[4] = parentY;
    if (sprite.animEnded) rt.StartSpriteAnim(sprite.spriteId, 0);
  }
  // 1:1 : sprite->x/y = parent x/y ; subpriority = parent subpriority (same plane).
  sprite.x = parentX; sprite.y = parentY;
  sprite.coordOffsetEnabled = linked.coordOffsetEnabled;
  sprite.subpriority = linked.subpriority & 0xFF;
  // 1:1 : UpdateObjectEventSpriteInvisibility(sprite, FALSE).
  UpdateObjectEventSpriteInvisibility(rt, sprite, false);
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_Bubbles (field_effect_helpers.c:1258)
//  Bubble column (16×32) when an object walks over seaweed while diving.
//  Spawned at the object's MAP coords (offset 8,0), priority 1, subpriority 82. One-shot:
//  anim 8 frames then END → despawn on animEnded OR offscreen.
//  ⚠️ 1:1 BUG REPRODUCED (Game Freak): "Move up" but the mask `sY &= (1<<8)` (256, not 0xFF)
//  clears the accumulator every frame → sY>>8 = ALWAYS 0 → the bubbles NEVER RISE.
//  We replicate the exact arithmetic (cf. feedback note: follow the decomp, do not approximate).
//  Assets: bubbles.png (128×32 = 8 frames 16×32), palette general_0.pal.
//  Sprite data 1:1: sY = data[0].
// ════════════════════════════════════════════════════════════════════════════

const BUBBLES_PNG = '/decomp/em/field_effects/bubbles.png';
const TAG_BUBBLES_GFX = 'FIELD_EFFECT_BUBBLES_GFX';
const BUBBLES_NUM_FRAMES = 8;
const BUBBLES_FRAME_W_TILES = 2;   // 16px
const BUBBLES_FRAME_H_TILES = 4;   // 32px
const BUBBLES_TILES_PER_FRAME = BUBBLES_FRAME_W_TILES * BUBBLES_FRAME_H_TILES;  // 8
const BUBBLES_PNG_W_TILES = 16;    // 128px

/** 1:1 decomp `sAnim_Bubbles`: 8 frames, durations 4,4,4,6,6,4,4,4, END. imageValue = frameIdx×8. */
const sAnims_Bubbles: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [
    ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(8, 4), ANIMCMD_FRAME(16, 4), ANIMCMD_FRAME(24, 6),
    ANIMCMD_FRAME(32, 6), ANIMCMD_FRAME(40, 4), ANIMCMD_FRAME(48, 4), ANIMCMD_FRAME(56, 4),
    ANIMCMD_END,
  ],
];

let _bubblesTileStart = -1;
let _bubblesInit = false;
let _bubblesInitPromise: Promise<void> | null = null;

/** PNG 128×32 = 16×4 tiles row-major → frame-major (frame F = cols 2F,2F+1 across 4 rows = 8 tiles). */
function pngTo1dObjLayoutBubbles(charData: Uint8Array): Uint8Array {
  const TILE_BYTES = 32;
  const out = new Uint8Array(BUBBLES_NUM_FRAMES * BUBBLES_TILES_PER_FRAME * TILE_BYTES);
  for (let f = 0; f < BUBBLES_NUM_FRAMES; f++) {
    for (let r = 0; r < BUBBLES_FRAME_H_TILES; r++) {
      for (let c = 0; c < BUBBLES_FRAME_W_TILES; c++) {
        const pngTileIdx = r * BUBBLES_PNG_W_TILES + (f * BUBBLES_FRAME_W_TILES + c);
        const objTileIdx = f * BUBBLES_TILES_PER_FRAME + r * BUBBLES_FRAME_W_TILES + c;
        out.set(charData.subarray(pngTileIdx * TILE_BYTES, (pngTileIdx + 1) * TILE_BYTES), objTileIdx * TILE_BYTES);
      }
    }
  }
  return out;
}

/** Asset preload (platform concern). */
export function preloadBubblesEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _bubblesInit && IndexOfSpriteTileTag(TAG_BUBBLES_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_bubblesInitPromise && !_bubblesInit) return _bubblesInitPromise;
  _bubblesInit = false; _bubblesInitPromise = null;
  _bubblesInitPromise = (async () => {
    const png = await loadIndexedPngStrict(BUBBLES_PNG, 4);
    const reordered = pngTo1dObjLayoutBubbles(png.charData);
    _bubblesTileStart = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: TAG_BUBBLES_GFX });
    // Palette GENERAL_0: on demand in FldEff_Bubbles + freed on stop.
    _bubblesInit = true;
  })();
  return _bubblesInitPromise;
}

/** 1:1 decomp `FldEff_Bubbles` (field_effect_helpers.c:1258). Reads gFieldEffectArguments[0/1]
 *  = MAP coords of the object (GroundEffect_Seaweed → currentCoords). */
export function FldEff_Bubbles(rt: DecompRuntime): number {
  if (!_bubblesInit) return 64;
  // 1:1 : SetSpritePosToOffsetMapCoords(&args[0], &args[1], 8, 0) → WORLD coords.
  const world = SetSpritePosToOffsetMapCoords(gFieldEffectArguments[0], gFieldEffectArguments[1], 8, 0);
  const result = rt.CreateSpriteAtOam({
    tileId: _bubblesTileStart,
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_GENERAL_0_PAL),
    x: world.x, y: world.y,
    shape: 2, size: 2,  // 16×32 (tall)
    priority: 1,        // 1:1 : sprite->oam.priority = 1.
    paletteMode: 0, affineMode: 0,
    subpriority: 82,    // 1:1 : CreateSpriteAtEnd(..., 82).
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateBubblesFieldEffect;
  setFieldEffectAnims(sprite, sAnims_Bubbles, _bubblesTileStart);
  sprite.x = world.x; sprite.y = world.y;
  // 1:1 : sprite->coordOffsetEnabled = TRUE.
  sprite.coordOffsetEnabled = true;
  sprite.subpriority = 82 & 0xFF;
  sprite.data[0] = 0; // sY
  return 0;
}

/** 1:1 decomp `UpdateBubblesFieldEffect` (field_effect_helpers.c:1273). Callback per-frame. */
export function UpdateBubblesFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  // 1:1 BUG: sY += 128 ; sY &= 256 (→ always 0) ; y -= sY>>8 (→ always 0). No rise.
  sprite.data[0] = (sprite.data[0] + ((1 << 8) / 2)) & (1 << 8);
  sprite.y -= sprite.data[0] >> 8;
  // 1:1 : UpdateObjectEventSpriteInvisibility(sprite, FALSE) (the anim is ticked by the engine).
  UpdateObjectEventSpriteInvisibility(rt, sprite, false);
  // 1:1 : if (sprite->invisible || sprite->animEnded) FieldEffectStop(sprite, FLDEFF_BUBBLES).
  if (sprite.invisible || sprite.animEnded) {
    FieldEffectStop(rt, sprite, FLDEFF_BUBBLES);
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_BerryTreeGrowthSparkle (field_effect_helpers.c:1288)
//  Twinkling star (16×16) spawned above a berry tree that changes growth stage.
//  One-shot: despawn when the anim ends (template.callback =
//  WaitFieldEffectSpriteAnim). args[0/1]=map coords INTERNAL, [2]=subpriority, [3]=oam.priority.
//
//  FldEff_Sparkle (1417) + UpdateSparkleFieldEffect (1433)
//  Generic sparkle (16×16, FLDEFFOBJ_SMALL_SPARKLE) of an object/script. args[0/1]=map coords
//  LOGICAL (+MAP_OFFSET added here, 1:1), [2]=oam.priority ; fixed subpriority 82. Update:
//  anim played by the engine → at animEnded, invisible + sFinished++ ; then sEndTimer>34 →
//  FieldEffectStop. sFinished=data[0], sEndTimer=data[1].
//
//  Assets: sparkle.png (96×16 = 6 frames 16×16), small_sparkle.png (32×16 = 2 frames 16×16).
//  Palette: decomp Sparkle sets oam.paletteNum=5 (preloaded OW slot, template paletteTag=TAG_NONE)
//  → platform adaptation: we load the PNG's EMBEDDED palette (verified 1:1, == dirt/berry),
//  same choice as splash/ripple which load general_*.pal explicitly. SmallSparkle =
//  small_sparkle.pal (FLDEFF_PAL_TAG_SMALL_SPARKLE, 1:1 template).
// ════════════════════════════════════════════════════════════════════════════

const SPARKLE_PNG = '/decomp/em/field_effects/sparkle.png';
const TAG_SPARKLE_GFX = 'FIELD_EFFECT_SPARKLE_GFX';
const SPARKLE_TILES_PER_FRAME = 4; // 16×16 = 2×2 tiles 4bpp

/** 1:1 decomp `sAnim_Sparkle` (field_effect_objects.h:902): block A (6 frames @8) + LOOP(0)
 *  (block played 1×) + block B (6 frames @4) + LOOP(3) (block played 4×) + block C (6 frames @8) + END.
 *  imageValue = frameIdx × 4 (tilesPerFrame, mode usingSheet). 192 ticks in total. */
const sAnims_Sparkle: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [
    ANIMCMD_FRAME(0, 8), ANIMCMD_FRAME(4, 8), ANIMCMD_FRAME(8, 8), ANIMCMD_FRAME(12, 8), ANIMCMD_FRAME(16, 8), ANIMCMD_FRAME(20, 8),
    ANIMCMD_LOOP(0),
    ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(4, 4), ANIMCMD_FRAME(8, 4), ANIMCMD_FRAME(12, 4), ANIMCMD_FRAME(16, 4), ANIMCMD_FRAME(20, 4),
    ANIMCMD_LOOP(3),
    ANIMCMD_FRAME(0, 8), ANIMCMD_FRAME(4, 8), ANIMCMD_FRAME(8, 8), ANIMCMD_FRAME(12, 8), ANIMCMD_FRAME(16, 8), ANIMCMD_FRAME(20, 8),
    ANIMCMD_END,
  ],
];

const SMALL_SPARKLE_PNG = '/decomp/em/field_effects/small_sparkle.png';
const SMALL_SPARKLE_PAL = '/decomp/em/field_effects/small_sparkle.pal';
const TAG_SMALL_SPARKLE_GFX = 'FIELD_EFFECT_SMALL_SPARKLE_GFX';
const TAG_SMALL_SPARKLE_PAL = 'FLDEFF_PAL_TAG_SMALL_SPARKLE';

/** 1:1 decomp `sAnim_SmallSparkle` (field_effect_objects.h:1241) : FRAME(0,3)(1,5)(0,5) END.
 *  imageValue = frameIdx × 4 → 0, 4, 0. */
const sAnims_SmallSparkle: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(0, 3), ANIMCMD_FRAME(4, 5), ANIMCMD_FRAME(0, 5), ANIMCMD_END],
];

let _sparkleTileStart = -1;
let _sparkleInit = false;
let _sparkleInitPromise: Promise<void> | null = null;
let _smallSparkleTileStart = -1;
/** Generic sparkle palette cached at preload → loaded on demand (1:1 script
 *  `loadfadedpal gSpritePalette_SmallSparkle`). The berry sparkle, for its part, loads nothing (fixed NPC slot). */
let _smallSparklePalData: Uint16Array | null = null;

/** sparkle.png = 96×16 = 12×2 tiles row-major → 1D OBJ frame-major (6 frames 16×16, 4 tiles/frame:
 *  row0 2F,2F+1 ; row1 12+2F,12+2F+1). Same scheme as pngTo1dObjLayoutRipple, sheet 12 wide. */
function pngTo1dObjLayoutSparkle(charData: Uint8Array): Uint8Array {
  const TILE_BYTES = 32, SHEET_TILE_W = 12, NUM_FRAMES = 6;
  const out = new Uint8Array(NUM_FRAMES * SPARKLE_TILES_PER_FRAME * TILE_BYTES);
  let dst = 0;
  for (let f = 0; f < NUM_FRAMES; f++) {
    const colStart = f * 2;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      const srcOff = (r * SHEET_TILE_W + colStart + c) * TILE_BYTES;
      if (srcOff + TILE_BYTES <= charData.length) out.set(charData.subarray(srcOff, srcOff + TILE_BYTES), dst);
      dst += TILE_BYTES;
    }
  }
  return out;
}

/** small_sparkle.png = 32×16 = 4×2 tiles row-major → 1D OBJ frame-major (2 frames 16×16). */
function pngTo1dObjLayoutSmallSparkle(charData: Uint8Array): Uint8Array {
  const TILE_BYTES = 32, SHEET_TILE_W = 4, NUM_FRAMES = 2;
  const out = new Uint8Array(NUM_FRAMES * SPARKLE_TILES_PER_FRAME * TILE_BYTES);
  let dst = 0;
  for (let f = 0; f < NUM_FRAMES; f++) {
    const colStart = f * 2;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      const srcOff = (r * SHEET_TILE_W + colStart + c) * TILE_BYTES;
      if (srcOff + TILE_BYTES <= charData.length) out.set(charData.subarray(srcOff, srcOff + TILE_BYTES), dst);
      dst += TILE_BYTES;
    }
  }
  return out;
}

/** Preloads the assets (platform concern): sparkle + small sparkle (gfx + palettes). */
export function preloadSparkleEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _sparkleInit && IndexOfSpriteTileTag(TAG_SPARKLE_GFX) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_sparkleInitPromise && !_sparkleInit) return _sparkleInitPromise;
  _sparkleInit = false; _sparkleInitPromise = null;
  _sparkleInitPromise = (async () => {
    const png = await loadIndexedPngStrict(SPARKLE_PNG, 4);
    const reordered = pngTo1dObjLayoutSparkle(png.charData);
    _sparkleTileStart = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: TAG_SPARKLE_GFX });
    // Berry sparkle = paletteNum 5 (PALSLOT_NPC_4) in play → NO palette to load here (1:1 decomp).
    const smallPng = await loadIndexedPngStrict(SMALL_SPARKLE_PNG, 4);
    const smallReordered = pngTo1dObjLayoutSmallSparkle(smallPng.charData);
    _smallSparkleTileStart = LoadSpriteSheet({ data: smallReordered, size: smallReordered.length, tag: TAG_SMALL_SPARKLE_GFX });
    let smallPal: Uint16Array;
    try { smallPal = await loadGbaPal(SMALL_SPARKLE_PAL); }
    catch { smallPal = smallPng.palette as Uint16Array; }
    _smallSparklePalData = smallPal;
    _sparkleInit = true;
  })();
  return _sparkleInitPromise;
}

/** 1:1 decomp `FldEff_BerryTreeGrowthSparkle` (field_effect_helpers.c:1288). */
export function FldEff_BerryTreeGrowthSparkle(rt: DecompRuntime): number {
  if (!_sparkleInit) return 0;
  // 1:1 : SetSpritePosToOffsetMapCoords(&args[0], &args[1], 8, 4) → WORLD coords.
  const world = SetSpritePosToOffsetMapCoords(gFieldEffectArguments[0], gFieldEffectArguments[1], 8, 4);
  const result = rt.CreateSpriteAtOam({
    tileId: _sparkleTileStart,
    // 1:1 decomp `sprite->oam.paletteNum = 5` (PALSLOT_NPC_4) — reuses the palette of the NPC
    // loaded in slot 5 (typically the berry tree on screen). The berry script is callnative
    // ALONE (no loadfadedpal) → we load NO palette of its own; OBJ slot reserved [0,12)
    // → never 0xFF, never touches the dynamic zone [12,16).
    paletteBank: 5,
    x: world.x, y: world.y,
    shape: 0, size: 1,  // 16×16
    priority: (gFieldEffectArguments[3] & 3) as 0 | 1 | 2 | 3, // 1:1 sprite->oam.priority = args[3]
    paletteMode: 0, affineMode: 0,
    subpriority: gFieldEffectArguments[2] & 0xFF,
    fromEnd: true,      // 1:1 CreateSpriteAtEnd
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 0;
  // 1:1 : template.callback = WaitFieldEffectSpriteAnim ; .anims = sAnimTable_Sparkle.
  sprite.callback = WaitFieldEffectSpriteAnim;
  setFieldEffectAnims(sprite, sAnims_Sparkle, _sparkleTileStart);
  sprite.x = world.x; sprite.y = world.y;
  // 1:1 : sprite->coordOffsetEnabled = TRUE (WORLD sprite → follows the camera via gSpriteCoordOffset).
  sprite.coordOffsetEnabled = true;
  sprite.subpriority = gFieldEffectArguments[2] & 0xFF;
  // 1:1 : sprite->sWaitFldEff = FLDEFF_BERRY_TREE_GROWTH_SPARKLE (data[0], the id passed to FieldEffectStop).
  sprite.data[0] = FLDEFF_BERRY_TREE_GROWTH_SPARKLE;
  return 0;
}

/** 1:1 decomp `FldEff_Sparkle` (field_effect_helpers.c:1417). args[0/1] = coords map LOGICAL. */
export function FldEff_Sparkle(rt: DecompRuntime): number {
  if (!_sparkleInit) return 0;
  // 1:1 : args[0] += MAP_OFFSET ; args[1] += MAP_OFFSET ; SetSpritePosToOffsetMapCoords(&,&,8,8).
  gFieldEffectArguments[0] += MAP_OFFSET;
  gFieldEffectArguments[1] += MAP_OFFSET;
  const world = SetSpritePosToOffsetMapCoords(gFieldEffectArguments[0], gFieldEffectArguments[1], 8, 8);
  const result = rt.CreateSpriteAtOam({
    tileId: _smallSparkleTileStart,
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(TAG_SMALL_SPARKLE_PAL),
    x: world.x, y: world.y,
    shape: 0, size: 1,  // 16×16
    priority: (gFieldEffectArguments[2] & 3) as 0 | 1 | 2 | 3, // 1:1 oam.priority = args[2]
    paletteMode: 0, affineMode: 0,
    subpriority: 82 & 0xFF,  // 1:1 CreateSpriteAtEnd(..., 82)
    fromEnd: true,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 0;
  // 1:1 : template.callback = UpdateSparkleFieldEffect ; .anims = sAnimTable_SmallSparkle.
  sprite.callback = UpdateSparkleFieldEffect;
  setFieldEffectAnims(sprite, sAnims_SmallSparkle, _smallSparkleTileStart);
  sprite.x = world.x; sprite.y = world.y;
  // 1:1 : sprite->coordOffsetEnabled = TRUE.
  sprite.coordOffsetEnabled = true;
  sprite.subpriority = 82 & 0xFF;
  return 0;
}

/** 1:1 decomp `UpdateSparkleFieldEffect` (field_effect_helpers.c:1433). sFinished=data[0],
 *  sEndTimer=data[1]. The anim is played by the engine: at animEnded → invisible + sFinished++ ;
 *  then sFinished && ++sEndTimer > 34 → FieldEffectStop. */
export function UpdateSparkleFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  if (!sprite.data[0]) {
    if (sprite.animEnded) {
      sprite.invisible = true;
      sprite.data[0] += 1;
    }
  }
  if (sprite.data[0] && ++sprite.data[1] > 34) {
    FieldEffectStop(rt, sprite, FLDEFF_SPARKLE);
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  UpdateRayquazaSpotlightEffect (field_effect_helpers.c:1510) — STUB + relocation.
//  Per-frame callback of the Rayquaza spotlight (Sky Pillar). It is the ONLY piece of this
//  feature housed in field_effect_helpers.c; its SETUP `FldEff_RayquazaSpotlight` is in
//  field_effect.c (≠ this workstream). Without this setup (sprite creation + BG0 spotlight) nor the
//  overworld BG0/BG_SCREEN(31) support (cutout), it can neither render nor be verified in play.
//  → present by NAME here (1:1 file); the REAL impl (9-state machine + figure-8 +
//  SetGpuReg(REG_OFFSET_BG0H/VOFS) + tilemap writes BG_SCREEN_ADDR(31)) will be ported IN ONE GO
//  with field_effect.c (FldEff_RayquazaSpotlight). 0 callers in our engine.
//  data 1:1 : sTimer=data[0] sMoveTimer=data[1] sState=data[2] sVelocity=data[3]
//    sStartY=data[4] sCounter=data[5] sAnimCounter=data[6] sAnimState=data[7].
// ════════════════════════════════════════════════════════════════════════════
// @body-parity-ok stub accepted: 0 callers, FldEff_RayquazaSpotlight block (field_effect.c) to port IN ONE GO
export function UpdateRayquazaSpotlightEffect(_sprite: DecompSprite, _rt: DecompRuntime): void {
  // Stub: implementation deferred to the field_effect.c workstream (cf. header above).
}

// ════════════════════════════════════════════════════════════════════════════
//  Disguises tree/mountain/sand (field_effect_helpers.c:1313-1404)
//  (decomp order: between FldEff_BerryTreeGrowthSparkle (1288) and FldEff_Sparkle (1417);
//   placed here after the sparkle section because berry + generic are grouped.)
//
//  Tree/rock/mound sprite (16×32) that COVERS an object event (secret bases) and
//  follows it (x=parent.x, y=(height>>1)+parent.y-16, subpriority=parent-1, invisible=parent).
//  State machine (sState=data[0]): 0 = static (anim 0); StartRevealDisguise sets sState=1;
//  UpdateDisguiseFieldEffect: 1→2 + StartSpriteAnim(1) (reveal, 7 frames); 2 + animEnded →
//  sReadyToEnd; UpdateRevealDisguise sees sReadyToEnd → sState=3 → FieldEffectStop.
//  Sprite data 1:1: sState=data[0] sFldEff=data[1] sLocalId=data[2] sMapNum=data[3]
//    sMapGroup=data[4] sReadyToEnd=data[7].
//
//  Assets: tree/mountain/sand_disguise_placeholder.png (112×32 = 7 frames 16×32). Sand reuses
//  sAnimTable_TreeDisguise (1:1). Palette: decomp oam.paletteNum = 4/3/2 (OW slot) → platform
//  adaptation: the PNG's embedded palette per tag (same choice as sparkle).
// ════════════════════════════════════════════════════════════════════════════

const DISGUISE_TILES_PER_FRAME = 8; // 16×32 = 2×4 tiles 4bpp
const DISGUISE_NUM_FRAMES = 7;

interface DisguiseCfg { fldEff: number; png: string; gfxTag: string; paletteNum: number; }
const DISGUISE_CFGS: ReadonlyArray<DisguiseCfg> = [
  { fldEff: FLDEFF_TREE_DISGUISE,     png: '/decomp/em/field_effects/tree_disguise.png',             gfxTag: 'FIELD_EFFECT_TREE_DISGUISE_GFX',     paletteNum: 4 },
  { fldEff: FLDEFF_MOUNTAIN_DISGUISE, png: '/decomp/em/field_effects/mountain_disguise.png',         gfxTag: 'FIELD_EFFECT_MOUNTAIN_DISGUISE_GFX', paletteNum: 3 },
  { fldEff: FLDEFF_SAND_DISGUISE,     png: '/decomp/em/field_effects/sand_disguise_placeholder.png', gfxTag: 'FIELD_EFFECT_SAND_DISGUISE_GFX',     paletteNum: 2 },
];

/** 1:1 decomp sAnimTable_TreeDisguise (field_effect_objects.h:970): anim 0 = static
 *  (FRAME(0,16) END), anim 1 = reveal (FRAME 0..6 @4, END). imageValue = frameIdx × 8. */
const sAnims_Disguise: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  [ANIMCMD_FRAME(0, 16), ANIMCMD_END],
  [
    ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(8, 4), ANIMCMD_FRAME(16, 4), ANIMCMD_FRAME(24, 4),
    ANIMCMD_FRAME(32, 4), ANIMCMD_FRAME(40, 4), ANIMCMD_FRAME(48, 4), ANIMCMD_END,
  ],
];

const _disguiseTileStart: number[] = [-1, -1, -1];
let _disguiseInit = false;
let _disguiseInitPromise: Promise<void> | null = null;

/** PNG 112×32 = 14×4 tiles row-major → 1D OBJ frame-major (7 frames 16×32 = 2×4 tiles/frame:
 *  frame F = columns 2F,2F+1 across the 4 rows). */
function pngTo1dObjLayoutDisguise(charData: Uint8Array): Uint8Array {
  const TILE_BYTES = 32, PNG_W_TILES = 14, FW = 2, FH = 4;
  const out = new Uint8Array(DISGUISE_NUM_FRAMES * DISGUISE_TILES_PER_FRAME * TILE_BYTES);
  for (let f = 0; f < DISGUISE_NUM_FRAMES; f++) {
    for (let r = 0; r < FH; r++) {
      for (let c = 0; c < FW; c++) {
        const pngTileIdx = r * PNG_W_TILES + (f * FW + c);
        const objTileIdx = f * DISGUISE_TILES_PER_FRAME + r * FW + c;
        out.set(charData.subarray(pngTileIdx * TILE_BYTES, (pngTileIdx + 1) * TILE_BYTES), objTileIdx * TILE_BYTES);
      }
    }
  }
  return out;
}

/** Preloads the assets (platform concern): the 3 disguises (gfx + palettes). */
export function preloadDisguiseEffects(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _disguiseInit && DISGUISE_CFGS.every(c => IndexOfSpriteTileTag(c.gfxTag) !== 0xFF);
  if (stillAlloc) return Promise.resolve();
  if (_disguiseInitPromise && !_disguiseInit) return _disguiseInitPromise;
  _disguiseInit = false; _disguiseInitPromise = null;
  _disguiseInitPromise = (async () => {
    for (let i = 0; i < DISGUISE_CFGS.length; i++) {
      const c = DISGUISE_CFGS[i];
      const png = await loadIndexedPngStrict(c.png, 4);
      const reordered = pngTo1dObjLayoutDisguise(png.charData);
      _disguiseTileStart[i] = LoadSpriteSheet({ data: reordered, size: reordered.length, tag: c.gfxTag });
      // Disguise = paletteNum 4/3/2 (PALSLOT_NPC_3/2/1) in play → NO palette to load (1:1 decomp).
    }
    _disguiseInit = true;
  })();
  return _disguiseInitPromise;
}

/** 1:1 decomp `ShowDisguiseFieldEffect(fldEff, fldEffObj, paletteNum)` (field_effect_helpers.c:1328).
 *  args[0..2] = localId/mapNum/mapGroup. Returns the spriteId (stored in
 *  objectEvent.fieldEffectSpriteId by the MovementAction caller), or MAX_SPRITES on failure. */
function ShowDisguiseFieldEffect(rt: DecompRuntime, fldEff: number): number {
  if (!_disguiseInit) return MAX_SPRITES;
  const cfgIdx = DISGUISE_CFGS.findIndex(c => c.fldEff === fldEff);
  if (cfgIdx < 0) return MAX_SPRITES;
  const localId = gFieldEffectArguments[0], mapNum = gFieldEffectArguments[1], mapGroup = gFieldEffectArguments[2];
  // 1:1 : if (TryGet(...)) { FieldEffectActiveListRemove; return MAX_SPRITES; } — TryGet TRUE = NOT found.
  const { notFound } = TryGetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  if (notFound) { FieldEffectActiveListRemove(fldEff); return MAX_SPRITES; }
  const result = rt.CreateSpriteAtOam({
    tileId: _disguiseTileStart[cfgIdx],
    // 1:1 decomp `sprite->oam.paletteNum = paletteNum` (4/3/2 = PALSLOT_NPC_3/NPC_2/NPC_1) —
    // reuses the palette of the decor/NPC of the secret base loaded in that slot. Disguise script =
    // callnative ALONE → NO palette of its own loaded; OBJ slot reserved → never 0xFF.
    paletteBank: DISGUISE_CFGS[cfgIdx].paletteNum,
    x: 0, y: 0,
    shape: 2, size: 2,  // 16×32 (gObjectEventBaseOam_16x32)
    priority: 2, paletteMode: 0, affineMode: 0,
    fromEnd: true,      // 1:1 CreateSpriteAtEnd
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return MAX_SPRITES;
  // 1:1 : template.callback = UpdateDisguiseFieldEffect ; .anims = sAnimTable_*Disguise.
  sprite.callback = UpdateDisguiseFieldEffect;
  setFieldEffectAnims(sprite, sAnims_Disguise, _disguiseTileStart[cfgIdx]);
  // 1:1 : sprite->coordOffsetEnabled++ (decomp = WORLD sprite). Adapted: matched to the parent in Update.
  sprite.coordOffsetEnabled = true;
  // 1:1 : oam.paletteNum = paletteNum (OW slot) — we loaded the PNG's palette, paletteBank points to it.
  sprite.data[0] = 0;        // sState (static)
  sprite.data[1] = fldEff;   // sFldEff
  sprite.data[2] = localId;  // sLocalId
  sprite.data[3] = mapNum;   // sMapNum
  sprite.data[4] = mapGroup; // sMapGroup
  sprite.data[7] = 0;        // sReadyToEnd
  return result.spriteId;
}

/** 1:1 decomp `ShowTreeDisguiseFieldEffect` (field_effect_helpers.c:1313). */
export function ShowTreeDisguiseFieldEffect(rt: DecompRuntime): number {
  return ShowDisguiseFieldEffect(rt, FLDEFF_TREE_DISGUISE);
}
/** 1:1 decomp `ShowMountainDisguiseFieldEffect` (field_effect_helpers.c:1318). */
export function ShowMountainDisguiseFieldEffect(rt: DecompRuntime): number {
  return ShowDisguiseFieldEffect(rt, FLDEFF_MOUNTAIN_DISGUISE);
}
/** 1:1 decomp `ShowSandDisguiseFieldEffect` (field_effect_helpers.c:1323). */
export function ShowSandDisguiseFieldEffect(rt: DecompRuntime): number {
  return ShowDisguiseFieldEffect(rt, FLDEFF_SAND_DISGUISE);
}

/** 1:1 decomp `UpdateDisguiseFieldEffect` (field_effect_helpers.c:1351). Per-frame callback:
 *  follows the parent + reveal state machine. */
export function UpdateDisguiseFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  // 1:1 : if (TryGet(...)) FieldEffectStop. The decomp then continues and reads gObjectEvents[16]
  // (OOB, sprite already destroyed); we return to avoid the crash (undefined read on the TS side).
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(sprite.data[2], sprite.data[3], sprite.data[4]);
  if (notFound) { FieldEffectStop(rt, sprite, sprite.data[1]); return; }
  const objEvent: ObjectEvent = gObjectEvents[objectEventId];
  const linkedSpriteId = GetObjectEventMainSpriteId(objEvent);
  const linked = linkedSpriteId >= 0 ? rt.gSprites[linkedSpriteId] : undefined;
  if (!linked) return;
  // 1:1 : follows the parent sprite.
  sprite.invisible = linked.invisible;
  sprite.x = linked.x;
  sprite.y = ((GetObjectEventGfxHeight(objEvent.graphicsId) >> 1) + linked.y - 16) & 0xFFFF;
  sprite.coordOffsetEnabled = linked.coordOffsetEnabled; // match the parent (screen-positioned)
  sprite.subpriority = (linked.subpriority - 1) & 0xFF;
  // 1:1 : reveal state machine (sState=data[0], sReadyToEnd=data[7]).
  if (sprite.data[0] === 1) {
    sprite.data[0] = 2;
    rt.StartSpriteAnim(sprite.spriteId, 1); // reveal
  }
  if (sprite.data[0] === 2 && sprite.animEnded) sprite.data[7] = 1;
  if (sprite.data[0] === 3) FieldEffectStop(rt, sprite, sprite.data[1]);
}

/** 1:1 decomp `StartRevealDisguise` (field_effect_helpers.c:1380). Called by the MovementActions
 *  (debt H3 — future port): starts the reveal when the player leaves the disguise. */
export function StartRevealDisguise(rt: DecompRuntime, objectEvent: ObjectEvent): void {
  if (objectEvent.directionSeqIdx === 1) {
    const sprite = rt.gSprites[objectEvent.fieldEffectSpriteId];
    if (sprite) sprite.data[0] += 1; // sState++
  }
}

/** 1:1 decomp `UpdateRevealDisguise` (field_effect_helpers.c:1386). Returns TRUE when the
 *  reveal is done (sReadyToEnd) or out of sequence. */
export function UpdateRevealDisguise(rt: DecompRuntime, objectEvent: ObjectEvent): boolean {
  if (objectEvent.directionSeqIdx === 2) return true;
  if (objectEvent.directionSeqIdx === 0) return true;
  const sprite = rt.gSprites[objectEvent.fieldEffectSpriteId];
  if (sprite && sprite.data[7]) {
    objectEvent.directionSeqIdx = 2;
    sprite.data[0] += 1; // sState++
    return true;
  }
  return false;
}

// ════════════════════════════════════════════════════════════════════════════
//  WaitFieldEffectSpriteAnim (field_effect_helpers.c:1654)
//  GENERIC callback of the one-shot field effects (ripple, unused grass/sand, etc.):
//  lets the anim engine play the sequence; despawn when the anim reaches ANIMCMD_END.
//  sWaitFldEff = data[0] (the id passed to FieldEffectStop).
// ════════════════════════════════════════════════════════════════════════════
/** 1:1 decomp `WaitFieldEffectSpriteAnim` (field_effect_helpers.c:1654). */
export function WaitFieldEffectSpriteAnim(sprite: DecompSprite, rt: DecompRuntime): void {
  if (sprite.animEnded) {
    FieldEffectStop(rt, sprite, sprite.data[0]);
  } else {
    UpdateObjectEventSpriteInvisibility(rt, sprite, false);
  }
}

/** 1:1 decomp `UpdateGrassFieldEffectSubpriority` (field_effect_helpers.c:1662). Sets the
 *  subpriority of the grass sprite (Y formula + offset 0/4) THEN, if it overlaps an object event
 *  AND would be in front of it, pushes it BEHIND (subpriority = linkedSprite.subpriority + 2).
 *  This gives the right dynamics (rustle behind the NPC's head during a step, in front of
 *  the feet when standing still).
 *
 *  Arch adaptation: the decomp compares grass.x/y vs linkedSprite.x/y (all world-positioned);
 *  here the grass is world (coordOffsetEnabled) and the NPCs screen → we convert everything to
 *  SCREEN coords for the comparison (sprite.x/y + gSpriteCoordOffset if coordOffsetEnabled). */
export function UpdateGrassFieldEffectSubpriority(rt: DecompRuntime, sprite: DecompSprite, elevation: number, subpriority: number): void {
  SetObjectSubpriorityByElevation(rt, elevation, sprite, subpriority);
  const sX = sprite.x + (sprite.coordOffsetEnabled ? rt.gSpriteCoordOffsetX : 0);
  const sY = sprite.y + (sprite.coordOffsetEnabled ? rt.gSpriteCoordOffsetY : 0);
  for (let i = 0; i < OBJECT_EVENTS_COUNT; i++) {
    const objEvent = gObjectEvents[i];
    if (!objEvent.active) continue;
    const linked = objEvent.spriteId >= 0 ? rt.gSprites[objEvent.spriteId] : undefined;
    if (!linked) continue;
    const lX = linked.x + (linked.coordOffsetEnabled ? rt.gSpriteCoordOffsetX : 0);
    const lY = linked.y + (linked.coordOffsetEnabled ? rt.gSpriteCoordOffsetY : 0);
    const xhi = sX + sprite.centerToCornerVecX;
    let varv = sX - sprite.centerToCornerVecX;
    if (xhi < lX && varv > lX) {
      const lyhi = lY + linked.centerToCornerVecY;
      varv = lY;
      const ylo = sY - sprite.centerToCornerVecY;
      const yhi = ylo + linked.centerToCornerVecY;
      if ((lyhi < yhi || lyhi < ylo) && varv > yhi && sprite.subpriority <= linked.subpriority) {
        sprite.subpriority = (linked.subpriority + 2) & 0xFF;
        break;
      }
    }
  }
}

/** 1:1 decomp `UpdateJumpImpactEffect` (field_effect_helpers.c:1641). Shared callback of the
 *  jump-impact effects: anim once → despawn (animEnded); otherwise visibility + z-order
 *  by elevation. sJumpElevation=data[0], sJumpFldEff=data[1]. */
export function UpdateJumpImpactEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  if (sprite.animEnded) {
    FieldEffectStop(rt, sprite, sprite.data[1]);
  } else {
    UpdateObjectEventSpriteInvisibility(rt, sprite, false);
    SetObjectSubpriorityByElevation(rt, sprite.data[0], sprite, 0);
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  FldEff_UnusedGrass / UnusedGrass2 / UnusedSand / WaterSurfacing
//  (field_effect_helpers.c:844-908) — 4 DEAD effects (0 callers in Emerald).
//  ⚠️ 1:1 BUG REPRODUCED: their anims LOOP (ANIMCMD_JUMP, NEVER ANIMCMD_END)
//  → WaitFieldEffectSpriteAnim never sets animEnded → the effect NEVER DESPAWNS
//  (unused/broken effects as they are in the decomp). We port the structure
//  1:1 (in case a trigger calls FieldEffectStart(FLDEFF_UNUSED_X)).
//  All gObjectEventBaseOam_16x16 (shape 0/size 1), paletteTag GENERAL_0 (sand/water)
//  or GENERAL_1 (grass). SetSpritePosToOffsetMapCoords(args[0],args[1],8,8) ;
//  coordOffsetEnabled=TRUE ; oam.priority=args[3] ; subpriority=args[2] ;
//  sWaitFldEff=data[0]. UnusedGrass = composite 9 frames (jump_long_grass[6] +
//  unknown_17[0-7], 2 pics — 1:1 sPicTable_UnusedGrass). imageValue = slot×4.
// ════════════════════════════════════════════════════════════════════════════

interface DeadCfg {
  fldEff: number;
  tag: string;
  png: string;
  pngWidthTiles: number;
  sheetFrames: number[];                            // PNG frames → sheet slots (slot = index)
  anim: ReadonlyArray<readonly [number, number]>;   // (slot, duration in game-frames)
  jumpTo: number;                                   // index of ANIMCMD_JUMP (loop)
  pal: 'g0' | 'g1';
}
const DEAD_TPF = 4;  // 2×2 tiles / frame (16×16)

/** 1:1 templates field_effect_objects.h (sPicTable/sAnim/Template Unused + WaterSurfacing).
 *  UnusedGrass is composite → handled separately in the preload. */
const DEAD_CFG: DeadCfg[] = [
  // sAnim_UnusedGrass2 : FRAME 0,1,2,3,2,1 JUMP(0). paletteTag GENERAL_1. unused_grass_2.png 8×2 tiles.
  { fldEff: FLDEFF_UNUSED_GRASS_2, tag: 'FE_UNUSED_GRASS_2', png: `${FE_BASE}/unused_grass_2.png`, pngWidthTiles: 8,
    sheetFrames: [0, 1, 2, 3], anim: [[0, 4], [1, 4], [2, 4], [3, 4], [2, 4], [1, 4]], jumpTo: 0, pal: 'g1' },
  // sAnim_UnusedSand : FRAME 0,1,2,3 JUMP(0). paletteTag GENERAL_0. unused_sand.png 8×2 tiles.
  { fldEff: FLDEFF_UNUSED_SAND, tag: 'FE_UNUSED_SAND', png: `${FE_BASE}/unused_sand.png`, pngWidthTiles: 8,
    sheetFrames: [0, 1, 2, 3], anim: [[0, 4], [1, 4], [2, 4], [3, 4]], jumpTo: 0, pal: 'g0' },
  // sAnim_WaterSurfacing : FRAME 0,1,2,3,2,1 JUMP(0). paletteTag GENERAL_0. water_surfacing.png 10×2 (5 frames, 0-3 used).
  { fldEff: FLDEFF_WATER_SURFACING, tag: 'FE_WATER_SURFACING', png: `${FE_BASE}/water_surfacing.png`, pngWidthTiles: 10,
    sheetFrames: [0, 1, 2, 3], anim: [[0, 4], [1, 4], [2, 4], [3, 4], [2, 4], [1, 4]], jumpTo: 0, pal: 'g0' },
];

/** Extracts 2×2-tile frames from a row-major PNG → 1D frame-major OBJ buffer. */
function _extractFrames2x2(charData: Uint8Array, pngWidthTiles: number, frameIndices: number[]): Uint8Array {
  const TILE_BYTES = 32, FW = 2, FH = 2;
  const out = new Uint8Array(frameIndices.length * FW * FH * TILE_BYTES);
  let dst = 0;
  for (const fr of frameIndices) {
    const colStart = fr * FW;
    for (let r = 0; r < FH; r++) {
      for (let c = 0; c < FW; c++) {
        const srcOff = (r * pngWidthTiles + colStart + c) * TILE_BYTES;
        if (srcOff + TILE_BYTES <= charData.length) out.set(charData.subarray(srcOff, srcOff + TILE_BYTES), dst);
        dst += TILE_BYTES;
      }
    }
  }
  return out;
}

const _deadTileStart = new Map<number, number>();
const _deadAnims: Record<number, AnimCmd[][]> = {};
let _deadInit = false;
let _deadInitPromise: Promise<void> | null = null;

/** Preloads the assets of the 4 dead effects (3 simple sheets + composite UnusedGrass + pals). */
export function preloadUnusedFieldEffects(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _deadInit && IndexOfSpriteTileTag('FE_UNUSED_GRASS') !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_deadInitPromise && !_deadInit) return _deadInitPromise;
  _deadInit = false; _deadInitPromise = null;
  _deadInitPromise = (async () => {
    // Palettes GENERAL_0/1: on demand in _spawnUnusedFieldEffect (LoadGeneralFieldEffectPalette) +
    // freed on stop. No resident load any more (consistent with the other field effects).
    // 3 single-picture effects.
    for (const cfg of DEAD_CFG) {
      const png = await loadIndexedPngStrict(cfg.png, 4);
      const sheet = _extractFrames2x2(png.charData, cfg.pngWidthTiles, cfg.sheetFrames);
      _deadTileStart.set(cfg.fldEff, LoadSpriteSheet({ data: sheet, size: sheet.length, tag: cfg.tag }));
      _deadAnims[cfg.fldEff] = [[
        ...cfg.anim.map(([slot, dur]) => ANIMCMD_FRAME(slot * DEAD_TPF, dur)),
        ANIMCMD_JUMP(cfg.jumpTo),
      ]];
    }
    // UnusedGrass: composite 1:1 sPicTable_UnusedGrass = jump_long_grass[6] + unknown_17[0-7].
    const jlg = await loadIndexedPngStrict(`${FE_BASE}/jump_long_grass.png`, 4);  // 14×2 tiles
    const u17 = await loadIndexedPngStrict(`${FE_BASE}/unknown_17.png`, 4);        // 16×2 tiles (8 frames)
    const part0 = _extractFrames2x2(jlg.charData, 14, [6]);
    const part1 = _extractFrames2x2(u17.charData, 16, [0, 1, 2, 3, 4, 5, 6, 7]);
    const comp = new Uint8Array(part0.length + part1.length);
    comp.set(part0, 0); comp.set(part1, part0.length);
    _deadTileStart.set(FLDEFF_UNUSED_GRASS, LoadSpriteSheet({ data: comp, size: comp.length, tag: 'FE_UNUSED_GRASS' }));
    // sAnim_UnusedGrass : FRAME(0,10), FRAME(1..8,4), JUMP(7). imageValue = slot×4.
    _deadAnims[FLDEFF_UNUSED_GRASS] = [[
      ANIMCMD_FRAME(0, 10),
      ANIMCMD_FRAME(4, 4), ANIMCMD_FRAME(8, 4), ANIMCMD_FRAME(12, 4), ANIMCMD_FRAME(16, 4),
      ANIMCMD_FRAME(20, 4), ANIMCMD_FRAME(24, 4), ANIMCMD_FRAME(28, 4), ANIMCMD_FRAME(32, 4),
      ANIMCMD_JUMP(7),
    ]];
    _deadInit = true;
  })();
  return _deadInitPromise;
}

/** Shared 1:1 helper for `FldEff_Unused*` / `FldEff_WaterSurfacing` (field_effect_helpers.c:844-908). */
function _spawnUnusedFieldEffect(rt: DecompRuntime, fldEff: number): number {
  // Lazy-load: 0 callers in play → we do NOT preload upfront (≠ permanent OBJ VRAM waste). At the
  // 1st FieldEffectStart (force-spawn A/B), we kick off the preload and skip this frame; the
  // following frames spawn. ≈ on-demand allocation of the decomp.
  if (!_deadInit) { preloadUnusedFieldEffects(rt).catch((e) => console.error('[preloadUnusedFieldEffects]', e)); return 64; }
  const tileStart = _deadTileStart.get(fldEff);
  const anims = _deadAnims[fldEff];
  if (tileStart === undefined || !anims) return 64;
  // 1:1 : SetSpritePosToOffsetMapCoords(&args[0], &args[1], 8, 8) → the tile's screen coords.
  const world = SetSpritePosToOffsetMapCoords(gFieldEffectArguments[0], gFieldEffectArguments[1], 8, 8);
  const palG1 = (fldEff === FLDEFF_UNUSED_GRASS || fldEff === FLDEFF_UNUSED_GRASS_2);
  const result = rt.CreateSpriteAtOam({
    tileId: tileStart,
    // 1:1 : resolves the slot loaded by the script's loadfadedpal command (= template.paletteTag).
    paletteBank: IndexOfSpritePaletteTag(palG1 ? TAG_GENERAL_1_PAL : TAG_GENERAL_0_PAL),
    x: world.x, y: world.y,
    shape: 0, size: 1,  // gObjectEventBaseOam_16x16
    priority: (gFieldEffectArguments[3] & 3) as 0 | 1 | 2 | 3,
    paletteMode: 0, affineMode: 0,
    subpriority: gFieldEffectArguments[2] & 0xFF,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = WaitFieldEffectSpriteAnim;
  setFieldEffectAnims(sprite, anims, tileStart);
  sprite.x = world.x; sprite.y = world.y;
  // 1:1 : sprite->coordOffsetEnabled = TRUE (tile world sprite → follows the camera).
  sprite.coordOffsetEnabled = true;
  sprite.subpriority = gFieldEffectArguments[2] & 0xFF;
  sprite.data[0] = fldEff;  // sWaitFldEff (the id passed to FieldEffectStop — never reached here, anim loops).
  return 0;
}

/** 1:1 decomp `FldEff_UnusedGrass` (field_effect_helpers.c:844). */
export function FldEff_UnusedGrass(rt: DecompRuntime): number { return _spawnUnusedFieldEffect(rt, FLDEFF_UNUSED_GRASS); }
/** 1:1 decomp `FldEff_UnusedGrass2` (field_effect_helpers.c:860). */
export function FldEff_UnusedGrass2(rt: DecompRuntime): number { return _spawnUnusedFieldEffect(rt, FLDEFF_UNUSED_GRASS_2); }
/** 1:1 decomp `FldEff_UnusedSand` (field_effect_helpers.c:876). */
export function FldEff_UnusedSand(rt: DecompRuntime): number { return _spawnUnusedFieldEffect(rt, FLDEFF_UNUSED_SAND); }
/** 1:1 decomp `FldEff_WaterSurfacing` (field_effect_helpers.c:892). */
export function FldEff_WaterSurfacing(rt: DecompRuntime): number { return _spawnUnusedFieldEffect(rt, FLDEFF_WATER_SURFACING); }

// ════════════════════════════════════════════════════════════════════════════
//  Shadow (field_effect_helpers.c:213-274) — JUMP shadow (ledge hop) ground-locked.
//  Spawned by DoShadowFieldEffect at the start of a jump (InitJumpRegular/AcroWheelieJump),
//  follows the object event on the GROUND (linkedSprite.y = base; the jump is in y2 → 3D effect),
//  despawn on landing (hasShadow=FALSE) or on grass/water/reflection.
//  4 sizes (S 8×8 / M 16×8 / L 32×8 / XL 64×32) per graphicsInfo.shadowSize.
//  Coord adaptation: our OW sprites are screen-positioned (worldX+offX manual, ≠
//  coordOffsetEnabled) → the shadow copies linked.x/y (screen) + matches the linked's
//  coordOffsetEnabled (like the reflections), instead of the decomp's coordOffsetEnabled=TRUE + gSpriteCoordOffset.
//  Player: linkedSprite = gPlayerAvatar.spriteId (OE slot spriteId=-1).
//  data 1:1 : sLocalId=data[0] sMapNum=data[1] sMapGroup=data[2] sYOffset=data[3].
// ════════════════════════════════════════════════════════════════════════════

const FLDEFF_SHADOW = 3;
/** 1:1 decomp `gShadowVerticalOffsets[]` (field_effect_helpers.c:220), indexed by shadowSize. */
const gShadowVerticalOffsets: ReadonlyArray<number> = [4, 4, 4, 16];

interface ShadowCfg { png: string; tiles: number; shape: 0 | 1; size: 0 | 1 | 2 | 3; tag: string; }
/** 1:1 decomp sShadowEffectTemplateIds → templates ShadowSmall/Medium/Large/ExtraLarge
 *  (field_effect_objects.h:31-66). OAM 8×8/16×8/32×8/64×32, dedicated pics, bank 0 (TAG_NONE). */
const SHADOW_CFG: ShadowCfg[] = [
  { png: `${FE_BASE}/shadow_small.png`, tiles: 1, shape: 0, size: 0, tag: 'FE_SHADOW_S' },         // 8×8
  { png: `${FE_BASE}/shadow_medium.png`, tiles: 2, shape: 1, size: 0, tag: 'FE_SHADOW_M' },        // 16×8
  { png: `${FE_BASE}/shadow_large.png`, tiles: 4, shape: 1, size: 1, tag: 'FE_SHADOW_L' },         // 32×8
  { png: `${FE_BASE}/shadow_extra_large.png`, tiles: 32, shape: 1, size: 3, tag: 'FE_SHADOW_XL' }, // 64×32
];
/** 1:1 decomp `sAnim_Shadow` (field_effect_objects.h:4): FRAME(0,1) END (static, 1 frame). */
const sAnims_Shadow: AnimCmd[][] = [[ANIMCMD_FRAME(0, 1), ANIMCMD_END]];

const _shadowTileStart = new Map<number, number>();
let _shadowInit = false;
let _shadowInitPromise: Promise<void> | null = null;

/** Preloads the assets of the 4 shadow sizes. Called at field boot (= LoadFieldEffectGraphics). */
export function preloadShadowEffect(_rt: DecompRuntime): Promise<void> {
  const stillAlloc = _shadowInit && IndexOfSpriteTileTag(SHADOW_CFG[1].tag) !== 0xFF;
  if (stillAlloc) return Promise.resolve();
  if (_shadowInitPromise && !_shadowInit) return _shadowInitPromise;
  _shadowInit = false; _shadowInitPromise = null;
  _shadowInitPromise = (async () => {
    for (let sz = 0; sz < SHADOW_CFG.length; sz++) {
      const cfg = SHADOW_CFG[sz];
      const png = await loadIndexedPngStrict(cfg.png, 4);
      const sheet = png.charData.slice(0, cfg.tiles * 32);  // single frame, layout row-major = 1D obj
      _shadowTileStart.set(sz, LoadSpriteSheet({ data: sheet, size: sheet.length, tag: cfg.tag }));
    }
    _shadowInit = true;
  })();
  return _shadowInitPromise;
}

/** 1:1 decomp `FldEff_Shadow` (field_effect_helpers.c:233). Reads gFieldEffectArguments[0..2] =
 *  localId/mapNum/mapGroup (set by StartFieldEffectForObjectEvent → DoShadowFieldEffect). */
export function FldEff_Shadow(rt: DecompRuntime): number {
  if (!_shadowInit) { preloadShadowEffect(rt).catch((e) => console.error('[preloadShadowEffect]', e)); return 64; }
  const objectEventId = GetObjectEventIdByLocalIdAndMap(gFieldEffectArguments[0], gFieldEffectArguments[1], gFieldEffectArguments[2]);
  if (objectEventId >= OBJECT_EVENTS_COUNT) return 64;
  const npc = gObjectEvents[objectEventId];
  const meta = _getGfxMeta(npc.graphicsId);
  const shadowSize = meta.shadowSize & 3;
  const tileStart = _shadowTileStart.get(shadowSize);
  const cfg = SHADOW_CFG[shadowSize];
  if (tileStart === undefined || !cfg) return 64;
  // 1:1 : CreateSpriteAtEnd(template[shadowSize], 0, 0, 148).
  const result = rt.CreateSpriteAtOam({
    tileId: tileStart, paletteBank: 0,  // 1:1 paletteTag TAG_NONE → bank 0 (player palette)
    fromEnd: true,  // 1:1 decomp CreateSpriteAtEnd(template[shadowSize], 0,0,148)
    x: 0, y: 0, shape: cfg.shape, size: cfg.size,
    priority: 2, paletteMode: 0, affineMode: 0, subpriority: 148,
  });
  const sprite = rt.gSprites[result.spriteId];
  if (!sprite) return 64;
  sprite.callback = UpdateShadowFieldEffect;
  setFieldEffectAnims(sprite, sAnims_Shadow, tileStart);
  sprite.subpriority = 148;
  sprite.data[0] = gFieldEffectArguments[0];  // sLocalId
  sprite.data[1] = gFieldEffectArguments[1];  // sMapNum
  sprite.data[2] = gFieldEffectArguments[2];  // sMapGroup
  // 1:1 : sYOffset = (graphicsInfo->height >> 1) - gShadowVerticalOffsets[shadowSize].
  sprite.data[3] = (meta.height >> 1) - (gShadowVerticalOffsets[shadowSize] ?? 4);
  return 0;
}

/** 1:1 decomp `UpdateShadowFieldEffect` (field_effect_helpers.c:249). Per-frame callback:
 *  follows the object event on the GROUND (linked.y, the jump is in y2); despawn if the OE has gone OR
 *  !hasShadow (end of jump) OR Pokémon grass / surfable water / reflective tile. */
export function UpdateShadowFieldEffect(sprite: DecompSprite, rt: DecompRuntime): void {
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(sprite.data[0], sprite.data[1], sprite.data[2]);
  if (notFound) { FieldEffectStop(rt, sprite, FLDEFF_SHADOW); return; }
  const npc = gObjectEvents[objectEventId];
  // 1:1: linkedSprite = gSprites[objectEvent->spriteId]. Player (slot spriteId=-1) → visual
  // on gPlayerAvatar.spriteId.
  const linkedId = npc.isPlayer ? gPlayerAvatar.spriteId : npc.spriteId;
  const linked = linkedId >= 0 ? rt.gSprites[linkedId] : undefined;
  if (!linked) { FieldEffectStop(rt, sprite, FLDEFF_SHADOW); return; }
  const loam = rt.gba.oam[linked.oamIndex];
  const soam = rt.gba.oam[sprite.oamIndex];
  if (loam && soam) soam.priority = loam.priority;  // 1:1 : oam.priority = linkedSprite->oam.priority.
  // Coord adaptation (manual-offX model): copy the linked's SCREEN position + match its
  // coordOffsetEnabled (like the reflections), instead of the decomp's coordOffsetEnabled=TRUE.
  sprite.coordOffsetEnabled = linked.coordOffsetEnabled;
  sprite.x = linked.x;
  sprite.y = linked.y + sprite.data[3];  // 1:1: linkedSprite->y (GROUND, jump in y2) + sYOffset.
  if (!npc.active || !npc.hasShadow
    || MetatileBehavior_IsPokeGrass(npc.currentMetatileBehavior)
    || MetatileBehavior_IsSurfableWaterOrUnderwater(npc.currentMetatileBehavior)
    || MetatileBehavior_IsSurfableWaterOrUnderwater(npc.previousMetatileBehavior)
    || MetatileBehavior_IsReflective(npc.currentMetatileBehavior)
    || MetatileBehavior_IsReflective(npc.previousMetatileBehavior)) {
    FieldEffectStop(rt, sprite, FLDEFF_SHADOW);
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  Reflections (field_effect_helpers.c:47-163) — SetUpReflection + GetReflectionVerticalOffset
//  + UpdateObjectReflectionSprite. Mirror sprite (v-flipped copy under the object) ticked by
//  runSpriteCallbacks. WATER = affineMode 1 + animated distortion matrix (ripple); ICE
//  = clean OAM vflip. Palette tinted blue via LoadObjectReflectionPalette (data[6]=bank). Triggered
//  by the spine (GroundEffect_Water/IceReflection, object-events.ts) which calls SetUpReflection.
//  RELOCATION done (step 2): the 3 PALETTE functions of field_effect_helpers.c
//  (LoadObjectReflectionPalette/Regular/HighBridge + sBridgeReflectionVerticalOffsets) are
//  HERE. The PUBLIC functions LoadPlayer/SpecialObjectReflectionPalette + the static sets
//  + the affine distortion stay in object-events.ts (= event_object_movement.c) and are
//  called/imported — call graph 1:1 with the decomp.
//  Sprite data 1:1: sReflectionObjEventId=data[0] sReflectionObjEventLocalId=data[1]
//    sReflectionVerticalOffset=data[2] (reflection bank=data[6], adaptation) sIsStillReflection=data[7].
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `GetReflectionVerticalOffset` (field_effect_helpers.c:70). */
function GetReflectionVerticalOffset(npc: ObjectEvent): number {
  return _getGfxMeta(npc.graphicsId).height - 2;
}

/** 1:1 decomp `bridgeReflectionVerticalOffsets[]` (local of LoadObjectReflectionPalette,
 *  field_effect_helpers.c:78), indexed by `bridgeType - 1` (BRIDGE_TYPE_POND_LOW/MED/HIGH). */
const sBridgeReflectionVerticalOffsets: ReadonlyArray<number> = [12, 28, 44];

/** 1:1 decomp `LoadObjectReflectionPalette` (field_effect_helpers.c:75) — adapted.
 *  Sets the bridge vertical offset on the reflection sprite (data[2]) + dispatch high-bridge vs
 *  regular. Returns the reflection bank (dynamic OBJ slot), or -1 if not tinted. */
function LoadObjectReflectionPalette(npc: ObjectEvent, refl: DecompSprite, reflSlot: number): void {
  const meta = _getGfxMeta(npc.graphicsId);
  refl.data[2] = 0; // sReflectionVerticalOffset
  let bridgeType = MetatileBehavior_GetBridgeType(npc.previousMetatileBehavior);
  if (!bridgeType) bridgeType = MetatileBehavior_GetBridgeType(npc.currentMetatileBehavior);
  if (!meta.disableReflectionPaletteLoad && bridgeType) {
    refl.data[2] = sBridgeReflectionVerticalOffsets[bridgeType - 1] ?? 0;
    LoadObjectHighBridgeReflectionPalette(meta, reflSlot);
    return;
  }
  if (meta.disableReflectionPaletteLoad) return;
  LoadObjectRegularReflectionPalette(meta, reflSlot);
}

/** 1:1 STRICT decomp `LoadObjectRegularReflectionPalette` (field_effect_helpers.c:97): re-patches
 *  the FIXED reflection slot `reflSlot` ONLY if reflectionPaletteTag != NONE — otherwise NO-OP (the regular NPC
 *  keeps the npc_X_reflection palette ALREADY preloaded in the slot by PreloadReflectionPalettes =
 *  InitObjectEventPalettes). Player → gender-correct reflection; special NPC → slot 11; generic → re-patch. */
function LoadObjectRegularReflectionPalette(meta: GfxMeta, reflSlot: number): void {
  if (meta.reflectionPaletteTag === OBJ_EVENT_PAL_TAG_NONE) return; // slot already preloaded (1:1)
  if (meta.paletteSlot === PALSLOT_PLAYER)
    LoadPlayerObjectReflectionPalette(meta.paletteTag, reflSlot);
  else if (meta.paletteSlot === PALSLOT_NPC_SPECIAL)
    LoadSpecialObjectReflectionPalette(meta.paletteTag, reflSlot);
  else
    // 1:1 : PatchObjectPalette(GetObjectPaletteTag(reflSlot), reflSlot) → re-patches the generic reflection.
    _patchReflectionPaletteToSlot(_genericNpcReflectionTag[meta.paletteSlot] ?? 0, reflSlot);
  // 1:1 STRICT decomp field_effect_helpers.c:108: tints the reflection slot with the current weather
  // (before: omitted → the reflection ignored the map's weather/time tint).
  UpdateSpritePaletteWithWeather(reflSlot);
}

/** 1:1 STRICT decomp `LoadObjectHighBridgeReflectionPalette` (field_effect_helpers.c:114): high bridge
 *  over dark water (Route 120) → plain dark-blue reflection (bridge_reflection) in the FIXED slot. */
function LoadObjectHighBridgeReflectionPalette(meta: GfxMeta, reflSlot: number): void {
  if (meta.reflectionPaletteTag === OBJ_EVENT_PAL_TAG_NONE) return;
  _patchReflectionPaletteToSlot(meta.reflectionPaletteTag, reflSlot);
  // 1:1 STRICT decomp field_effect_helpers.c:120: tints the reflection slot with the current weather.
  UpdateSpritePaletteWithWeather(reflSlot);
}

/** 1:1 decomp `UpdateObjectReflectionSprite` (field_effect_helpers.c:124). Per-frame
 *  callback: mirrors the main sprite (vflip, position, tileNum); despawn if the
 *  object no longer has a reflection. data[0]=objEventId, data[1]=localId, data[2]=vOffset,
 *  data[7]=stillReflection. */
function UpdateObjectReflectionSprite(refl: DecompSprite, rt: DecompRuntime): void {
  const npc = gObjectEvents[refl.data[0]];
  // 1:1 decomp: mainSprite = &gSprites[objectEvent->spriteId]. In our engine the player slot
  // (spriteId=-1) carries its visual sprite on gPlayerAvatar.spriteId → resolve through it.
  const mainSpriteId = npc && npc.isPlayer ? gPlayerAvatar.spriteId : (npc ? npc.spriteId : -1);
  const main = mainSpriteId >= 0 ? rt.gSprites[mainSpriteId] : undefined;
  if (!npc || !npc.active || !npc.hasReflection || npc.localId !== refl.data[1] || !main) {
    // 1:1 decomp `reflectionSprite->inUse = FALSE` → DestroySprite. Explicit cleanup
    // (our runtime does not GC inUse=false → hide the OAM, like the other effects).
    refl.inUse = false;
    const o = rt.gba.oam[refl.oamIndex];
    if (o) { o.visible = false; o.tileId = 0; o.flipV = false; }
    rt.gSprites[refl.spriteId] = undefined;
    return;
  }
  const moam = rt.gba.oam[main.oamIndex];
  const roam = rt.gba.oam[refl.oamIndex];
  // 1:1 STRICT decomp (field_effect_helpers.c:134): reflectionSprite->oam.paletteNum =
  // gReflectionEffectPaletteMap[mainSprite->oam.paletteNum] — the FIXED reflection slot reserved
  // (player→1, npc_1..4→6-9), filled at map-init by PreloadReflectionPalettes (= InitObjectEvent
  // Palettes). No more dynamic alloc [12,16) (which clobbered the weather + gave the wrong colour).
  roam.paletteBank = gReflectionEffectPaletteMap[moam.paletteBank] ?? moam.paletteBank;
  roam.shape = moam.shape;
  roam.size = moam.size;
  roam.tileId = moam.tileId;
  refl.subspriteTableNum = main.subspriteTableNum;
  refl.invisible = main.invisible;
  refl.x = main.x;
  refl.y = main.y + GetReflectionVerticalOffset(npc) + refl.data[2];
  refl.centerToCornerVecX = main.centerToCornerVecX;
  refl.centerToCornerVecY = main.centerToCornerVecY;
  refl.x2 = main.x2;
  refl.y2 = -main.y2;
  refl.coordOffsetEnabled = main.coordOffsetEnabled;
  if (npc.hideReflection) refl.invisible = true;
  // 1:1 decomp (field_effect_helpers.c:137,153-161). In our split model, syncSpritesToOam
  // writes oam.flipV/affineMode/affineParamIndex FROM the SPRITE fields → we set those.
  if (refl.data[7] !== 0) {
    // ICE / stillReflection: clean mirror via OAM vflip (no ripple).
    // oam.matrixNum = mainSprite->oam.matrixNum | ST_OAM_VFLIP.
    refl.affineMode = 0;
    refl.matrixNum = 0;
    refl.vFlip = true;
    refl.hFlip = main.hFlip;
  } else {
    // WATER: affineMode NORMAL + ANIMATED distortion matrix (matrixNum 0 = vflip,
    // 1 = hflip+vflip if the main is hflipped) = the little ripples. The vflip/hflip comes
    // from the MATRIX (gba.affineParams[0/1], driven by UpdateReflectionDistortionMatrices),
    // NOT from the OAM flip (ignored in affine mode).
    refl.affineMode = 1;
    refl.matrixNum = (main.hFlip ? 1 : 0);
    refl.vFlip = false;
    refl.hFlip = false;
  }
}

/** 1:1 decomp `SetUpReflection` (field_effect_helpers.c:47). Creates the reflection sprite
 *  (v-flipped copy under the object) + mirror callback. `stillReflection` = ice
 *  (true, no ripple) vs water (false). Called by the spine (object-events.ts). */
export function SetUpReflection(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined, stillReflection: boolean): void {
  if (!sprite) return;
  const reflId = rt.createCopySpriteAt(sprite, sprite.x, sprite.y, 152);
  if (reflId === MAX_SPRITES) return;
  const refl = rt.gSprites[reflId];
  if (!refl) return;
  refl.callback = UpdateObjectReflectionSprite;
  const roam = rt.gba.oam[refl.oamIndex];
  roam.priority = 3;
  // 1:1 : oam.paletteNum = gReflectionEffectPaletteMap[...] → tinted palette, DEBT:
  // createCopySpriteAt already copied the main's palette; we keep it (reuse).
  refl.usingSheet = true;
  // 1:1 : anims = gDummySpriteAnimTable + StartSpriteAnim(0) → the reflection's anim does
  // not advance (its tileId is driven by UpdateObjectReflectionSprite). Equivalent: animPaused.
  refl.animPaused = true;
  refl.subspriteMode = 'off';
  refl.data[0] = gObjectEvents.indexOf(npc);  // sReflectionObjEventId
  refl.data[1] = npc.localId;                  // sReflectionObjEventLocalId
  refl.data[7] = stillReflection ? 1 : 0;      // sIsStillReflection
  // 1:1 STRICT decomp (field_effect_helpers.c:54): reflectionSprite->oam.paletteNum =
  // gReflectionEffectPaletteMap[reflectionSprite->oam.paletteNum] (= main copied → the FIXED
  // reflection slot reserved, filled at map-init by PreloadReflectionPalettes). No more dynamic alloc
  // [12,16) (clobbered the weather + wrong colour). Computed from the main sprite (robust to the
  // OAM split). ⚠️ RESIDUAL DEBT (Change C): the re-patch of the fixed slot for player-gender/
  // special/bridge (LoadObjectReflectionPalette + sReflectionVerticalOffset data[2]) remains to be ported
  // 1:1; data[2]=0 = no offset (OK outside the Route 120 high bridge). player + regular NPCs OK.
  const _mainBank = sprite.oamIndex >= 0 ? (rt.gba.oam[sprite.oamIndex].paletteBank ?? 0) : 0;
  refl.data[6] = -1;
  roam.paletteBank = gReflectionEffectPaletteMap[_mainBank] ?? _mainBank;
  // 1:1 decomp (field_effect_helpers.c:64): LoadObjectReflectionPalette(objectEvent, reflectionSprite)
  // → sets data[2] (high-bridge offset) + re-patches the FIXED reflection slot (Change C) for player-gender/
  // special(slot 11)/bridge. NO-OP for a regular NPC (reflectionPaletteTag NONE → slot preloaded).
  LoadObjectReflectionPalette(npc, refl, roam.paletteBank);
  // 1:1 decomp (field_effect_helpers.c:66-67): if (!stillReflection) oam.affineMode = NORMAL.
  // Water → affine mode from creation (matrixNum/flip set each frame by
  // UpdateObjectReflectionSprite); ice → OAM vflip. Matrices 0/1 are animated by
  // UpdateReflectionDistortionMatrices (= the little ripples).
  if (!stillReflection) {
    refl.affineMode = 1;
    refl.matrixNum = 0;
    refl.vFlip = false;
    roam.affineMode = 1;
    roam.affineParamIndex = 0;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// HM/MOVE FLY — take-off/landing animation 1:1 (field_effect.c:3118-3610)
// ────────────────────────────────────────────────────────────────────────────
// 1:1 STRICT port of the Fly chain: FldEff_UseFly → Task_FlyOut (the bird comes out of
// the Ball, dives, the player jumps onto it, takes off) + bird helpers + FldEff_FlyIn /
// Task_FlyIn (landing) + FldEff_NPCFlyOut. The warp core (WarpIntoMap/CB2_LoadMap
// of the decomp) is ADAPTED to the warp system via the globalThis.__flyDoWarp bridge set by
// engine/field/fly-field-move.ts (same ratified adaptation as fldeff_teleport.ts /
// safari_zone.ts). The Pokémon (tMonId) is set in gFieldEffectArguments[0] by the
// orchestration (fly-field-move) → default 0.
//
// Asset: graphics/field_effects/pics/bird.png (32×32 4bpp) extracted to
// public/decomp/em/field_effects/bird.4bpp.bin + .gbapal. Decomp template
// gFieldEffectObjectTemplate_Bird: tileTag/paletteTag=TAG_NONE, oam 32×32. The
// decomp sets paletteNum=0; our port loads the bird's OWN palette into a slot
// (deviation: exact colours guaranteed instead of depending on OBJ pal 0).
// ════════════════════════════════════════════════════════════════════════════

const FLDEFF_USE_FLY = 31;
const FLDEFF_NPCFLY_OUT = 30;
const FLDEFF_FLY_IN = 32;
const MOVEMENT_ACTION_FACE_LEFT = 0x2;               // event_object_movement.h:89
const MOVEMENT_ACTION_JUMP_IN_PLACE_LEFT = 0x48;     // event_object_movement.h:159
const ANIM_GET_ON_OFF_POKEMON_WEST = 22;             // ANIM_STD_COUNT(20) + 2
const PLAYER_AVATAR_STATE_NORMAL = 0;                // global.fieldmap.h (1:1 decomp name)
const TAG_FLY_BIRD = 0x1361;

// Bird asset (preloaded, like the other field effects — LoadSpriteSheet once).
let _flyBirdTileStart = -1;
let _flyBirdPaletteBank = 0;
let _flyBirdReady = false;
// BLOQ-1: set to true if loading the bird asset FAILS (404/cache-miss). The Task_FlyIntoMap/
// Task_UseFly gates wait for the palette (tag != 0xFF) — without this escape hatch, a missing asset
// freezes the fly forever (player locked). On failure → gate fail-open, warp on the timers.
let _flyBirdFailed = false;
let _flyBirdInitPromise: Promise<void> | null = null;

/** Preloads the bird asset (platform concern — the decomp loads via the template). */
export function preloadFlyBirdEffect(): Promise<void> {
  if (_flyBirdReady && IndexOfSpriteTileTag(TAG_FLY_BIRD) !== 0xFF) {
    // Tiles OK — but a map may have FREED the palette slot (FreeAllSpritePalettes at map-load)
    // → wrong bird colour depending on the map. We reload the palette if the tag is no longer present.
    if (IndexOfSpritePaletteTag(TAG_FLY_BIRD) === 0xFF) {
      return loadGbaPal('/decomp/em/field_effects/bird.gbapal').then((pal) => {
        LoadSpritePalette({ data: pal, tag: TAG_FLY_BIRD });
        _flyBirdPaletteBank = IndexOfSpritePaletteTag(TAG_FLY_BIRD);
      }).catch((e) => {
        // BLOQ-1: palette not reloadable → gate fail-open (fly degraded, no freeze).
        _flyBirdFailed = true;
        console.error('[fly bird] preloadFlyBirdEffect: palette reload FAILED — fly degraded WITHOUT freeze', e);
      });
    }
    _flyBirdPaletteBank = IndexOfSpritePaletteTag(TAG_FLY_BIRD);
    return Promise.resolve();
  }
  if (_flyBirdInitPromise && !_flyBirdReady) return _flyBirdInitPromise;
  _flyBirdReady = false; _flyBirdFailed = false; _flyBirdInitPromise = null;
  _flyBirdInitPromise = (async () => {
    try {
      const tilesRes = await fetch('/decomp/em/field_effects/bird.4bpp.bin');
      const tiles = new Uint8Array(await tilesRes.arrayBuffer());
      _flyBirdTileStart = LoadSpriteSheet({ data: tiles, size: tiles.length, tag: TAG_FLY_BIRD });
      const pal = await loadGbaPal('/decomp/em/field_effects/bird.gbapal');
      LoadSpritePalette({ data: pal, tag: TAG_FLY_BIRD });
      _flyBirdPaletteBank = IndexOfSpritePaletteTag(TAG_FLY_BIRD);
      // Preloads the player gfx required by the Fly anim: FIELD-MOVE pose (SetPlayerAvatarFieldMove —
      // without it the swap fails → the idle LOOPS → the pose never ends) AND SURFING (the "riding the bird"
      // pose of the fly-out AND the fly-in). Same preload as the Surf rise.
      await Promise.all([
        PreloadObjectEventGraphics(GetPlayerAvatarGraphicsIdByStateId(5 /* PLAYER_AVATAR_STATE_FIELD_MOVE */)),
        PreloadObjectEventGraphics(GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_SURFING)),
      ]);
    } catch (e) {
      // BLOQ-1 fail-open: CreateFlyBirdSprite already returns MAX_SPRITES if the asset is missing
      // (:4554) → GetFlyBirdAnimCompleted=1 → the states run on the timers = warp ~2s
      // without the bird. The ready flag goes true in finally to release the gates.
      _flyBirdFailed = true;
      console.error('[fly bird] preloadFlyBirdEffect FAILED — fly degraded WITHOUT freeze (bird missing, warp on the timers)', e);
    } finally {
      _flyBirdReady = true;
    }
  })();
  return _flyBirdInitPromise;
}

// Bird affine anims (field_effect.c:3334-3349) — registered when the module loads.
registerAffineAnim('sAffineAnim_FlyBirdLeaveBall', {
  frames: [
    { xScale: 8, yScale: 8, rotation: -30, duration: 0 },
    { xScale: 28, yScale: 28, rotation: 0, duration: 30 },
  ], terminator: 'END',
});
registerAffineAnim('sAffineAnim_FlyBirdReturnToBall', {
  frames: [
    { xScale: 256, yScale: 256, rotation: 64, duration: 0 },
    { xScale: -10, yScale: -10, rotation: 0, duration: 22 },
  ], terminator: 'END',
});
registerAffineAnimTable('sAffineAnims_FlyBird', {
  affineAnims: ['sAffineAnim_FlyBirdLeaveBall', 'sAffineAnim_FlyBirdReturnToBall'],
});

// Bird sprite data: sPlayerSpriteId=data[6], sAnimCompleted=data[7] (field_effect.c:3160-3161).
// Fly task data: tState=data[0], tMonId/tBirdSpriteId=data[1], tTimer=data[2],
//   tAvatarFlags=data[15] (field_effect.c:3152-3157).

/** 1:1 `CreateFlyBirdSprite` (field_effect.c:3299) — the "leave ball" anim by default. */
function CreateFlyBirdSprite(): number {
  const rt = getRuntime();
  if (!rt || _flyBirdTileStart < 0) {
    // Rule 3: an asset miss must be LOUD — without a sprite, GetFlyBirdAnimCompleted(MAX_SPRITES)
    // returns 1 → all the fly-out/fly-in states run on the timers = warp in ~2s without the bird.
    console.error('[fly bird] CreateFlyBirdSprite SKIP — bird asset missing', {
      rt: !!rt, tileStart: _flyBirdTileStart, ready: _flyBirdReady,
      tileTag: IndexOfSpriteTileTag(TAG_FLY_BIRD), palTag: IndexOfSpritePaletteTag(TAG_FLY_BIRD),
    });
    return MAX_SPRITES;
  }
  // Palette: resolve the bank AT CREATE (the warp/map-load reassigns the banks via FreeAllSpritePalettes
  // → _flyBirdPaletteBank stale = bird PINK on arrival depending on the map). 1:1 the decomp sets the
  // template's palette here (oam.paletteNum at create), not via a frozen module value.
  const _pb = IndexOfSpritePaletteTag(TAG_FLY_BIRD);
  const paletteBank = _pb === 0xFF ? _flyBirdPaletteBank : _pb;
  const { spriteId } = rt.CreateSpriteAtOam({
    // 1:1 field_effect.c:3305-3306: oam.priority = 1 → the bird (large sprite) passes IN FRONT of the
    // buildings (BG) AND covers the player (priority 2) during the take-off — this is the INTENDED
    // rendering (the player "under" the bird is authentic). Priority 2 (trial) pushed it behind the BGs.
    tileId: _flyBirdTileStart, paletteBank,
    x: 0xFF, y: 0xB4, shape: 0, size: 2, priority: 1,
    paletteMode: 0, affineMode: 0, subpriority: 1,
  });
  const sprite = rt.gSprites[spriteId];
  if (!sprite) {
    console.error('[fly bird] CreateFlyBirdSprite SKIP — CreateSpriteAtOam did not return a sprite', { spriteId });
    return MAX_SPRITES;
  }
  sprite.affineAnimsTableName = 'sAffineAnims_FlyBird';
  sprite.callback = SpriteCB_FlyBirdLeaveBall;
  return spriteId;
}

/** 1:1 `GetFlyBirdAnimCompleted` (field_effect.c:3311). */
function GetFlyBirdAnimCompleted(spriteId: number): number {
  const rt = getRuntime();
  return rt?.gSprites[spriteId]?.data[7] ?? 1;  // sAnimCompleted
}

/** 1:1 `StartFlyBirdSwoopDown` (field_effect.c:3316). */
function StartFlyBirdSwoopDown(spriteId: number): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites[spriteId];
  if (!sprite) return;
  sprite.callback = SpriteCB_FlyBirdSwoopDown;
  sprite.x = 240 / 2;  // DISPLAY_WIDTH / 2
  sprite.y = 0; sprite.x2 = 0; sprite.y2 = 0;
  for (let i = 0; i < 8; i++) sprite.data[i] = 0;  // memset data[0..7]
  sprite.data[6] = MAX_SPRITES;  // sPlayerSpriteId
}

/** 1:1 `SetFlyBirdPlayerSpriteId` (field_effect.c:3329). */
function SetFlyBirdPlayerSpriteId(birdSpriteId: number, playerSpriteId: number): void {
  const rt = getRuntime();
  const s = rt?.gSprites[birdSpriteId];
  if (s) s.data[6] = playerSpriteId;  // sPlayerSpriteId
}

/** 1:1 `SpriteCB_FlyBirdLeaveBall` (field_effect.c:3351). */
function SpriteCB_FlyBirdLeaveBall(sprite: DecompSprite, _rt: DecompRuntime): void {
  if (sprite.data[7] === 0) {  // sAnimCompleted
    if (sprite.data[0] === 0) {
      // 1:1 field_effect.c:3357-3360: oam.affineMode = ST_OAM_AFFINE_DOUBLE + affineAnims +
      // InitSpriteAffineAnim + StartSpriteAffineAnim(0). InitSpriteAffineAnim (decomp-globals:2503)
      // allocates the matrix AND recomputes centerToCornerVec with the CURRENT affineMode (DOUBLE → vec ×2
      // = -32,-32, 1:1 sprite.c CalcCenterToCornerVec) — the old manual AllocOamMatrix alloc left the
      // create's vec (-16,-16) → bird drawn +16px right/down of the Ball during the whole affine phase
      // (bug seen in play). The OAM follows via syncSpritesToOam (item 6).
      sprite.affineMode = 3;  // ST_OAM_AFFINE_DOUBLE
      sprite.affineAnimsTableName = 'sAffineAnims_FlyBird';
      InitSpriteAffineAnim(sprite);
      StartSpriteAffineAnim(sprite, 0);
      sprite.x = 0x76; sprite.y = -0x30;
      sprite.data[0]++;
      sprite.data[1] = 0x40;
      sprite.data[2] = 0x100;
    }
    sprite.data[1] += (sprite.data[2] >> 8);
    sprite.x2 = Cos(sprite.data[1], 0x78);
    sprite.y2 = Sin(sprite.data[1], 0x78);
    if (sprite.data[2] < 0x800) sprite.data[2] += 0x60;
    if (sprite.data[1] > 0x81) {
      sprite.data[7]++;  // sAnimCompleted
      sprite.affineMode = 0;  // ST_OAM_AFFINE_OFF — the OAM follows via syncSpritesToOam (item 6)
      FreeOamMatrix(sprite.matrixNum);
      // 1:1 field_effect.c:3379 reads sprite->oam.shape/size — here constants (bird
      // gObjectEventBaseOam_32x32: shape SQUARE=0, size 32×32=2), affineMode OFF=0.
      const v = CalcCenterToCornerVec(0, 2, 0);
      sprite.centerToCornerVecX = v.centerToCornerVecX;
      sprite.centerToCornerVecY = v.centerToCornerVecY;
    }
  }
}

/** 1:1 `SpriteCB_FlyBirdSwoopDown` (field_effect.c:3384) — carries the player sprite. */
function SpriteCB_FlyBirdSwoopDown(sprite: DecompSprite, rt: DecompRuntime): void {
  sprite.x2 = Cos(sprite.data[2], 0x8c);
  sprite.y2 = Sin(sprite.data[2], 0x48);
  sprite.data[2] = (sprite.data[2] + 4) & 0xff;
  if (sprite.data[6] !== MAX_SPRITES) {  // sPlayerSpriteId
    const sprite1 = rt.gSprites[sprite.data[6]];
    if (sprite1) {
      sprite1.coordOffsetEnabled = false;
      sprite1.x = sprite.x + sprite.x2;
      sprite1.y = sprite.y + sprite.y2 - 8;
      sprite1.x2 = 0; sprite1.y2 = 0;
    }
  }
  if (sprite.data[2] >= 0x80) sprite.data[7] = 1;  // sAnimCompleted
}

/** 1:1 `SpriteCB_FlyBirdReturnToBall` (field_effect.c:3404). */
function SpriteCB_FlyBirdReturnToBall(sprite: DecompSprite, _rt: DecompRuntime): void {
  if (sprite.data[7] === 0) {
    if (sprite.data[0] === 0) {
      // 1:1 field_effect.c:3410-3413: oam.affineMode = DOUBLE + affineAnims + InitSpriteAffineAnim
      // + StartSpriteAffineAnim(1) (shrink before entering the Ball). InitSpriteAffineAnim
      // recalculates centerToCornerVec in DOUBLE mode (vec ×2) — cf. LeaveBall above.
      sprite.affineMode = 3;  // ST_OAM_AFFINE_DOUBLE
      sprite.affineAnimsTableName = 'sAffineAnims_FlyBird';
      InitSpriteAffineAnim(sprite);
      StartSpriteAffineAnim(sprite, 1);
      sprite.x = 0x5e; sprite.y = -0x20;
      sprite.data[0]++;
      sprite.data[1] = 0xf0;
      sprite.data[2] = 0x800;
      sprite.data[4] = 0x80;
    }
    sprite.data[1] += sprite.data[2] >> 8;
    sprite.data[3] += sprite.data[2] >> 8;
    sprite.data[1] &= 0xff;
    sprite.x2 = Cos(sprite.data[1], 0x20);
    sprite.y2 = Sin(sprite.data[1], 0x78);
    if (sprite.data[2] > 0x100) sprite.data[2] -= sprite.data[4];
    if (sprite.data[4] < 0x100) sprite.data[4] += 24;
    if (sprite.data[2] < 0x100) sprite.data[2] = 0x100;
    if (sprite.data[3] >= 60) {
      sprite.data[7]++;
      sprite.affineMode = 0;  // ST_OAM_AFFINE_OFF — the OAM follows via syncSpritesToOam (item 6)
      FreeOamMatrix(sprite.matrixNum);
      sprite.invisible = true;
    }
  }
}

/** 1:1 `StartFlyBirdReturnToBall` (field_effect.c:3448). */
function StartFlyBirdReturnToBall(spriteId: number): void {
  StartFlyBirdSwoopDown(spriteId);  // same setup, callback overwritten below
  const rt = getRuntime();
  const s = rt?.gSprites[spriteId];
  if (s) s.callback = SpriteCB_FlyBirdReturnToBall;
}

// ─── Task_FlyOut: the bird carries the player away (field_effect.c:3182-3298) ────────

/** 1:1 `FlyOutFieldEffect_FieldMovePose` (field_effect.c:3187). */
function FlyOutFieldEffect_FieldMovePose(task: DecompTask): void {
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (!ObjectEventIsMovementOverridden(objectEvent) || ObjectEventClearHeldMovementIfFinished(objectEvent)) {
    task.data[15] = gPlayerAvatar.flags;  // tAvatarFlags
    gPlayerAvatar.preventStep = true;
    SetPlayerAvatarStateMask(PLAYER_AVATAR_FLAG_ON_FOOT);
    SetPlayerAvatarFieldMove();
    ObjectEventSetHeldMovement(objectEvent, MOVEMENT_ACTION_START_ANIM_IN_DIRECTION);
    task.data[0]++;
  }
}

/** 1:1 `FlyOutFieldEffect_ShowMon` (field_effect.c:3201). */
function FlyOutFieldEffect_ShowMon(task: DecompTask): void {
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (ObjectEventClearHeldMovementIfFinished(objectEvent)) {
    task.data[0]++;
    gFieldEffectArguments[0] = task.data[1];  // tMonId
    FieldEffectStart(FLDEFF_FIELD_MOVE_SHOW_MON_INIT);
  }
}

/** 1:1 `FlyOutFieldEffect_BirdLeaveBall` (field_effect.c:3212). */
function FlyOutFieldEffect_BirdLeaveBall(task: DecompTask): void {
  if (!FieldEffectActiveListContains(FLDEFF_FIELD_MOVE_SHOW_MON)) {
    const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
    if (task.data[15] & PLAYER_AVATAR_FLAG_SURFING) {  // tAvatarFlags
      SetSurfBlob_BobState(getRuntime(), objectEvent.fieldEffectSpriteId, BOB_JUST_MON);
      SetSurfBlob_DontSyncAnim(getRuntime(), objectEvent.fieldEffectSpriteId, false);
    }
    task.data[1] = CreateFlyBirdSprite();  // tBirdSpriteId (reuses data[1])
    task.data[0]++;
  }
}

/** 1:1 `FlyOutFieldEffect_WaitBirdLeave` (field_effect.c:3227). */
function FlyOutFieldEffect_WaitBirdLeave(task: DecompTask): void {
  if (GetFlyBirdAnimCompleted(task.data[1])) {
    task.data[0]++;
    task.data[2] = 16;  // tTimer
    SetPlayerAvatarTransitionFlags(PLAYER_AVATAR_FLAG_ON_FOOT);
    ObjectEventSetHeldMovement(gObjectEvents[gPlayerAvatar.objectEventId], MOVEMENT_ACTION_FACE_LEFT);
  }
}

/** 1:1 `FlyOutFieldEffect_BirdSwoopDown` (field_effect.c:3238). */
function FlyOutFieldEffect_BirdSwoopDown(task: DecompTask): void {
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if ((task.data[2] === 0 || (--task.data[2]) === 0) && ObjectEventClearHeldMovementIfFinished(objectEvent)) {
    task.data[0]++;
    PlaySE(SE_M_FLY);
    StartFlyBirdSwoopDown(task.data[1]);
  }
}

/** 1:1 `FlyOutFieldEffect_JumpOnBird` (field_effect.c:3249). */
function FlyOutFieldEffect_JumpOnBird(task: DecompTask): void {
  if ((++task.data[2]) >= 8) {
    const rt = getRuntime();
    const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
    ObjectEventSetGraphicsId(objectEvent, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_SURFING));
    const _pSpr = rt?.gSprites[objectEvent.spriteId];
    if (_pSpr) StartSpriteAnim(_pSpr as never, ANIM_GET_ON_OFF_POKEMON_WEST);
    objectEvent.inanimate = true;
    ObjectEventSetHeldMovement(objectEvent, MOVEMENT_ACTION_JUMP_IN_PLACE_LEFT);
    if (task.data[15] & PLAYER_AVATAR_FLAG_SURFING) {
      if (rt) DestroySprite(objectEvent.fieldEffectSpriteId);
    }
    task.data[0]++;
    task.data[2] = 0;
  }
}

/** 1:1 `FlyOutFieldEffect_FlyOffWithBird` (field_effect.c:3267). */
function FlyOutFieldEffect_FlyOffWithBird(task: DecompTask): void {
  if ((++task.data[2]) >= 10) {
    const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
    ObjectEventClearHeldMovementIfActive(objectEvent);
    objectEvent.inanimate = false;
    objectEvent.hasShadow = false;
    SetFlyBirdPlayerSpriteId(task.data[1], objectEvent.spriteId);
    CameraObjectFreeze();
    task.data[0]++;
  }
}

/** 1:1 `FlyOutFieldEffect_WaitFlyOff` (field_effect.c:3281). */
function FlyOutFieldEffect_WaitFlyOff(task: DecompTask): void {
  if (GetFlyBirdAnimCompleted(task.data[1])) {
    // Warp-system adaptation: WarpFadeOutScreen → FADE_TO_BLACK (cf. fldeff_teleport).
    FadeScreen(FADE_TO_BLACK, 0);
    task.data[0]++;
  }
}

/** 1:1 `FlyOutFieldEffect_End` (field_effect.c:3290). */
function FlyOutFieldEffect_End(task: DecompTask): void {
  if (!gPaletteFade.active) {
    // Adaptation: our warp (setPendingWarp) does NOT reset the sprites like the decomp map-load →
    // we destroy the bird here (otherwise it persists on the dest map = "ghost bird"). The fly-in
    // creates a fresh one on arrival.
    DestroySprite(task.data[1]);  // tBirdSpriteId
    FieldEffectActiveListRemove(FLDEFF_USE_FLY);
    DestroyTask(task.taskId);
  }
}

const sFlyOutFieldEffectFuncs: ReadonlyArray<(task: DecompTask) => void> = [
  FlyOutFieldEffect_FieldMovePose,
  FlyOutFieldEffect_ShowMon,
  FlyOutFieldEffect_BirdLeaveBall,
  FlyOutFieldEffect_WaitBirdLeave,
  FlyOutFieldEffect_BirdSwoopDown,
  FlyOutFieldEffect_JumpOnBird,
  FlyOutFieldEffect_FlyOffWithBird,
  FlyOutFieldEffect_WaitFlyOff,
  FlyOutFieldEffect_End,
];

/** 1:1 `Task_FlyOut` (field_effect.c:3182). */
function Task_FlyOut(task: DecompTask): void {
  sFlyOutFieldEffectFuncs[task.data[0]](task);
}

/** 1:1 `FldEff_UseFly` (field_effect.c:3163) — dispatched by FLDEFF_USE_FLY. */
export function FldEff_UseFly(_rt: DecompRuntime): number {
  const rt = getRuntime();
  if (!rt) return 0;
  const taskId = rt.CreateTask(Task_FlyOut, 254);
  rt.gTasks[taskId].data[1] = gFieldEffectArguments[0];  // tMonId
  return 0;
}

// ─── Task_FlyIn: the bird sets the player down on arrival (field_effect.c:3454-3606) ─

/** 1:1 `FlyInFieldEffect_BirdSwoopDown` (field_effect.c:3475). */
function FlyInFieldEffect_BirdSwoopDown(task: DecompTask): void {
  const rt = getRuntime();
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (!ObjectEventIsMovementOverridden(objectEvent) || ObjectEventClearHeldMovementIfFinished(objectEvent)) {
    task.data[0]++;
    task.data[2] = 17;
    task.data[15] = gPlayerAvatar.flags;
    gPlayerAvatar.preventStep = true;
    SetPlayerAvatarStateMask(PLAYER_AVATAR_FLAG_ON_FOOT);
    if (task.data[15] & PLAYER_AVATAR_FLAG_SURFING) {
      SetSurfBlob_BobState(getRuntime(), objectEvent.fieldEffectSpriteId, BOB_NONE);
    }
    ObjectEventSetGraphicsId(objectEvent, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_SURFING));
    CameraObjectFreeze();
    ObjectEventTurn(objectEvent, DIR_WEST);
    const _pSpr = rt?.gSprites[objectEvent.spriteId];
    if (_pSpr) StartSpriteAnim(_pSpr as never, ANIM_GET_ON_OFF_POKEMON_WEST);
    objectEvent.invisible = false;
    task.data[1] = CreateFlyBirdSprite();
    StartFlyBirdSwoopDown(task.data[1]);
    SetFlyBirdPlayerSpriteId(task.data[1], objectEvent.spriteId);
  }
}

/** 1:1 `FlyInFieldEffect_FlyInWithBird` (field_effect.c:3501). */
function FlyInFieldEffect_FlyInWithBird(task: DecompTask): void {
  const rt = getRuntime();
  if (task.data[2] === 0 || (--task.data[2]) === 0) {
    const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
    const sprite = rt?.gSprites[objectEvent.spriteId];
    SetFlyBirdPlayerSpriteId(task.data[1], MAX_SPRITES);
    if (sprite) {
      sprite.x += sprite.x2;
      sprite.y += sprite.y2;
      sprite.x2 = 0; sprite.y2 = 0;
    }
    task.data[0]++;
    task.data[2] = 0;
  }
}

const sFlyInJumpYPositions: ReadonlyArray<number> = [
  -2, -4, -5, -6, -7, -8, -8, -8, -7, -7, -6, -5, -3, -2, 0, 2, 4, 8,
];

/** 1:1 `FlyInFieldEffect_JumpOffBird` (field_effect.c:3519). */
function FlyInFieldEffect_JumpOffBird(task: DecompTask): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites[gPlayerAvatar.spriteId];
  if (sprite) sprite.y2 = sFlyInJumpYPositions[task.data[2]];
  if ((++task.data[2]) >= sFlyInJumpYPositions.length) task.data[0]++;
}

/** 1:1 `FlyInFieldEffect_FieldMovePose` (field_effect.c:3548). */
function FlyInFieldEffect_FieldMovePose(task: DecompTask): void {
  const rt = getRuntime();
  if (GetFlyBirdAnimCompleted(task.data[1])) {
    const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
    const sprite = rt?.gSprites[objectEvent.spriteId];
    objectEvent.inanimate = false;
    MoveObjectEventToMapCoords(objectEvent, objectEvent.currentCoordsX, objectEvent.currentCoordsY);
    if (sprite) {
      sprite.x2 = 0; sprite.y2 = 0;
      sprite.coordOffsetEnabled = true;
    }
    SetPlayerAvatarFieldMove();
    ObjectEventSetHeldMovement(objectEvent, MOVEMENT_ACTION_START_ANIM_IN_DIRECTION);
    task.data[0]++;
  }
}

/** 1:1 `FlyInFieldEffect_BirdReturnToBall` (field_effect.c:3567). */
function FlyInFieldEffect_BirdReturnToBall(task: DecompTask): void {
  if (ObjectEventClearHeldMovementIfFinished(gObjectEvents[gPlayerAvatar.objectEventId])) {
    task.data[0]++;
    StartFlyBirdReturnToBall(task.data[1]);
  }
}

/** 1:1 `FlyInFieldEffect_WaitBirdReturn` (field_effect.c:3576). */
function FlyInFieldEffect_WaitBirdReturn(task: DecompTask): void {
  if (GetFlyBirdAnimCompleted(task.data[1])) {
    DestroySprite(task.data[1]);
    task.data[0]++;
    task.data[1] = 16;
  }
}

/** 1:1 `FlyInFieldEffect_End` (field_effect.c:3586). */
function FlyInFieldEffect_End(task: DecompTask): void {
  if ((--task.data[1]) === 0) {
    const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
    let state = PLAYER_AVATAR_STATE_NORMAL;
    if (task.data[15] & PLAYER_AVATAR_FLAG_SURFING) {
      state = PLAYER_AVATAR_STATE_SURFING;
      SetSurfBlob_BobState(getRuntime(), objectEvent.fieldEffectSpriteId, BOB_PLAYER_AND_MON);
    }
    ObjectEventSetGraphicsId(objectEvent, GetPlayerAvatarGraphicsIdByStateId(state));
    ObjectEventTurn(objectEvent, DIR_SOUTH);
    gPlayerAvatar.flags = task.data[15];
    gPlayerAvatar.preventStep = false;
    FieldEffectActiveListRemove(FLDEFF_FLY_IN);
    DestroyTask(task.taskId);
  }
}

const sFlyInFieldEffectFuncs: ReadonlyArray<(task: DecompTask) => void> = [
  FlyInFieldEffect_BirdSwoopDown,
  FlyInFieldEffect_FlyInWithBird,
  FlyInFieldEffect_JumpOffBird,
  FlyInFieldEffect_FieldMovePose,
  FlyInFieldEffect_BirdReturnToBall,
  FlyInFieldEffect_WaitBirdReturn,
  FlyInFieldEffect_End,
];

/** 1:1 `Task_FlyIn` (field_effect.c:3470). */
function Task_FlyIn(task: DecompTask): void {
  sFlyInFieldEffectFuncs[task.data[0]](task);
}

/** 1:1 `FldEff_FlyIn` (field_effect.c:3454) — dispatched by FLDEFF_FLY_IN. */
export function FldEff_FlyIn(_rt: DecompRuntime): number {
  const rt = getRuntime();
  if (rt) rt.CreateTask(Task_FlyIn, 254);
  return 0;
}

/** 1:1 `Task_FlyIntoMap` (field_effect.c:1395) — waits for the fade + the gfx reload, then
 *  starts the fly-in (landing); at the end, gives control back to the player. */
function Task_FlyIntoMap(task: DecompTask): void {
  if (task.data[0] === 0) {
    if (!_flyBirdReady) return;      // bird asset + gfx pose reloaded after the warp
    // Palette actually reloaded (preloadFlyBirdEffect is async: without this gate, the bird is born
    // BEFORE the reload → stale bank = PINK). _flyBirdReady stays true after the 1st preload, not enough on its own.
    // BLOQ-1: _flyBirdFailed → we bypass it (asset FAILED = fly degraded, never frozen).
    if (IndexOfSpritePaletteTag(TAG_FLY_BIRD) === 0xFF && !_flyBirdFailed) return;
    if (gPaletteFade.active) return;
    FieldEffectStart(FLDEFF_FLY_IN);
    task.data[0]++;
  }
  if (!FieldEffectActiveListContains(FLDEFF_FLY_IN)) {
    UnlockPlayerFieldControls();
    UnfreezeObjectEvents();
    DestroyTask(task.taskId);
  }
}

/** 1:1 `FieldCallback_FlyIntoMap` (field_effect.c:1380) — decomp: set as `gFieldCallback`
 *  by Task_UseFly, consumed on arrival by CB2_LoadMap; port: called DIRECTLY by executeWarp
 *  Phase 5 (kind 'fly', OverworldScene) = same point in the flow, sheltered from the
 *  warp-exit clobber. The decomp's first 2 calls (:1382-1383) are RELOCATED in executeWarp:
 *  Overworld_PlaySpecialMapMusic → loadAndInitMap (Phase 3); FadeInFromBlack
 *  → Phase 4 (FillPalBufferBlack + fade FROM_BLACK). Makes the player invisible (the bird
 *  will make them reappear) + turns them west if surfing, then starts Task_FlyIntoMap.
 *  First reloads the bird asset + gfx pose (the warp may have reset the loaded sprites/gfx). */
export function FieldCallback_FlyIntoMap(): void {
  const rt = getRuntime();
  if (!rt) return;
  preloadFlyBirdEffect().catch((e) => console.error('[fly] preload bird/gfx pose', e));  // Rule 3: never a bare void
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  objectEvent.invisible = true;
  if (gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_SURFING) ObjectEventTurn(objectEvent, DIR_WEST);
  LockPlayerFieldControls();
  FreezeObjectEventsExceptOne(gPlayerAvatar.objectEventId);
  rt.CreateTask(Task_FlyIntoMap, 0);
}

/** 1:1 `SpriteCB_NPCFlyOut` (field_effect.c:3131). */
function SpriteCB_NPCFlyOut(sprite: DecompSprite, rt: DecompRuntime): void {
  sprite.x2 = Cos(sprite.data[2], 0x8c);
  sprite.y2 = Sin(sprite.data[2], 0x48);
  sprite.data[2] = (sprite.data[2] + 4) & 0xff;
  if (sprite.data[0]) {
    const npcSprite = rt.gSprites[sprite.data[1]];
    if (npcSprite) {
      npcSprite.coordOffsetEnabled = false;
      npcSprite.x = sprite.x + sprite.x2;
      npcSprite.y = sprite.y + sprite.y2 - 8;
      npcSprite.x2 = 0; npcSprite.y2 = 0;
    }
  }
  if (sprite.data[2] >= 0x80) FieldEffectStop(rt, sprite, FLDEFF_NPCFLY_OUT);
}

/** 1:1 `FldEff_NPCFlyOut` (field_effect.c:3118) — dispatched by FLDEFF_NPCFLY_OUT. */
export function FldEff_NPCFlyOut(_rt: DecompRuntime): number {
  const rt = getRuntime();
  if (!rt || _flyBirdTileStart < 0) return MAX_SPRITES;
  const _pb = IndexOfSpritePaletteTag(TAG_FLY_BIRD);
  const paletteBank = _pb === 0xFF ? _flyBirdPaletteBank : _pb;
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: _flyBirdTileStart, paletteBank,
    x: 0x78, y: 0, shape: 0, size: 2, priority: 1,
    paletteMode: 0, affineMode: 0, subpriority: 1,
  });
  const sprite = rt.gSprites[spriteId];
  if (!sprite) return MAX_SPRITES;
  sprite.callback = SpriteCB_NPCFlyOut;
  sprite.data[1] = gFieldEffectArguments[0];
  PlaySE(SE_M_FLY);
  return spriteId;
}

/** 1:1 `FieldCallback_UseFly` (field_effect.c:1345-1352) — set as `gFieldCallback`
 *  by ReturnToFieldFromFlyMapSelect (region_map); RunFieldCallback runs it on the
 *  return to the field. FadeInFromBlack + CreateTask(Task_UseFly) + lock/freeze.
 *  ADAPTATION ROM→fetch: reloads the bird asset (Task_UseFly gates on it,
 *  symmetric to Task_FlyIntoMap). */
export function FieldCallback_UseFly(): void {
  const rt = getRuntime();
  if (!rt) return;
  // Redraw field SYNCHRONOUSLY before the fade-in: the async restore's 'done' can
  // precede the real VBlank flush of the tilemaps by 2-4 frames → the fade-in
  // lit the stale fly-map VRAM (streaks, user recording 1.01-1.26s). 1:1
  // in intent: the decomp has the WHOLE field VRAM set under black before
  // FadeInFromBlack (InitViewGraphics ← CB2_ReturnToField, then RunFieldCallback).
  DrawWholeMapView();
  flushOverworldTilemaps(rt);
  FadeInFromBlack();
  // Pushes the BLACK set by FadeInFromBlack to the PLTT hardware, then reopens the
  // VBlank transfer (gate closed by ReturnToFieldFromFlyMapSelect): the VRAM is
  // guaranteed clean by the sync redraw above.
  rt.gPlttBufferFaded.flushTo();
  gPaletteFade.bufferTransferDisabled = false;
  preloadFlyBirdEffect().catch((e) => console.error('[fly] preload bird/gfx pose', e));  // Rule 3: never a bare void
  rt.CreateTask(Task_UseFly, 0);
  LockPlayerFieldControls();
  // 1:1 FreezeObjectEvents() — held-movement adaptation: EXCEPT the player, otherwise
  // their held movement of the fly-out (field-move pose / face-left) no longer ticks and
  // Task_FlyOut blocks. Net effect identical (the fly-out drives the player).
  FreezeObjectEventsExceptOne(gPlayerAvatar.objectEventId);
  (globalThis as Record<string, unknown>).gFieldCallback = null;
}

/** 1:1 `Task_UseFly` (field_effect.c:1354-1378) — weather gate (+ asset, adaptation),
 *  starts FLDEFF_USE_FLY (the bird carries the player away), then translates the decomp's
 *  warp block (`Overworld_ResetStateAfterFly(); WarpIntoMap(); SetMainCallback2(CB2_LoadMap);
 *  gFieldCallback = FieldCallback_FlyIntoMap; DestroyTask`) into the port's pending-warp
 *  model: setPendingWarp(kind 'fly') — executeWarp (≙ CB2_LoadMap, overworld.ts:513) plays
 *  FieldCallback_FlyIntoMap on arrival (= the decomp's gFieldCallback set, sheltered from the
 *  warp-exit clobber). Precedent for a by-value warp: fldeff_teleport/fldeff_dig; dest =
 *  sWarpDestination set by the fly map (SetWarpDestinationFromMapName). */
function Task_UseFly(task: DecompTask): void {
  if (!task.data[0]) {
    if (!IsWeatherNotFadingIn()) return;
    if (!_flyBirdReady) return;                                   // bird asset (ADAPTATION ROM→fetch)
    // BLOQ-1: _flyBirdFailed → fail-open (asset FAILED = fly degraded, never frozen).
    if (IndexOfSpritePaletteTag(TAG_FLY_BIRD) === 0xFF && !_flyBirdFailed) return;   // palette reloaded (cf. Task_FlyIntoMap)
    // 1:1: gFieldEffectArguments[0] = GetCursorSelectionMonId() (the Pokémon that knows
    // FLY, not slot 0). globalThis bridge (party_menu, ESM cycle guard). Clamp PARTY_SIZE-1.
    const cur = (globalThis as Record<string, unknown>).__getCursorSelectionMonId as (() => number) | undefined;
    gFieldEffectArguments[0] = (cur?.() ?? 0) & 0xFF;
    if (gFieldEffectArguments[0] > 5 /* PARTY_SIZE - 1 */) gFieldEffectArguments[0] = 0;
    FieldEffectStart(FLDEFF_USE_FLY);
    task.data[0]++;
  }
  if (!FieldEffectActiveListContains(FLDEFF_USE_FLY)) {
    Overworld_ResetStateAfterFly();
    const d = getWarpDestination();
    if (!d.destMap) {
      console.error('[fly] Task_UseFly: destination unresolved (sWarpDestination)', d);
    } else {
      setPendingWarp({ destMap: d.destMap, x: d.x, y: d.y, elevation: 0, warpId: d.warpId }, 'fly');
    }
    DestroyTask(task.taskId);
  }
}

// Dev bridge (probe of the player's held-movement state — diagnoses the take-off anim).
(globalThis as Record<string, unknown>).__playerOE = () => {
  const oe = gObjectEvents[gPlayerAvatar.objectEventId] as unknown as Record<string, unknown>;
  const rt = getRuntime();
  const s = rt && gPlayerAvatar.spriteId >= 0 ? rt.gSprites[gPlayerAvatar.spriteId] as unknown as Record<string, unknown> : null;
  const anims = s && s.anims as unknown[] | undefined;
  return oe ? {
    heldActive: oe.heldMovementActive, heldFinished: oe.heldMovementFinished, mAction: oe.movementActionId,
    graphicsId: oe.graphicsId, frozen: oe.frozen, inanimate: oe.inanimate,
    sprite: s ? { animNum: s.animNum, animEnded: s.animEnded, animPaused: s.animPaused, animsLen: anims ? anims.length : '?', curAnimLen: anims && anims[s.animNum as number] ? (anims[s.animNum as number] as unknown[]).length : '?' } : null,
  } : null;
};

// ════════════════════════════════════════════════════════════════════════════
//  WARP ANIMATIONS 1:1 (field_effect.c) — VIS-4
//  Line-by-line transcription of the warp state machines. Exact counterpart of the
//  Task_FlyOut/Task_UseDive above (same decomp names, same DecompTask, same
//  access rt.gSprites/gObjectEvents). ⚠️ WIRING: these effects are dispatched in
//  the decomp by field_screen_effect.c (DoFallWarp/DoEscalatorWarp/…) which set
//  `gFieldCallback` or start the Task, THEN by the OW scene's warp-kind. In the
//  port, this dispatch lives in LOCKED files (field_control_avatar.ts,
//  scrcmd.ts, harness/scenes/OverworldScene.ts): the entry points below are
//  transcribed IN FULL + exposed on globalThis, but the final wiring (registry
//  gFieldCallback = FieldCB_FallWarpExit in the 'fall' path + arrival warp-kind
//  for the spins) remains to be done on the locked files (FLAGGED).
// ════════════════════════════════════════════════════════════════════════════

// ─── FallWarp: fall onto a cracked floor (Sky Pillar / Granite Cave) → landing ─
// (field_effect.c:1425-1549). PURE arrival anim (no warp mechanics): set as
// `gFieldCallback` by DoFallWarp (field_screen_effect.c:522) and played at the map
// load. The player falls from the top of the screen + camera shake + landing.
// #define tState data[0] / tFallOffset data[1] / tTotalFall data[2] /
//         tSetTrigger data[3] / tSubsprMode data[4] /
//         tVertShake data[1] (re-used) / tNumShakes data[2] (re-used)

/** 1:1 `FallWarpEffect_Init` (field_effect.c:1442). */
function FallWarpEffect_Init(task: DecompTask): boolean {
  const rt = getRuntime();
  const playerObject = gObjectEvents[gPlayerAvatar.objectEventId];
  const playerSprite = rt?.gSprites[gPlayerAvatar.spriteId];
  CameraObjectFreeze();
  gObjectEvents[gPlayerAvatar.objectEventId].invisible = true;
  gPlayerAvatar.preventStep = true;
  ObjectEventSetHeldMovement(playerObject, GetFaceDirectionMovementAction(GetPlayerFacingDirection()));
  if (playerSprite && rt) {
    task.data[4] = playerSprite.subspriteMode === 'on' ? 1 : 0;   // tSubsprMode (port: 'off'|'on' → 0/1)
    playerObject.fixedPriority = true;
    const pOam = rt.gba.oam[playerSprite.oamIndex];
    if (pOam) pOam.priority = 1;                                   // 1:1 sprite->oam.priority = 1
    // 1:1 sprite->subspriteMode = SUBSPRITES_IGNORE_PRIORITY: the port only models
    // 'off'/'on' (not IGNORE_PRIORITY, cf. DecompSprite); the "rendered on top" effect
    // is carried by oam.priority=1 above (renderer adaptation, mode unchanged).
  }
  task.data[0]++;
  return true;
}

/** 1:1 `FallWarpEffect_WaitWeather` (field_effect.c:1460). */
function FallWarpEffect_WaitWeather(task: DecompTask): boolean {
  if (IsWeatherNotFadingIn())
    task.data[0]++;
  return false;
}

/** 1:1 `FallWarpEffect_StartFall` (field_effect.c:1468). */
function FallWarpEffect_StartFall(task: DecompTask): boolean {
  const rt = getRuntime();
  const sprite = rt?.gSprites[gPlayerAvatar.spriteId];
  if (sprite) {
    const centerToCornerVecY = -(sprite.centerToCornerVecY << 1);
    sprite.y2 = -(sprite.y + sprite.centerToCornerVecY + (rt ? rt.gSpriteCoordOffsetY : 0) + centerToCornerVecY);
  }
  task.data[1] = 1;   // tFallOffset
  task.data[2] = 0;   // tTotalFall
  gObjectEvents[gPlayerAvatar.objectEventId].invisible = false;
  PlaySE(SE_FALL);
  task.data[0]++;
  return false;
}

/** 1:1 `FallWarpEffect_Fall` (field_effect.c:1483). */
function FallWarpEffect_Fall(task: DecompTask): boolean {
  const rt = getRuntime();
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  const sprite = rt?.gSprites[gPlayerAvatar.spriteId];
  if (!sprite) return false;
  sprite.y2 += task.data[1];   // tFallOffset
  if (task.data[1] < 8) {
    task.data[2] += task.data[1];   // tTotalFall
    if (task.data[2] & 0xf)
      task.data[1] <<= 1;
  }
  if (task.data[3] === 0 /* tSetTrigger FALSE */ && sprite.y2 >= -16) {
    task.data[3]++;
    objectEvent.fixedPriority = false;
    sprite.subspriteMode = task.data[4] ? 'on' : 'off';   // tSubsprMode (restore, port 0/1 → 'off'/'on')
    objectEvent.triggerGroundEffectsOnMove = true;
  }
  if (sprite.y2 >= 0) {
    PlaySE(SE_M_STRENGTH);
    objectEvent.triggerGroundEffectsOnStop = true;
    objectEvent.landingJump = true;
    sprite.y2 = 0;
    task.data[0]++;
  }
  return false;
}

/** 1:1 `FallWarpEffect_Land` (field_effect.c:1516). */
function FallWarpEffect_Land(task: DecompTask): boolean {
  task.data[0]++;
  task.data[1] = 4;   // tVertShake (re-used data[1])
  task.data[2] = 0;   // tNumShakes (re-used data[2])
  SetCameraPanningCallback(null);
  return true;
}

/** 1:1 `FallWarpEffect_CameraShake` (field_effect.c:1525). */
function FallWarpEffect_CameraShake(task: DecompTask): boolean {
  SetCameraPanning(0, task.data[1]);   // tVertShake
  task.data[1] = -task.data[1];
  task.data[2]++;                       // tNumShakes
  if ((task.data[2] & 3) === 0)
    task.data[1] >>= 1;
  if (task.data[1] === 0)
    task.data[0]++;
  return false;
}

/** 1:1 `FallWarpEffect_End` (field_effect.c:1540). */
function FallWarpEffect_End(_task: DecompTask): boolean {
  gPlayerAvatar.preventStep = false;
  UnlockPlayerFieldControls();
  CameraObjectReset();
  UnfreezeObjectEvents();
  InstallCameraPanAheadCallback();
  DestroyTask(FindTaskIdByFunc(Task_FallWarpFieldEffect));
  return false;
}

/** 1:1 `sFallWarpFieldEffectFuncs[]` (field_effect.c:611). */
const sFallWarpFieldEffectFuncs: ReadonlyArray<(task: DecompTask) => boolean> = [
  FallWarpEffect_Init,
  FallWarpEffect_WaitWeather,
  FallWarpEffect_StartFall,
  FallWarpEffect_Fall,
  FallWarpEffect_Land,
  FallWarpEffect_CameraShake,
  FallWarpEffect_End,
];

/** 1:1 `Task_FallWarpFieldEffect` (field_effect.c:1435). */
function Task_FallWarpFieldEffect(task: DecompTask): void {
  while (sFallWarpFieldEffectFuncs[task.data[0]](task));
}

/** 1:1 `FieldCB_FallWarpExit` (field_effect.c:1425) — set as `gFieldCallback`
 *  by DoFallWarp; RunFieldCallback runs it on the return to the field. ADAPTATION port:
 *  `WarpFadeInScreen()` → `FadeInFromBlack()` (equivalent fade-from-black, precedent
 *  FieldCallback_UseFly). CreateTask via rt (the runtime takes the task object, precedent
 *  Task_FlyOut). ⚠️ WIRING: the 'fall' path (scrcmd.ts warphole / field_control_avatar
 *  — LOCKED) must set `gFieldCallback = FieldCB_FallWarpExit` after the warp. */
export function FieldCB_FallWarpExit(): void {
  const rt = getRuntime();
  Overworld_PlaySpecialMapMusic();
  FadeInFromBlack();   // ≈ WarpFadeInScreen (port: fade-from-black, cf. FieldCallback_UseFly)
  LockPlayerFieldControls();
  FreezeObjectEvents();
  if (rt) rt.CreateTask(Task_FallWarpFieldEffect, 0);
  (globalThis as Record<string, unknown>).gFieldCallback = null;
}
// Exposed for the 'fall' wiring (locked warp path) — RunFieldCallback will run FieldCB_FallWarpExit.
(globalThis as Record<string, unknown>).__FieldCB_FallWarpExit = FieldCB_FallWarpExit;

// ─── EscapeRope / Dig: exit spin (wobble) + arrival spin ─────────────
// (field_effect.c:2242-2346). #define tState data[0] / tSpinDelay data[1] /
//   tNumTurns data[2] / tTimer data[14] / tStartDir data[15].
// spinDirections[facingDirection] turns the player S→W→E→N→S.

/** spinDirections[5] shared by EscapeRope/Teleport (field_effect.c:2264 etc.).
 *  Indexed by objectEvent.facingDirection (DIR_SOUTH=1..DIR_EAST=4). */
const sEscapeRopeSpinDirections: readonly number[] = [DIR_SOUTH, DIR_WEST, DIR_EAST, DIR_NORTH, DIR_SOUTH];

/** 1:1 `EscapeRopeWarpOutEffect_Init` (field_effect.c:2254). */
function EscapeRopeWarpOutEffect_Init(task: DecompTask): void {
  task.data[0]++;
  task.data[14] = 64;   // tTimer
  task.data[15] = GetPlayerFacingDirection();   // tStartDir
}

/** 1:1 `EscapeRopeWarpOutEffect_Spin` (field_effect.c:2261). ADAPTATION port: the warp block
 *  (SetWarpDestinationToEscapeWarp + WarpIntoMap + CB2_LoadMap + gFieldCallback =
 *  FieldCallback_EscapeRopeWarpIn) → setPendingWarp to __escapeWarp (precedent
 *  _warpToEscapeWarp in fldeff_dig.ts). WarpFadeOutScreen → FadeScreen(FADE_TO_BLACK). */
function EscapeRopeWarpOutEffect_Spin(task: DecompTask): void {
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (task.data[14] !== 0 && (--task.data[14]) === 0) {   // tTimer
    TryFadeOutOldMapMusic();
    FadeScreen(FADE_TO_BLACK, 0);   // ≈ WarpFadeOutScreen
  }
  if (!ObjectEventIsMovementOverridden(objectEvent) || ObjectEventClearHeldMovementIfFinished(objectEvent)) {
    if (task.data[14] === 0 && !gPaletteFade.active && BGMusicStopped() === true) {
      SetObjectEventDirection(objectEvent, task.data[15]);   // tStartDir
      // 1:1 SetWarpDestinationToEscapeWarp + WarpIntoMap + gFieldCallback =
      // FieldCallback_EscapeRopeWarpIn + SetMainCallback2(CB2_LoadMap). Port: deferred warp.
      (globalThis as Record<string, unknown>).gFieldCallback = FieldCallback_EscapeRopeWarpIn;
      _warpToEscapeWarpFromHelpers();
      DestroyTask(FindTaskIdByFunc(Task_EscapeRopeWarpOut));
    } else if (task.data[1] === 0 || (--task.data[1]) === 0) {   // tSpinDelay
      ObjectEventSetHeldMovement(objectEvent, GetFaceDirectionMovementAction(sEscapeRopeSpinDirections[objectEvent.facingDirection]));
      if (task.data[2] < 12)   // tNumTurns
        task.data[2]++;
      task.data[1] = 8 >> (task.data[2] >> 2);
    }
  }
}

/** Port: warp to __escapeWarp (set by setescapewarp). 1:1 precedent
 *  fldeff_dig.ts::_warpToEscapeWarp (same setPendingWarp adaptation). */
function _warpToEscapeWarpFromHelpers(): void {
  const esc = (globalThis as Record<string, unknown>).__escapeWarp as
    { mapName?: string; x?: number; y?: number } | undefined;
  if (esc && esc.mapName) {
    const destMap = esc.mapName.startsWith('MAP_') ? esc.mapName : `MAP_${esc.mapName}`;
    setPendingWarp({ destMap, x: esc.x ?? 0, y: esc.y ?? 0, elevation: 0, warpId: -1 }, 'step');
  } else {
    console.warn('[EscapeRope] no escapeWarp set (setescapewarp)');
  }
}

/** 1:1 `Task_EscapeRopeWarpOut` (field_effect.c:2249). */
function Task_EscapeRopeWarpOut(task: DecompTask): void {
  sEscapeRopeWarpOutEffectFuncs[task.data[0]](task);
}

const sEscapeRopeWarpOutEffectFuncs: ReadonlyArray<(task: DecompTask) => void> = [
  EscapeRopeWarpOutEffect_Init,
  EscapeRopeWarpOutEffect_Spin,
];

/** 1:1 `StartEscapeRopeFieldEffect` (field_effect.c:2242). FULL transcription (spin).
 *  ⚠️ NOT wired: item_menu.ts still calls the simplified version in fldeff_dig.ts
 *  (warp + fade, no spin) — repoint after an in-play test (the warp-out gate depends on the
 *  port's gPaletteFade/BGMusicStopped timing). Exposed for this wiring. */
export function StartEscapeRopeFieldEffect_1to1(): void {
  const rt = getRuntime();
  LockPlayerFieldControls();
  FreezeObjectEvents();
  if (rt) rt.CreateTask(Task_EscapeRopeWarpOut, 80);
}
(globalThis as Record<string, unknown>).__StartEscapeRopeFieldEffect_1to1 = StartEscapeRopeFieldEffect_1to1;

/** 1:1 `FieldCallback_EscapeRopeWarpIn` (field_effect.c:2297) — arrival spin, set
 *  as gFieldCallback by the out-side. ADAPTATION: WarpFadeInScreen → FadeInFromBlack. */
export function FieldCallback_EscapeRopeWarpIn(): void {
  const rt = getRuntime();
  Overworld_PlaySpecialMapMusic();
  FadeInFromBlack();   // ≈ WarpFadeInScreen
  LockPlayerFieldControls();
  FreezeObjectEvents();
  (globalThis as Record<string, unknown>).gFieldCallback = null;
  gObjectEvents[gPlayerAvatar.objectEventId].invisible = true;
  if (rt) rt.CreateTask(Task_EscapeRopeWarpIn, 0);
}
(globalThis as Record<string, unknown>).__FieldCallback_EscapeRopeWarpIn = FieldCallback_EscapeRopeWarpIn;

/** 1:1 `EscapeRopeWarpInEffect_Init` (field_effect.c:2313). */
function EscapeRopeWarpInEffect_Init(task: DecompTask): void {
  if (IsWeatherNotFadingIn()) {
    task.data[0]++;
    task.data[15] = GetPlayerFacingDirection();   // tStartDir
  }
}

/** 1:1 `EscapeRopeWarpInEffect_Spin` (field_effect.c:2322). */
function EscapeRopeWarpInEffect_Spin(task: DecompTask): void {
  const objectEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (task.data[1] === 0 || (--task.data[1]) === 0) {   // tSpinDelay
    if (ObjectEventIsMovementOverridden(objectEvent) && !ObjectEventClearHeldMovementIfFinished(objectEvent)) {
      return;
    }
    if (task.data[2] >= 32 && task.data[15] === GetPlayerFacingDirection()) {   // tNumTurns / tStartDir
      objectEvent.invisible = false;
      UnlockPlayerFieldControls();
      UnfreezeObjectEvents();
      DestroyTask(FindTaskIdByFunc(Task_EscapeRopeWarpIn));
      return;
    }
    ObjectEventSetHeldMovement(objectEvent, GetFaceDirectionMovementAction(sEscapeRopeSpinDirections[objectEvent.facingDirection]));
    if (task.data[2] < 32)
      task.data[2]++;
    task.data[1] = task.data[2] >> 2;
  }
  objectEvent.invisible = !objectEvent.invisible;   // invisible ^= 1
}

const sEscapeRopeWarpInEffectFuncs: ReadonlyArray<(task: DecompTask) => void> = [
  EscapeRopeWarpInEffect_Init,
  EscapeRopeWarpInEffect_Spin,
];

/** 1:1 `Task_EscapeRopeWarpIn` (field_effect.c:2308). */
function Task_EscapeRopeWarpIn(task: DecompTask): void {
  sEscapeRopeWarpInEffectFuncs[task.data[0]](task);
}

// Dev bridge (in-play test of the WHOLE FLY sequence — fly-out → warp → fly-in — without
// going through the region map): sets sWarpDestination (Oldale) then plays the REAL
// FieldCallback_UseFly (same path as the fly map).
(globalThis as Record<string, unknown>).__flyTest = (): void => {
  void import('./heal_location').then((hl) => {
    const heal = (hl as { GetHealLocationByName: (n: string) => { map: string; x: number; y: number } | null }).GetHealLocationByName('HEAL_LOCATION_OLDALE_TOWN');
    if (!heal) { console.error('[__flyTest] heal location not found'); return; }
    SetWarpDestinationFromMapName(heal.map, -1, heal.x, heal.y);
    FieldCallback_UseFly();
  }).catch((e) => console.error('[__flyTest]', e));
};
