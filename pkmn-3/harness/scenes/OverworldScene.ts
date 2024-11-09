/**
 * OverworldScene — sanity check Phase 4.1 map loader.
 *
 * Loads Littleroot Town (= MAP_LITTLEROOT_TOWN) via map-loader.ts native, composes it
 * into BG1/BG2/BG3 1:1 decomp `sOverworldBgTemplates` (overworld.c:266), and displays
 * the result via the GBA pixel-perfect compositor.
 *
 * Validation: if the map visually resembles Littleroot Town GBA (= the houses, the
 * grass, the paths), Phase 4.1 is good.
 *
 * No player avatar / npcs / scripts for now (= Phase 4.2-4.5).
 *
 * Activation: add to the main.ts scene array, or `scene.start('OverworldScene')`.
 */
import Phaser from 'phaser';
import { GAME_W, GAME_H } from '../config';
import { Gba } from '../gba/gba';
import { GbaPhaserBridge } from '../gba/phaser-bridge';
import { DecompRuntime, InitKeys, REG_OFFSET_DISPCNT } from '../runtime/decomp-runtime';
import { setGlobalRuntime, resetObjAllocations, ResetTasks, ResetPaletteFade, FreeAllSpritePalettes } from '../runtime/decomp-globals';
import { startM4aNativeAudio } from '../m4a/native';
import { ResetSpriteData } from '../../src/sprite';
import { CB2_NewGame, CB2_ContinueSavedGame, primeFieldInitDeps } from '../../src/overworld';
import { SetOverworldHost, SetMainCB2Fn } from '../../src/engine/overworld-host';
// Reusable boot intro (unified intro+OW host — THE default boot since 2026-07-10).
import { registerIntroSpriteCallbacks, bootIntroSequence } from '../boot/intro-host';
import { exposeGbaGlobals } from '../runtime/gba-global-scope';
import {
  loadMapByName,
  loadMapHeader,
  InitMap,
  InitMapFromSavedGame,
  CopyMapTilesetsToVram,
  LoadMapTilesetPalettes,
  MAP_OFFSET,
  TransitionToConnection,
  MoveMapViewToBackup,
  CONNECTION_NORTH,
  CONNECTION_SOUTH,
  CONNECTION_WEST,
  CONNECTION_EAST,
  gMapHeader,
} from '../../src/fieldmap';
import type { MapHeader, WarpEvent } from '../../src/fieldmap';
import {
  DrawWholeMapView,
  flushOverworldTilemaps,
  clearOverworldTilemaps,
  ResetFieldCamera,
  ResetCameraUpdateInfo,
  InitCameraUpdateCallback,
  InstallCameraPanAheadCallback,
  UpdateCameraPanning,
  FieldUpdateBgTilemapScroll,
  CameraUpdate,
  SetCameraTopLeftCoords,
  GetCameraTopLeftCoords,
  SetSpritePosToMapCoords,
  gFieldCamera,
  gTotalCamera,
  IsBgRedrawPending,
  ClearBgRedrawPending,
  getPendingConnection,
  clearPendingConnection,
  gCamera,
} from '../../src/field_camera';
import type { PendingConnection } from '../../src/field_camera';
import {
  InitPlayerAvatar,
  PlayerStep,
  UpdatePlayerAvatarTransitionState,
  DestroyPlayerAvatar,
  SetPlayerVisibility,
  GetPlayerFacingDirection,
  SetPlayerAvatarTransitionFlags,
  PreloadObjectEventGraphics,
  GetPlayerAvatarGraphicsIdByStateId,
  DIR_NONE,
  DIR_NORTH,
  DIR_SOUTH,
  DIR_EAST,
  DIR_WEST,
  NOT_MOVING,
  T_NOT_MOVING,
  gPlayerAvatar,
} from '../../src/field_player_avatar';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from '../../src/engine/save/save-block-state';
import { SetObjectEventDirection, gObjectEvents } from '../../src/event_object_movement';
import { CopyPartyAndObjectsFromSave, SetCurrentMap, GetCurrentMap, LoadObjEventTemplatesFromHeader } from '../../src/load_save';
import {
  SpawnObjectEventsOnMap,
  SpawnObjectEventsOnReturnToField,
  UpdateObjectEvents,
  TickObjectEventMovements,
  resetObjectEventAllocations,
  destroyAllNpcSprites,
  UpdateObjectEventsForCameraUpdate,
  UpdateObjectEventCoordsForCameraUpdate,
  preloadNpcGraphicsForMap,
  FreezeObjectEvents,
  UnfreezeAllNpcs as UnfreezeObjectEvents,
  ApplyLevitateMovement_TickAll,
  ResetLevitateMovementTasks,
  InitReflectionDistortion,
  UpdateReflectionDistortionMatrices,
} from '../../src/event_object_movement';
import { applyMovement, isMovementDone } from '../../src/engine/field/movement-system';
import { ScriptMovement_MoveObjects, ScriptMovement_Reset } from '../../src/script_movement';
import { SetFieldEffectRuntime } from '../../src/field_effect';
import { decideBootMode, preloadBootData } from '../boot/boot-mode';
import { installInputHandlers, setHeldKeysOverride } from '../runtime/input-handler';
import { installEngineDevtools } from '../devtools/engine-devtools';
// DEVTOOLS: 3 test maps (MAP_DEBUG_1/2/3) to exercise all the HMs without
// crossing Hoenn. Arms a provider in the map-loader (no-op in prod). dev.debugMap(1|2|3).
import { installDebugMaps } from '../devtools/debug-maps';
import {
  loadMapScripts,
  ScriptContext_RunScript,
  ScriptContext_Init,
  ScriptContext_Snapshot,
  ScriptContext_Restore,
  LockPlayerFieldControls,
  UnlockPlayerFieldControls,
  ArePlayerFieldControlsLocked,
  RunOnTransitionMapScript,
  RunOnResumeMapScript,
  TryRunOnFrameMapScript,
  TryRunOnWarpIntoMapScript,
} from '../../src/script';
// 1:1 decomp `DoCB1_Overworld` (overworld.c:1438): the player INPUT layer goes through
// FieldClearPlayerInput → FieldGetPlayerInput → ProcessPlayerFieldInput → PlayerStep.
import {
  FieldClearPlayerInput,
  FieldGetPlayerInput,
  ProcessPlayerFieldInput,
  type FieldInput,
} from '../../src/field_control_avatar';
// Pending-warp mechanism + warp helpers: dissolved into their 1:1 mirrors
// (unification batch 16) — overworld.ts / field_screen_effect.ts / field_control_avatar.ts.
import {
  getPendingWarp,
  setPendingWarp,
  getPlayerCoordsFromWarp,
  GetDynamicWarp,
} from '../../src/overworld';
import { getExitTaskKindFor, getMetatileBehaviorAtPlayerPos, FillPalBufferWhite, FieldCB_SpinEnterWarp } from '../../src/field_screen_effect';
import { DoEscalatorWarp, DoLavaridgeGymB1FWarp, DoLavaridgeGym1FWarp,
         FieldCallback_EscalatorWarpIn, FieldCB_LavaridgeGymB1FWarpExit,
         AbortEscalatorWarpOut, AbortLavaridgeGymB1FWarp, AbortLavaridgeGym1FWarp } from '../../src/field_screen_effect';
import { MB_UP_ESCALATOR, MB_DOWN_ESCALATOR } from '../../include/constants/metatile_behaviors';
// Cave↔outdoor fade 1:1 (WarpFadeIn/OutScreen, field_screen_effect.c:74/100):
// GetMapPairFadeTo/FromType (fldeff_flash.ts) chooses WHITE vs BLACK. Scene import (sink) —
// NOT from overworld (static cycle overworld↔fldeff_flash via field_effect_helpers).
import { GetMapPairFadeToType, GetMapPairFadeFromType } from '../../src/fldeff_flash';
import type { WarpKind } from '../../src/field_control_avatar';
import {
  GetDoorSoundEffect,
  FieldAnimateDoorOpen,
  FieldAnimateDoorClose,
  FieldSetDoorOpened,
  preloadDoorTiles,
} from '../../src/field_door';
import {
  CreateWarpArrowSprite,
  DestroyWarpArrowSprite,
  HideShowWarpArrow,
} from '../../src/field_player_avatar';
import { preloadEmoteIcons } from '../../src/trainer_see';
import { UpdateTVScreensOnMap } from '../../src/tv';
import {
  preloadTallGrassEffect,
  TrySpawnTallGrassOnReturnToField,
} from '../../src/field_effect_helpers';
import { preloadSparkleEffect } from '../../src/field_effect_helpers';
import { preloadCutGrassEffect } from '../../src/fldeff_cut';
// Reserves GENERAL_0/GENERAL_1 in [12,16) BEFORE the other field effects (otherwise slot
// starvation → dust/splash/feet-in-water rendered black, palBank=255). See field_effect_helpers.ts.
import { preloadGeneralFieldEffectPalettes } from '../../src/field_effect_helpers';
import { DoTimeBasedEvents } from '../../src/clock';
import { SetUpFieldTasks } from '../../src/field_tasks';
import { StartWeather, preloadWeatherFogPalette, gWeatherPtr, FadeScreen, FADE_FROM_BLACK } from '../../src/field_weather';
import { DoCurrentWeather, SetSavedWeatherFromCurrMapHeader, preloadWeatherAshSprites, preloadWeatherFogHorizontalSprites, preloadWeatherCloudSprites, preloadWeatherSandstormSprites, preloadWeatherFogDiagonalSprites, preloadWeatherSnowSprites, preloadWeatherBubbleSprites, preloadWeatherRainSprites } from '../../src/field_weather_effect';
import { setReservedSpritePaletteCount } from '../../src/sprite';
import {
  SetDefaultFlashLevel, ResetScreenForMapLoad, InitOverworldGraphicsRegisters,
  InitCurrentFlashLevelScanlineEffect,
  Overworld_PlaySpecialMapMusic, TransitionMapMusic,
  TryFadeOutOldMapMusic, BGMusicStopped, SetWarpDestinationFromMapName,
  ApplyCurrentWarp, Overworld_GetMapHeaderByGroupAndId,
  GetInitialPlayerAvatarState, ResetInitialPlayerAvatarState,
  UpdateEscapeWarp, GetCurrentMapType, GetLastUsedWarpMapType, GetDestinationWarpMapType,
} from '../../src/overworld';
import { MAP_CONSTANTS } from '../../include/constants/map_groups';
import { OBJ_PALSLOT_COUNT } from '../../include/event_object_movement';
// Side effect: registers DoCoordEventWeather (weather coord events, e.g. ash on Route 113).
import '../../src/coord_event_weather';
// Jump dust (FldEff_Dust): migrated into the 1:1 mirror game/field_effect_helpers.ts
// (jump-impact config-driven, preloaded via preloadJumpImpactEffects, ticked by the global callback).
// Ripple: migrated into the 1:1 mirror game/field_effect_helpers.ts (one-shot via
// WaitFieldEffectSpriteAnim — ticked + auto-despawned by the global callback).
import { preloadRippleEffect } from '../../src/field_effect_helpers';
// Long grass: migrated into the 1:1 mirror game/field_effect_helpers.ts (sprite.callback,
// ticked + auto-despawned by the global runSpriteCallbacks callback).
import { preloadLongGrassEffect } from '../../src/field_effect_helpers';
// Short grass: migrated into the 1:1 mirror game/field_effect_helpers.ts (sprite.callback).
import { preloadShortGrassEffect } from '../../src/field_effect_helpers';
// Jump impact (jump tall/long grass + small/big splash): migrated into the 1:1 mirror.
import { preloadJumpImpactEffects } from '../../src/field_effect_helpers';
// Splash + feet-in-flowing-water: migrated into the 1:1 mirror game/field_effect_helpers.ts.
import { preloadSplashEffect } from '../../src/field_effect_helpers';
// Footprints / tire tracks: migrated into the 1:1 mirror game/field_effect_helpers.ts
// (sprite.callback UpdateFootprintsTireTracksFieldEffect, ticked by the global callback).
import { preloadFootprintsEffects } from '../../src/field_effect_helpers';
// Sand pile: migrated into the 1:1 mirror game/field_effect_helpers.ts (sprite.callback model,
// no more pool or manual Update — the global runSpriteCallbacks callback ticks it).
// Sand pile + hot springs: migrated into the 1:1 mirror game/field_effect_helpers.ts
// (sprite.callback model — the global runSpriteCallbacks callback ticks them).
import { preloadSandPileEffect, preloadHotSpringsEffect } from '../../src/field_effect_helpers';
// Bubbles: migrated into the 1:1 mirror game/field_effect_helpers.ts (one-shot sprite.callback).
import { preloadBubblesEffect } from '../../src/field_effect_helpers';
// Ash: migrated into the 1:1 mirror game/field_effect_helpers.ts (3-state machine, sprite.callback).
import { preloadAshEffect, preloadAshLaunchPuffEffect } from '../../src/field_effect_helpers';
// Surf blob (surf mount): migrated into the 1:1 mirror game/field_effect_helpers.ts
// (sprite.callback UpdateSurfBlobFieldEffect + SpriteCB_UnderwaterSurfBlob, ticked by the global callback).
import { preloadSurfBlobEffect } from '../../src/field_effect_helpers';
import { preloadDisguiseEffects } from '../../src/field_effect_helpers';
import { preloadShadowEffect } from '../../src/field_effect_helpers';
import { preloadPokecenterHealEffect, preloadHallOfFameRecordEffect, preloadFieldMoveShowMonEffect } from '../../src/field_effect_helpers';
import { FieldCallback_FlyIntoMap, FieldCB_FallWarpExit } from '../../src/field_effect_helpers';
import { PlaySE } from '../runtime/decomp-globals';
import {
  SE_EXIT,
  SE_WARP_IN,
} from '../../include/constants/songs';
import {
  InitFieldMessageBox,
  TickFieldMessageBox,
  preloadStandardMenuPalette,
} from '../../src/field_message_box';
import { TickStartMenu } from '../../src/start_menu';
import { TickBedroomPC } from '../../src/player_pc';
import { TickShop } from '../../src/shop';
import { TickPCAnim } from '../../src/field_specials';
import { TickRegionMap } from '../../src/engine/field/region-map';
import { syncSubspriteOam } from '../../src/event_object_movement';
import { preloadFontData } from '../../src/text';
import { preloadTextWindowFrames } from '../../src/text_window';
import { FillPalBufferBlack } from '../runtime/decomp-globals';
// Side-effect import: registers gSpecials[] stubs (1:1 decomp scrcmd ScrCmd_special).
import '../../src/engine/script/specials-registry';
// Side-effect import: registers pokemon_size_record specials (Seedot/Lotad).
import '../../src/pokemon_size_record';
// Side-effect import: registers secret_base specials (cur base helpers).
import '../../src/secret_base';
import { ShowMapNamePopup, preloadMapNames } from '../../src/map_name_popup';
import { loadGameData, installDexDevtools } from '../../src/engine/data/game-data';
import {
  InitTilesetAnimations,
  UpdateTilesetAnimations,
  TransferTilesetAnimsBuffer,
} from '../../src/tileset_anims';

/** 1:1 decomp `GetWalkNormalMovementAction` (event_object_movement.c:4959,
 *  via `dirn_to_anim` macro). Map direction → walk_normal movement action
 *  label. Used by `Task_ExitNonAnimDoor` case 1 to push 1 tile in the
 *  current facing. Our equivalent: convert the facing into an action
 *  string compatible with applyMovement. */
function _walkActionForDirection(dir: number): string {
  if (dir === DIR_NORTH) return 'walk_up';
  if (dir === DIR_SOUTH) return 'walk_down';
  if (dir === DIR_WEST)  return 'walk_left';
  if (dir === DIR_EAST)  return 'walk_right';
  // Defensive default: decomp line 4955 sets direction=0 (= DIR_NONE) if
  // out of range, which returns `gWalkNormalMovementActions[0]` =
  // MOVEMENT_ACTION_WALK_NORMAL_DOWN (= south). Matches our default 'walk_down'.
  return 'walk_down';
}

// (Shadow tracker `_currentMapBgmId` REMOVED 2026-07-02: single source of truth =
// sCurrentMapMusic in src/sound.ts, dedup = 1:1 guard
// `music != GetCurrentMapMusic()` of Overworld_PlaySpecialMapMusic.)

// 1:1 decomp `DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP` flags.
const DISPCNT_OBJ_ON = 0x1000;
const DISPCNT_OBJ_1D_MAP = 0x40;
const DISPCNT_BG0_ON = 0x100;
const DISPCNT_BG1_ON = 0x200;
const DISPCNT_BG2_ON = 0x400;
const DISPCNT_BG3_ON = 0x800;

export class OverworldScene extends Phaser.Scene {
  private gba!: Gba;
  rt!: DecompRuntime;
  private bridge!: GbaPhaserBridge;
  private booted = false;
  private statusText?: Phaser.GameObjects.Text;
  /** Phase 4.6: flag to skip MainCB2_Overworld during the fade+async load of a
   *  warp. Set by executeWarp at the start, cleared at the end. Without this flag,
   *  PlayerStep + ScriptContext_RunScript would keep running during the
   *  load → state corruption (= old map data + new player coords). */
  private warpInProgress = false;
  /** 1:1 decomp `VBlankCB_Field` (overworld.c:1784-1792) — set by
   *  `SetFieldVBlankCallback` in ALL field entry paths: boot AND return from
   *  menu/battle (CB2_ReturnToFieldLocal). Writes the BG scroll registers
   *  (`FieldUpdateBgTilemapScroll`) + flushes tileset anims at EVERY
   *  VBlank — the runtime calls it every frame (decomp-runtime.ts:2154), fade
   *  included → the BG scroll stays correct during transitions (warp + leaving
   *  a menu). ONE shared function = 1:1 (the decomp has only one
   *  VBlankCB_Field) + avoids editing one path without the other. */
  readonly _fieldVBlankCB = (): void => {
    FieldUpdateBgTilemapScroll(this.rt);
    TransferTilesetAnimsBuffer(this.rt);
  };
  /** Unified host mode (THE default boot, ex-workstream "c" ?unified). true = boots
   *  the intro in THIS runtime (Copyright→Title→MainMenu→Birch), then enters the OW via
   *  CB2_NewGame/Continue in the SAME runtime (1:1 SetMainCallback2, without scene.start).
   *  false = dev presets (?nointro/?debug/?clock/?truck) and legacy path ?no-un. */
  private introMode = false;
  /** Set true on the 1st tick where CB2_NewGame/Continue fire (post-Birch) — anti double-fire. */
  private overworldTransitionStarted = false;

  constructor() { super({ key: 'OverworldScene' }); }

  create(): void {
    console.log('[overworld] create()');
    this.cameras.main.setBackgroundColor('#000000');

    // y=14 to go BELOW the green text of DebugOverlayScene
    // (= overlay fps/tasks/sprites that occupies the first line 0-12).
    // Session 129: hidden by default (= pollutes the GBA rendering during menus/
    // non-OW scenes like bag/option/etc.). DebugOverlay green text stays for fps/tasks.
    // Re-enable via `?statusText=1` URL param for debug.
    const showStatusText = new URLSearchParams(window.location.search).get('statusText') === '1';
    this.statusText = this.add.text(4, 14, 'Loading Littleroot Town...', {
      fontFamily: 'monospace', fontSize: '8px', color: '#FFFFFF',
    }).setDepth(100).setVisible(showStatusText);

    // Init engine GBA + runtime decomp.
    this.gba = new Gba();
    this.bridge = new GbaPhaserBridge(this, this.gba, 'test-overworld-frame');
    this.rt = new DecompRuntime(this.gba);
    setGlobalRuntime(this.rt);
    resetObjAllocations();
    exposeGbaGlobals();
    InitKeys(this.rt);
    // H3.4: capture the runtime for the FieldEffectStart dispatcher.
    SetFieldEffectRuntime(this.rt);

    // 1:1 decomp `wild_encounter.c`: init gWildMonHeaders from the extracted json
    // (= 519 maps with land/water/rock_smash/fishing slots + encounter
    // rates 1:1 decomp wild_encounters.json). Wires StandardWildEncounter at the
    // PlayerStep step-end via CheckStandardWildEncounter (= 4-step immunity
    // counter + prevBehavior tracking 1:1 field_control_avatar.c:668-686).
    void (async () => {
      const { InitWildEncountersFromJson, ResetWildEncounterImmunity } = await import('../../src/wild_encounter');
      try {
        const res = await fetch('/decomp/em/wild-encounters.json');
        const data = await res.json();
        InitWildEncountersFromJson(data);
        ResetWildEncounterImmunity();
      } catch (e) {
        console.warn('[overworld] wild-encounters.json load failed:', e);
      }
    })();

    // Audit session 126 (post-test): 1:1 decomp `CB2_NewGame:1144 + CB2_
    // ContinueSavedGame:1340` → `PlayTimeCounter_Start()`. Without it, the state
    // stays at STOPPED → playTimeVBlanks/Seconds/Minutes/Hours never incremented
    // → TIME "0:00" always. Call it AT OVERWORLD BOOT so the tick
    // in decomp-runtime.tickFixed is active.
    // ⚠️ ASYNC FALLBACK: this Start is fire-and-forget → it LOST the race against
    // the synchronous PlayTimeCounter_Reset() of applyNoIntroPreset (NewGameInit) for
    // ?debug/?clock (counter STOPPED → 00:00 at the Hall of Fame). The preset now does its
    // OWN synchronous PlayTimeCounter_Start() (1:1 CB2_NewGame, boot-mode.ts) →
    // this path now only covers ?nointro-resume and ?truck (which don't go through
    // the preset's Start). Start is idempotent → double call has no effect for ?debug/?clock.
    void import('../../src/play_time').then(({ PlayTimeCounter_Start }) => {
      PlayTimeCounter_Start();
      console.log('[overworld] PlayTimeCounter_Start invoked');
    });

    const frameImg = this.add.image(0, 0, 'test-overworld-frame').setOrigin(0, 0);
    if (GAME_W !== 240 || GAME_H !== 160) {
      frameImg.setPosition((GAME_W - 240) / 2, (GAME_H - 160) / 2);
    }

    // Expose Phase 4.6+ globals for the debug devtools console.
    // Usage: `arrowDebug()` → log player + cam + arrow positions.
    // Expose Phaser scene for the overlay modules (= region-map, wallclock, etc.)
    // that need to add GameObjects to the main scene without a circular import.
    (globalThis as Record<string, unknown>).__phaserOverworldScene = this;
    (globalThis as Record<string, unknown>).gPlayerAvatar = gPlayerAvatar;
    (globalThis as Record<string, unknown>).gTotalCamera = gTotalCamera;
    (globalThis as Record<string, unknown>).GetCameraTopLeftCoords = GetCameraTopLeftCoords;
    (globalThis as Record<string, unknown>).arrowDebug = (): void => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const arrowState = (globalThis as any).getArrowState?.();
      console.log('arrowDebug:', {
        playerX: gSaveBlock1Ptr.pos.x,
        playerY: gSaveBlock1Ptr.pos.y,
        camX: GetCameraTopLeftCoords().x,
        camY: GetCameraTopLeftCoords().y,
        offX: gTotalCamera.pixelOffsetX,
        offY: gTotalCamera.pixelOffsetY,
        arrowState,
      });
    };

    installEngineDevtools(this.rt, {
      setHeldKeys: (mask) => setHeldKeysOverride(this.rt, mask),
      sceneName: 'OverworldScene',
    });

    // DEVTOOLS debug-maps: arms the MAP_DEBUG_* provider (harness/devtools/debug-maps.ts)
    // + exposes dev.debugMap(1|2|3). No game data touched.
    installDebugMaps();

    // Real keyboard → rt.gMain.heldKeys via the shared global handler.
    // See src/engine/input-handler.ts (= 1:1 decomp gMain.heldKeys canonical).
    installInputHandlers(this, this.rt);

    // Skip → TestGba if ESC.
    this.input.keyboard?.on('keydown-ESC', () => {
      console.log('[overworld] ESC → GameScene');
      this.scene.start('GameScene');
    });

    // UNIFIED HOST BY DEFAULT (user 2026-07-10, ex-workstream "c" gated ?unified):
    // boots the INTRO in THIS runtime (Copyright→logo→Title→MainMenu→Birch), then
    // update() detects CB2_NewGame/Continue → enterOverworld in THIS SAME runtime
    // (1:1 AgbMain: transitions via SetMainCallback2, zero scene.start —
    // RNG/seed/boot state CONTINUOUS from power-on to the OW).
    // introMode=false ONLY for:
    //  - the dev presets ?nointro/?debug/?clock/?truck (direct OW boot, save set up);
    //  - the legacy ?no-un path (GameScene does the intro then scene.start here → direct OW).
    const bootParams = new URLSearchParams(window.location.search);
    this.introMode = !(bootParams.has('nointro') || bootParams.has('debug')
      || bootParams.has('clock') || bootParams.has('truck') || bootParams.has('no-un'));
    if (this.introMode) {
      // AUDIO UNLOCK (autoplay policy): no more "press A" screen (TestGbaScene) upstream
      // to prime the audio on a gesture — one-shot on the first input, same
      // priming (primeAudio → getAudioContext().resume()).
      const unlockAudio = (): void => {
        startM4aNativeAudio().catch((e) => console.error('[m4a-native]', e));
      };
      this.input.keyboard?.once('keydown', unlockAudio);
      this.input.once('pointerdown', unlockAudio);
      registerIntroSpriteCallbacks(this.rt);
      bootIntroSequence(this.rt).catch((e) => console.error('[unified-boot] intro', e));
    } else {
      this.bootOverworld().catch((e) => console.error('[unified-boot] overworld', e));
    }
  }

  /** Workstream "c" Step 2.2: intro→OW transition in the SAME runtime (1:1 decomp
   *  CB2_NewGame/CB2_ContinueSavedGame → SetMainCallback2(CB2_Overworld), without scene.start).
   *  Ported from GameScene.transitionToOverworld + resets (sprites/tasks/palettes intro/Birch)
   *  that were implicit when the runtime was thrown away at scene.start. */
  private async transitionToOverworld(mode: 'newgame' | 'continue'): Promise<void> {
    this.overworldTransitionStarted = true;
    console.log(`[overworld unified] CB2_${mode === 'continue' ? 'ContinueSavedGame' : 'NewGame'} → enterOverworld (${mode})`);
    if (mode === 'continue') {
      // 1:1 GameScene: LOAD the save BEFORE touching the state (otherwise a save() further
      // on would overwrite the save with an empty one). decideBootMode will then read the saved map.
      const { LoadGameSave } = await import('../../src/save');
      LoadGameSave();
    } else {
      // newgame: Birch set name/gender in gSaveBlock2Ptr. Clear the map to
      // force the truck cinematic (1:1 WarpToTruck post-Birch).
      SetCurrentMap(undefined);
    }
    // 1:1 GameScene: wait for the end of the Birch fade in progress, then force Faded black
    // (avoids the flash) before entering the OW.
    if (this.rt.gPaletteFade.active) {
      let wf = 0;
      while (this.rt.gPaletteFade.active && wf < 60) {
        await new Promise<void>((resolve) => setTimeout(resolve, 16));
        wf++;
      }
    }
    FillPalBufferBlack();
    // RESETS (1:1 decomp CB2_NewGame/field-init): cleans up the leftover sprites/tasks/palettes
    // of the intro/Birch. With scene.start it was implicit (NEW runtime);
    // in a shared runtime it must be done explicitly before bootOverworld re-inits.
    ResetSpriteData();
    // resetObjAllocations() = THE key reset that a NEW runtime does in create() but that
    // the shared runtime did not have: resets the OAM matrices + sprite tiles + sprite palettes
    // allocation. Without it, the allocation state accumulated by the intro fragments the
    // palette loads in the OW (invisible NPC / black dialogue window / FPS drop at step-off).
    resetObjAllocations();
    resetObjectEventAllocations();
    ResetTasks();
    ResetPaletteFade();
    FreeAllSpritePalettes();
    // NB: the screen-effect registers (MOSAIC/WININ/WINOUT/WIN0-1/BLDCNT/BLDALPHA/BLDY)
    // that the intro/Birch leave active (logo shine = OBJ_WINDOW; fades = BLDY) are now reset
    // to the OW values by `InitOverworldGraphicsRegisters` (overworld.c:2096),
    // called at the end of loadAndInitMap (via bootOverworld below). No more ad-hoc
    // clears here: the map load path sets the correct GPU state itself (1:1 decomp),
    // which overwrites the residual shadow (mode-3/BLDY) at the intro→OW transition.
    // Enters the OW in THIS runtime (= 1:1 SetMainCallback2(CB2_Overworld)). bootOverworld
    // runs the REAL body of CB2_NewGame / CB2_ContinueSavedGame for this `mode`.
    await this.bootOverworld(mode);
  }

  /** Async boot: load map + init BG + draw + go.
   *  @param bootMode 'newgame'|'continue' (unified host → runs the 1:1 body of the
   *    matching CB2); undefined (direct boot: presets ?debug/?nointro/?clock/?truck +
   *    legacy ?no-un) → decideBootMode. */
  private async bootOverworld(bootMode?: 'newgame' | 'continue'): Promise<void> {
    try {
      // 1. Configure the 4 BG layers 1:1 decomp `sOverworldBgTemplates`
      //    (overworld.c:266-304). BG1/2/3 share charBase 0 (= tileset
      //    primary 0-511 + secondary 512-1023). Mapbases 29/28/30.
      //    BG0 (charBase 2 mapBase 31) = UI/dialogue (= not used in Phase 4.1).
      // BG0 = UI/dialog (= used in Phase 4.5 for the message box).
      const bg0 = this.rt.gba.bg(0).config;
      bg0.charBaseIndex = 2; bg0.mapBaseIndex = 31; bg0.screenSize = 0;
      bg0.paletteMode = 0; bg0.priority = 0; bg0.visible = true;
      bg0.hofs = 0; bg0.vofs = 0;

      const bg1 = this.rt.gba.bg(1).config;
      bg1.charBaseIndex = 0; bg1.mapBaseIndex = 29; bg1.screenSize = 0;
      bg1.paletteMode = 0; bg1.priority = 1; bg1.visible = true;
      bg1.hofs = 0; bg1.vofs = 0;

      const bg2 = this.rt.gba.bg(2).config;
      bg2.charBaseIndex = 0; bg2.mapBaseIndex = 28; bg2.screenSize = 0;
      bg2.paletteMode = 0; bg2.priority = 2; bg2.visible = true;
      bg2.hofs = 0; bg2.vofs = 0;

      const bg3 = this.rt.gba.bg(3).config;
      bg3.charBaseIndex = 0; bg3.mapBaseIndex = 30; bg3.screenSize = 0;
      bg3.paletteMode = 0; bg3.priority = 3; bg3.visible = true;
      bg3.hofs = 0; bg3.vofs = 0;

      // 2. Enable OBJ + 1D_MAP. (Not required for Phase 4.1 but avoids
      //    surprises later when we add the sprites.)
      this.rt.SetGpuReg(REG_OFFSET_DISPCNT,
        DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP |
        DISPCNT_BG0_ON | DISPCNT_BG1_ON | DISPCNT_BG2_ON | DISPCNT_BG3_ON);

      // 3-12: load + init map (= 1:1 decomp `CB2_LoadMap` flow). Helper
      //       reused by executeWarp for the map switches.
      //
      // Phase 4.10 final demo Chunk 1: spawn in the truck, 1:1 decomp
      // `WarpToTruck` (new_game.c:127), which places the player in MAP_INSIDE_OF_TRUCK.
      // Spawn coords (1, 2) = west side of the 5×5 truck, the player walks east and
      // triggers the coord trigger at (3, 2), which setdynamicwarp + warps to (4, 2).
      //
      // 1:1 decomp `InsideOfTruck_EventScript_SetIntroFlagsMale` (= triggered at the
      // coord trigger (3, 2)):
      //   setdynamicwarp MAP_LITTLEROOT_TOWN, 3, 10
      //   setvar VAR_LITTLEROOT_INTRO_STATE, 1
      //   setflag FLAG_HIDE_*  (= hides rival, mom may, etc.)
      //
      // Player then warps to (4, 2) → MAP_DYNAMIC → MAP_LITTLEROOT_TOWN (3, 10)
      // (= the truck's position in Littleroot Town). There, OnFrame triggers
      // `LittlerootTown_EventScript_StepOffTruckMale` (= INTRO_STATE = 1):
      //   - applymovement player jump_right (= jump out of the truck)
      //   - applymovement Mom MomApproachPlayerAtTruck (= mom comes down)
      //   - warpsilent MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_1F, 8, 8
      //
      // Phase 4.10 demo: boot mode dispatcher (= save / ?nointro / new game).
      // See boot-mode.ts for details:
      //   - `?nointro` URL param → Test/Male/bag+flags preset + spawn Littleroot Town.
      //   - existing localStorage save → resume from saved map+coords.
      //   - Default → new game cinematic (= NewGameInit + truck at 1:1 WarpToTruck).
      // Pre-load items.json BEFORE decideBootMode (= AddBagItem in the preset
      // ?nointro looks up .pocket via getItem(itemKey), which depends on this table).
      await preloadBootData();
      // Load the byte-VM engine BEFORE decideBootMode: NewGameInitData
      // (new_game.ts) runs RunScriptImmediately('EventScript_ResetAllMapFlags')
      // = the REAL decomp script (159 setflag + ResetAllBerries) — it needs the
      // bytecode image + the handlers installed. Idempotent (no-op if already loaded).
      await (await import('../../src/bytevm-boot')).loadByteVmEngine();

      // ─── Boot dispatch (unified host: REAL 1:1 CB2_* bodies; presets: decideBootMode) ──
      // Unified host (intro → New Game / Continue): runs the 1:1 body of CB2_NewGame /
      // CB2_ContinueSavedGame (overworld.ts); the harness ONLY does the async asset
      // loading (ROM→fetch ADAPTATION, precedent = executeWarp → loadAndInitMap).
      // Dev presets (?debug/?nointro/?clock/?truck) + legacy ?no-un: decideBootMode.
      let boot: { mode: string; mapId: string; x: number; y: number; facing: number };
      let initFromSavedGame = false;
      // Preloads (separate chunks, call-time) the deps of the CB2 field-init bodies BEFORE
      // running them — see overworld.primeFieldInitDeps (anti-TDZ). Only for
      // the unified host (the presets/decideBootMode do not run the CB2 bodies).
      if (bootMode) await primeFieldInitDeps();
      if (bootMode === 'newgame') {
        // 1:1 decomp CB2_NewGame → NewGameInitData → WarpToTruck sets
        // gSaveBlock1Ptr.location = MAP_INSIDE_OF_TRUCK (2, 2). We load THAT map NEXT.
        CB2_NewGame();
        const cur = GetCurrentMap();
        boot = { mode: 'newgame', mapId: cur?.name ?? 'MAP_INSIDE_OF_TRUCK',
                 x: cur?.x ?? 2, y: cur?.y ?? 2, facing: DIR_SOUTH };
      } else if (bootMode === 'continue') {
        // The save is already loaded (transitionToOverworld). PRELOAD the map data of the
        // save (loadMapByName = cache + gMapHeader, WITHOUT visual init) BEFORE the body:
        // CB2_ContinueSavedGame → LoadSaveblockMapHeader + InitMapFromSavedGame require
        // gMapHeader resolved (⚠️ InitMapFromSavedGame is re-done by loadAndInitMap
        // below — see the report, idempotent duplicate accepted).
        const saved = GetCurrentMap();
        if (saved) {
          await loadMapByName(saved.name);
          // Align location.mapGroup/mapNum BEFORE the body: SetCurrentMapLocation sets them
          // to a stale (0,0) (the map identity lives in __mapId), yet CB2_ContinueSavedGame →
          // LoadSaveblockMapHeader resolves the header by (group,num) via
          // Overworld_GetMapHeaderByGroupAndId. Same alignment as loadAndInitMap (below).
          const packed = MAP_CONSTANTS[saved.name];
          if (packed !== undefined) {
            gSaveBlock1Ptr.location.mapGroup = packed >> 8;
            gSaveBlock1Ptr.location.mapNum = packed & 0xFF;
          }
        }
        const disc = CB2_ContinueSavedGame();
        if (disc === 'warp') {
          // UseContinueGameWarp: WarpIntoMap set location = continueGameWarp + pos.
          // The mapId string lives in the overlay __continueGameWarpMapId (see
          // boot-mode.tryContinueGameWarpSpawn). FRESH load of the dest (= CB2_LoadMap).
          const b1 = gSaveBlock1Ptr as { __continueGameWarpMapId?: string; pos: { x: number; y: number } };
          boot = { mode: 'warp', mapId: b1.__continueGameWarpMapId ?? GetCurrentMap()?.name ?? 'MAP_LITTLEROOT_TOWN',
                   x: b1.pos.x, y: b1.pos.y, facing: DIR_SOUTH };
          initFromSavedGame = false;
        } else {
          const cur = GetCurrentMap();
          boot = { mode: 'resume', mapId: cur?.name ?? 'MAP_LITTLEROOT_TOWN',
                   x: cur?.x ?? 0, y: cur?.y ?? 0, facing: cur?.facing ?? DIR_SOUTH };
          initFromSavedGame = true;  // → InitMapFromSavedGame (LoadSavedMapView)
        }
      } else {
        boot = decideBootMode();
        initFromSavedGame = boot.mode === 'resume';
      }
      console.log(`[overworld] boot mode = ${boot.mode} → ${boot.mapId} (${boot.x}, ${boot.y})`);
      // Step 5: resume save → InitMapFromSavedGame (LoadSavedMapView). The
      // other modes (newgame/nointro/warp) → normal InitMap (= 1:1 decomp).
      const header = await this.loadAndInitMap(
        boot.mapId, boot.x, boot.y, boot.facing, initFromSavedGame,
      );

      // 1:1 decomp `VBlankCB_Field` (overworld.c:1784-1792):
      //   LoadOam(); ProcessSpriteCopyRequests(); ScanlineEffect_InitHBlankDmaTransfer();
      //   FieldUpdateBgTilemapScroll(); TransferPlttBuffer(); TransferTilesetAnimsBuffer();
      // The VBlank callback writes the BG scroll registers (FieldUpdateBgTilemapScroll)
      // + flushes tileset anims, IN ADDITION to triggering the palette transfer
      // (TransferPlttBuffer = `gPlttBufferFaded.flushTo()` on the runtime side, triggered by
      // the mere fact of having a vblankCallback set — otherwise palettes/fades are frozen).
      // ⚠️ CRITICAL: the runtime calls `vblankCallback` EVERY frame
      // (decomp-runtime.ts:2154), including during the warp fade where the body of
      // MainCB2_Overworld early-returns (warpInProgress). The decomp only calls
      // FieldUpdateBgTilemapScroll FROM VBlankCB_Field (overworld.c:1789, never
      // in the main body) — so it MUST live here, not in the body. Otherwise the
      // BG1/2/3 VOFS registers stay at 0 (set by ChangeBgY in
      // InitOverworldGraphicsRegisters) for the whole fade → map rendered 40px
      // (~2.5 metatiles) too high, then a "snap" on the 1st frame post-fade when the
      // body runs again. (User bug "warp: spawn too high then readjusted".)
      this.rt.SetVBlankCallback(this._fieldVBlankCB);
      // SKIP OnTransition / OnFrame map_scripts for now (= would trigger the
      // Mom cinematic if VAR_LITTLEROOT_INTRO_STATE is not initialized to 3). User
      // warning: Phase 4.5+ to wire these triggers properly with a valid
      // game state (= post-intro).

      // Phase 4.10: if we spawn in the truck via the NewGame flow (= 1:1
      // decomp `gFieldCallback = ExecuteTruckSequence` in CB2_NewGame), we
      // start the truck cinematic (= SE_TRUCK_MOVE/STOP/UNLOAD/DOOR sounds
      // + camera wobble + door tile open). Lock player controls until
      // the task has finished. See truck-cinematic.ts for the 1:1 details.
      if (boot.mode === 'newgame' && boot.mapId === 'MAP_INSIDE_OF_TRUCK') {
        const { ExecuteTruckSequence } = await import('../../src/field_special_scene');
        ExecuteTruckSequence(this.rt);
      } else if (boot.mode === 'resume' || boot.mode === 'warp') {
        // 1:1 decomp `CB2_ContinueSavedGame` (overworld.c:1750):
        //   gFieldCallback = FieldCB_FadeTryShowMapPopup;
        // → RunFieldCallback → FieldCB_WarpExitFadeFromBlack (field_screen_effect.c:289) :
        //     Overworld_PlaySpecialMapMusic();
        //     FadeInFromBlack();   // = FillPalBufferBlack + FadeScreen(FADE_FROM_BLACK, 0)
        //     SetUpWarpExitTask();
        //     LockPlayerFieldControls();
        //
        // User flag 2026-05-20: "When loading a save in the game, there is a black fade;
        // we don't get the game thrown in our face like that."
        // Before: loadAndInitMap loaded the palettes (= LoadPalette writes Faded directly) →
        // SetVBlankCallback flush → field visible INSTANTLY with no fade. Fix: FillPalBufferBlack +
        // FadeScreen FADE_FROM_BLACK right after loadAndInitMap, BEFORE the MainCB2_Overworld
        // register → fade-in 8 frames black → field colors.
        FillPalBufferBlack();
        // Force flush BLACK to the PLTT register IMMEDIATELY to override the push
        // of NEW colors done by loadAndInitMap (= LoadMapTilesetPalettes
        // flushTo). Same pattern as the warp fade-in (= executeWarp:971).
        this.rt.gPlttBufferFaded.flushTo();
        this.rt.gPaletteFade.bufferTransferDisabled = false;
        FadeScreen(FADE_FROM_BLACK, 0);
      }

      // 13. Register MainCB2_Overworld (= per-frame callback) which drives
      //     PlayerStep + CameraUpdate at FIXED 60Hz via rt.tickFixed.
      //     Critical for 1:1 GBA timing: if we called it in Phaser's
      //     update(), the player would slow down when the browser drops frames.
      //     "MainCB2" prefix → tickFixed runs RunTasks/AnimateSprites/etc.
      const rt = this.rt;
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      const self = this;
      // 1:1 decomp `struct FieldInput inputStruct` (DoCB1_Overworld, stack-local). Persistent
      // here (reset every frame by FieldClearPlayerInput before FieldGetPlayerInput).
      const sFieldInput = {} as FieldInput;
      const MainCB2_Overworld = function MainCB2_Overworld(): void {
        // Audit session 126 BATCH E3: 1:1 decomp `CB2_Overworld` (overworld.c:
        // 1453-1480) ONLY skips player input during a fade, not all the
        // game logic. Before: `if (warpInProgress) return` skips EVERYTHING (script
        // tick, msgbox, start menu) → a script that calls fadescreen then
        // continues does not resume right after the fade. Now: we
        // skip only the player-driven ticks (PlayerStep + camera +
        // npc movement) but let script + msgbox + start menu tick.
        // Risk: state corruption if scripts modify map structures during
        // teardown. To test live; revert if visible bugs.
        if (self.warpInProgress) {
          // 1:1 partial decomp: tick script engine + message box during fade
          // so that scripts that call fadescreen + continue resume.
          ScriptContext_RunScript();
          TickFieldMessageBox();
          // [M3-C3.2c] 1:1 decomp `OverworldBasic`: UpdateCameraPanning runs EVERY
          // frame, even during a fade/warp. Without this, during the fade-in of the
          // destination map, gSpriteCoordOffset stays stale from the previous map → the
          // player sprite (world coords) renders offset by 1 tile on the first
          // interior frames (visible desync on entry). We keep it fresh here.
          UpdateCameraPanning();
          return;
        }
        // Phase 4.6: check for a pending warp detected by PlayerStep at step end
        // or a collision push UP in front of a door. If so, starts the transition
        // async + skips this frame of game logic.
        const pending = getPendingWarp();
        if (pending) {
          void self.executeWarp(pending.warp, pending.kind);
          return;
        }
        // Phase 4.5: tick script engine FIRST. ScriptContext_RunScript loops
        // the opcodes until wait/end. If a script locks the controls,
        // PlayerStep skips its input.
        ScriptContext_RunScript();
        // Phase 4.10: poll OnFrame map_script_2 entries per-frame. Triggers
        // conditional scripts based on var values (= e.g. StepOffTruckMale
        // when VAR_LITTLEROOT_INTRO_STATE = 1). 1:1 decomp
        // `MapHeaderCheckScriptTable(MAP_SCRIPT_ON_FRAME_TABLE)`.
        TryRunOnFrameMapScript();
        // Phase 4.5: tick field message box state machine.
        TickFieldMessageBox();
        // Phase 4.10: tick start menu state machine. If the START button is pressed
        // outside a script + dialog, opens the menu. If the menu is open, drives the input
        // (navigation/selection/close). LockPlayerFieldControls ensures that
        // PlayerStep skips its input while the menu is open.
        TickStartMenu();
        // 1:1 decomp player_pc.c: tick BedroomPC overlay menu state machine.
        // If PC is open: drives the input + navigates sub-menus. When the PC closes:
        // either ScriptContext_SetupScript(TurnOffPlayerPC), or SignalWaitState.
        TickBedroomPC();
        // 1:1 decomp field_specials.c:Task_PCTurnOnEffect: flicker PC metatile
        // 5 times when DoPCTurnOnEffect was triggered by a script. Our task
        // runtime ticks every frame, toggles every 6 frames.
        TickPCAnim();
        // 1:1 decomp field_region_map.c: tick worldmap overlay (= MoveRegionMapCursor_Full
        // input + cursor pos update). A/B = close + SignalWaitState.
        TickRegionMap();
        // 1:1 decomp shop.c: tick the Pokémart buy menu (overlay). If open:
        // drives the input (Buy/Sell/Quit → list → quantity → confirm).
        // When closed: _runUIOverlay (opcode pokemart) resumes the blocked script.
        TickShop();
        // ════════════════════════════════════════════════════════════════════
        //  [M3-C3] 1:1 decomp `OverworldBasic` (overworld.c:1465-1476) +
        //  `VBlankCB_Field` (overworld.c:1784-1792). MainCB2_Overworld NOW OWNS
        //  its own rendering sequence, in the EXACT order of the decomp:
        //    ScriptContext_RunScript → RunTasks → AnimateSprites → CameraUpdate
        //    → UpdateCameraPanning → BuildOamBuffer → UpdatePaletteFade
        //    → UpdateTilesetAnimations → DoScheduledBgTilemapCopiesToVram
        //  then (VBlankCB_Field): FieldUpdateBgTilemapScroll → TransferTilesetAnims.
        //  The runtime tickFixed calls runTasks/animateSprites/buildOamBuffer/
        //  UpdatePaletteFade again as an idempotent FALLBACK (no-op if already called here;
        //  they only run on warp frames where we early-return before rendering).
        //  CRITICAL C3: CameraUpdate runs AFTER AnimateSprites → the CameraObject
        //  (SpriteCB_CameraObject, ticked in animateSprites) has set its delta BEFORE
        //  CameraUpdateCallback reads it. (ScriptContext_RunScript already ran
        //  at the top of the body, l.508.)
        // ════════════════════════════════════════════════════════════════════
        // ── CB1_Overworld: player input (sets the held movement of the step) ──
        // 1:1 STRICT decomp `DoCB1_Overworld` (overworld.c:1438):
        //   UpdatePlayerAvatarTransitionState();           // derives tileTransitionState from held
        //   FieldClearPlayerInput(&inputStruct);
        //   FieldGetPlayerInput(&inputStruct, newKeys, heldKeys);   // gates the input at T_TILE_CENTER
        //   if (!ArePlayerFieldControlsLocked()) {
        //     if (ProcessPlayerFieldInput(&inputStruct) == 1) { LockPlayerFieldControls(); HideMapNamePopUpWindow(); }
        //     else { PlayerStep(inputStruct.dpadDirection, newKeys, heldKeys); }
        //   }
        // ProcessPlayerFieldInput consumes the step-end events (coord/warp/encounter) + interactions;
        // PlayerStep is the pure MOVEMENT machine (held movements). When locked, we still call
        // PlayerStep (its internal lock branch = stand-in for the door warp tasks, forced door-walk).
        UpdatePlayerAvatarTransitionState();
        FieldClearPlayerInput(sFieldInput);
        FieldGetPlayerInput(sFieldInput, rt.gMain.newKeys, rt.gMain.heldKeys);
        let _inputConsumed = false;
        if (!ArePlayerFieldControlsLocked()) {
          _inputConsumed = ProcessPlayerFieldInput(sFieldInput);
          if (_inputConsumed) {
            LockPlayerFieldControls();
            // HideMapNamePopUpWindow() — not ported (no-op).
          }
        }
        if (!_inputConsumed) {
          PlayerStep(sFieldInput.dpadDirection, rt.gMain.newKeys, rt.gMain.heldKeys);
        }
        // ── RunTasks (overworld.c:1468) ──
        // 1:1 decomp `RunTasks()`: ticks the gTasks registry (door anim, fade…).
        // Idempotent (guard _runTasksCalledThisFrame) → tickFixed does not replay it.
        rt.runTasks();
        // H2 — script_movement.c: sets ObjectEventSetHeldMovement per scripted NPC.
        // BEFORE TickObjectEventMovements (same tick executes it). RunTasks (task)
        // precedes AnimateSprites (movement) — 1:1 decomp.
        ScriptMovement_MoveObjects();
        // H3.2 — ApplyLevitateMovement: sprite.y2 oscillates (LEVITATE NPCs).
        ApplyLevitateMovement_TickAll(rt);
        // ── AnimateSprites (overworld.c:1469): object event movement THEN
        //    sprite callbacks (incl. SpriteCB_CameraObject) + anims + affine. ──
        // Object event movement: worldX/Y += dx/dy via the held movements
        // (walk/dash/ledge input AND door warp forced via forceMovement). The bridge
        // AdvancePlayerSpriteWorldPos (C2) is REMOVED: the forced movement now goes
        // through a held WALK_NORMAL (PlayerStep forced path) → worldX advanced
        // by _NpcTakeStep here → the CameraObject follows. No more inline player movement
        // nor manual camera driver.
        TickObjectEventMovements(rt);
        // CreateReflectionEffectSprites affine-anims: ticks the distortion matrices
        // of the water reflections BEFORE rendering.
        UpdateReflectionDistortionMatrices(rt);
        // Sets sprite.x/y = worldX/Y of the NPCs (coordOffsetEnabled). The player is
        // positioned by updateSpriteFrame (in PlayerStep).
        UpdateObjectEvents(rt);
        // AnimateSprites part 2: runSpriteCallbacks (CameraObject + field effects:
        // tall grass / ripple / grass / splash / dust / ash / surf / disguise / emote /
        // shadow / warp arrow = the real sprite.callback migrated into game/field_effect_helpers.ts)
        // + tickSpriteAnims + tickAllAffineAnims. Idempotent (tickFixed no-op after).
        rt.animateSprites();
        // ── CameraUpdate (overworld.c:1470): reads the delta of the CameraObject (or the
        //    manual driver while the CameraObject is inert) → scroll + offset. ──
        CameraUpdate();
        // Phase 4.8: seamless cross-border transition signalled by CameraMove.
        const pendingConn = getPendingConnection();
        if (pendingConn) {
          self.handleConnectionTransition(pendingConn);
        }
        // ── UpdateCameraPanning (overworld.c:1471) : gSpriteCoordOffset = total - pan. ──
        UpdateCameraPanning();
        // ─── Defensive fix for cam vs player desync (user-flag 2026-05-22): if player
        // NOT_MOVING + no cross-border + cam ≠ player → re-sync + full redraw. ─
        if (gPlayerAvatar.runningState === 0  // NOT_MOVING
            && gPlayerAvatar.stepFramesLeft === 0
            && !pendingConn) {
          const c = GetCameraTopLeftCoords();
          if (c.x !== gSaveBlock1Ptr.pos.x || c.y !== gSaveBlock1Ptr.pos.y) {
            console.warn(`[ow-sync] divergence cam=(${c.x},${c.y}) vs player=(${gSaveBlock1Ptr.pos.x},${gSaveBlock1Ptr.pos.y}) → re-sync + redraw`);
            SetCameraTopLeftCoords(gSaveBlock1Ptr.pos.x, gSaveBlock1Ptr.pos.y);
            clearOverworldTilemaps();
            DrawWholeMapView();
            flushOverworldTilemaps(self.rt);
          }
        }
        // HideShowWarpArrow (field_player_avatar.c): per-frame, after CameraUpdate
        // (uses gSaveBlock1Ptr.pos updated by CameraMove when crossing a tile).
        HideShowWarpArrow(rt, gSaveBlock1Ptr.pos.x, gSaveBlock1Ptr.pos.y, GetPlayerFacingDirection());
        // ── BuildOamBuffer (overworld.c:1472): sync child OAMs subsprite (truck 48×48)
        //    THEN sprite state → OAM (with a fresh gSpriteCoordOffset). Idempotent. ──
        syncSubspriteOam();
        rt.buildOamBuffer();
        // ── UpdatePaletteFade (overworld.c:1473). Idempotent (tickFixed no-op after). ──
        rt.UpdatePaletteFade();
        // ── UpdateTilesetAnimations (overworld.c:1474). ──
        UpdateTilesetAnimations();
        // ── DoScheduledBgTilemapCopiesToVram (overworld.c:1475): flush BG buffer
        //    only when modified (flag copyBGToVRAM via DrawMetatile/RedrawMapSlice). ──
        if (IsBgRedrawPending()) {
          flushOverworldTilemaps(rt);
          ClearBgRedrawPending();
        }
        // ── VBlankCB_Field (overworld.c:1789-1791): FieldUpdateBgTilemapScroll +
        //    TransferTilesetAnimsBuffer live in the VBlank callback
        //    (_VBlankCB_Overworld above), NOT here. The decomp calls them ONLY
        //    from VBlankCB_Field → they run every frame even when this body
        //    early-returns (warpInProgress) → fix for the BG scroll frozen during the fade
        //    (BG1/2/3 VOFS=0 → map 40px too high, "snap" post-fade). ──
      };
      this.rt.gMain.callback2 = MainCB2_Overworld;
      // Exposed for the return from option menu / sub-CB2 1:1 decomp:
      // CB2_ReturnToFieldLocal_Manual (option-menu-return.ts) must be able to
      // restore this closure when the decomp state machine completes (= 1:1
      // `SetMainCallback2(CB2_Overworld)` after ReturnToFieldLocal returns TRUE).
      // Typed registry overworld-host (replaces the former globalThis._overworldMainCB2 bridge).
      SetMainCB2Fn(MainCB2_Overworld);
      // Registers this scene as the overworld HOST. The restore patch
      // (former `_restoreOverworldFromMenu` set here, = 1:1 CB2_ReturnToField) was moved
      // into src/overworld.ts (`ReturnToFieldFromBattleOrMenu`); it
      // consumes rt / loadAndInitMap / _fieldVBlankCB of this scene via
      // GetOverworldHost(). CB2_ReturnToFieldLocal_Manual (case 1) and battle-decomp-loop
      // now call it directly / via the leaf registry overworld-host.
      SetOverworldHost(this);

      this.statusText?.setText(`Littleroot Town ${header.mapLayout.width}x${header.mapLayout.height} (arrows = walk)`);
      this.booted = true;

      // Devtool: exposes __devGotoMap for `scope.gotoMap(mapId, x, y)` (dev-scope.ts:959).
      // Triggers an explicit step-warp via the warp system (= 1:1 effects map switch).
      // CRITICAL: MainCB2_Overworld consumes getPendingWarp() every frame
      // (line 450) → setPendingWarp() is enough to start the warp. Not 1:1
      // decomp (= just a devtool, the decomp has no equivalent).
      (globalThis as Record<string, unknown>).__devGotoMap = (
        mapId: string, x: number, y: number,
      ): void => {
        setPendingWarp({ destMap: mapId, x, y, elevation: 0, warpId: -1 }, 'step');
        console.log(`[__devGotoMap] pending warp → ${mapId} (${x}, ${y})`);
      };

      console.log('[overworld] boot done');
    } catch (e) {
      console.error('[overworld] bootOverworld failed:', e);
      this.statusText?.setText(`ERROR: ${e}`);
    }
  }

  update(_: number, deltaMs: number): void {
    if (!this.rt) return;
    // Workstream "c" Step 2.2 (unified mode): detects the post-Birch transition to the OW
    // and chains it in THIS runtime (1:1 SetMainCallback2, without scene.start). 1:1 GameScene:
    // null out callback2 IMMEDIATELY to stop tickFixed from executing it during the await.
    if (this.introMode && !this.overworldTransitionStarted) {
      const cb2 = this.rt.gMain.callback2;
      if (cb2 === CB2_NewGame) {
        this.rt.gMain.callback2 = null;
        void this.transitionToOverworld('newgame');
        return;
      } else if (cb2 === CB2_ContinueSavedGame) {
        this.rt.gMain.callback2 = null;
        void this.transitionToOverworld('continue');
        return;
      }
    }
    // Skip the tick while the async transition runs (avoids any leftover callback2).
    if (this.overworldTransitionStarted && !this.booted) return;
    // In OW-direct mode, wait for bootOverworld to finish (booted). In intro mode,
    // tick from the start (the intro has already set its CB2 via bootIntroSequence).
    if (!this.introMode && !this.booted) return;
    // PlayerStep + CameraUpdate driven by gMain.callback2 in tickFixed.
    // Optim: tickFixed returns the number of LOGIC frames executed. If
    // 0 (= update called > 60Hz, accumulator not full), no need to
    // re-render. gba.tick (= composeFrame 5.3ms) + putImageData (= ~3ms)
    // are skipped → we don't display an identical frame.
    let framesProcessed = 0;
    try {
      framesProcessed = this.rt.tickFixed(deltaMs);
    } catch (e) {
      console.error('[overworld.update] tickFixed THREW:', e);
    }
    if (framesProcessed > 0) {
      try {
        this.bridge.tick();
      } catch (e) {
        console.error('[overworld.update] bridge.tick THREW:', e);
      }
    }
  }

  // ─── Phase 4.6 helpers: load + warp ──────────────────────────────────────

  /** Refactored from bootOverworld step 3-12. Reusable for boot + warp.
   *  1:1 decomp `CB2_LoadMap` flow (overworld.c):
   *    LoadMapData + CopyMapTilesetsToVram + LoadMapTilesetPalettes +
   *    InitObjectEventsLocal + InitMap + ResetFieldCamera + DrawWholeMapView.
   *
   *  @param mapId      Map ID literal (e.g. 'MAP_LITTLEROOT_TOWN')
   *  @param spawnX     Player position X (-1 = use map center, fallback for testing)
   *  @param spawnY     Player position Y (-1 = use map center)
   *  @param spawnDir   Player facing direction (DIR_*)
   *  @returns The loaded MapHeader (= so the caller can read warps for player coords).
   */
  async loadAndInitMap(
    mapId: string, spawnX: number, spawnY: number, spawnDir: number,
    initFromSavedGame = false,
    /** 1:1 STRICT decomp `ReturnToFieldLocal` (overworld.c:1961) vs
     *  `LoadMapInStepsLocal` (overworld.c): ReturnToFieldLocal preserves
     *  gObjectEvents (= current NPC positions post-script); Load
     *  MapInStepsLocal resets + spawns from templates.
     *
     *  returnToField=true: uses SpawnObjectEventsOnReturnToField (= 1:1
     *  decomp event_object_movement.c:1715) which iterates gObjectEvents[i].active
     *  and recreates the OAM sprites at currentCoords (= preserves post-script
     *  positions, like applymovement MomReturnToSeat). Used on bag/menu/options
     *  close (= same map refresh).
     *
     *  returnToField=false: LoadMapInStepsLocal flow = destroy + reset + spawn
     *  from templates. Used on inter-map warp (= 1:1 decomp). */
    returnToField = false,
  ): Promise<MapHeader> {
    this.statusText?.setText(`Loading ${mapId}...`);
    const header = await loadMapByName(mapId);
    console.log(`[overworld] Loaded ${header.id}: ${header.mapLayout.width}x${header.mapLayout.height}`);

    // Partial port of `ApplyCurrentWarp` for the flows WITHOUT Do*Warp (boot, resume,
    // direct whiteout…): load_save.ts sets location {mapGroup:0, mapNum:0}
    // (stale) — we align the REAL group/num from MAP_CONSTANTS[header.id]
    // (source of the 1:1 checks: GetCurrLocationDefaultMusic Route111,
    // NoMusicInSootopolis, GetWarpDestinationMusic Mauville…). The warps already have
    // the right location (ApplyCurrentWarp in Phase 3 of executeWarp) → no-op.
    {
      const packed = MAP_CONSTANTS[header.id];
      if (packed !== undefined) {
        const loc = gSaveBlock1Ptr.location;
        if (loc.mapGroup !== (packed >> 8) || loc.mapNum !== (packed & 0xFF)) {
          loc.mapGroup = packed >> 8;
          loc.mapNum = packed & 0xFF;
        }
      }
    }

    // 1:1 decomp `ResetScreenForMapLoad` (overworld.c:2077, state 1 of
    // LoadMapInStepsLocal) — turns off the display (DISPCNT=0) + resets OAM for the duration
    // of the map load. Without DISPCNT=0, during the frames between LoadMapTilesetPalettes
    // (= NEW palettes) and DrawWholeMapView (= NEW BG buffer), the compositor renders the
    // OLD BG buffer with NEW palettes/tiles → garbage (pink/grey flash). The display
    // is turned back on at the end of the load by InitOverworldGraphicsRegisters (overworld.c:
    // 2096), which ALSO sets the correct MOSAIC/WIN/BLD registers (see end of function).
    ResetScreenForMapLoad();

    // 1:1 decomp `InitMap` (fieldmap.c) — copy map.bin + border to gBackupMapLayout.
    // Step 5 SAVE-SYSTEM-1TO1: on RESUME of a save (boot.mode === 'resume'),
    // the decomp calls `InitMapFromSavedGame` (= InitMap + LoadSavedMapView,
    // fieldmap.c:78-86) instead of `InitMap`, to re-inject the saved tiles
    // around the player ("resume in the same state"). On a normal
    // warp → InitMap only (= 1:1, never a stale mapView re-applied).
    if (initFromSavedGame) InitMapFromSavedGame();
    else InitMap();

    // 1:1 decomp `CopyMapTilesetsToVram` + `LoadMapTilesetPalettes` (fieldmap.c).
    CopyMapTilesetsToVram(header.mapLayout);
    LoadMapTilesetPalettes(header.mapLayout);
    // 1:1 decomp `InitTilesetAnimations` (tileset_anims.c:574-579).
    // Must be called AFTER CopyMapTilesetsToVram (= callbacks set by CopyMapTilesetsToVram).
    InitTilesetAnimations();
    // 1:1 decomp `CreateReflectionEffectSprites` (event_object_movement.c:1207, called by
    // ResetObjectEvents): starts the 2 affine anims driving the OAM matrices 0/1 (reflection waves).
    InitReflectionDistortion(this.rt);

    // 1:1 decomp `ResumeMap` (overworld.c:2138): `ResetCameraUpdateInfo` ALONE
    // before `InitObjectEvents` (= InitPlayerAvatar). `ResetFieldCamera` is
    // called AFTER it in the sequence (= case 5 vs case 3 of LoadMapInStepsLocal).
    // The earlier TS order (= ResetFieldCamera BEFORE InitPlayerAvatar) diverged
    // from the decomp and created a state where `sFieldCameraOffset` was reset to 0 before
    // `pos` was set → BG drawn with a stale offset (= user bug "1 tile off
    // post-warp" flag 2026-05-22). Fix from the OW workstream audit.
    ResetCameraUpdateInfo();

    // Determine spawn coords (= -1 fallback to map center for boot testing).
    const sx = spawnX >= 0 ? spawnX : Math.floor(header.mapLayout.width / 2);
    const sy = spawnY >= 0 ? spawnY : Math.floor(header.mapLayout.height / 2);
    // FIX (Bug 2a) — surf/underwater state preserved on return from battle/menu. On the
    // returnToField path, gObjectEvents[player slot].graphicsId CARRIES the persisted state (surf/underwater)
    // surviving the battle (gObjectEvents not reset here). Our InitPlayerAvatar (port-specific:
    // reloads the reserved NORMAL sheet + snapshot of the player sprite — the generic decomp has no
    // such path) will CLOBBER this graphicsId to 'Brendan'/'May'. We snapshot it HERE to pass it back
    // to SpawnObjectEventsOnReturnToField (infra), which re-derives the state via SetPlayerAvatarExtraState
    // Transition (1:1 SetPlayerAvatarObjectEventIdAndObjectId → PlayerAvatarTransition_Surfing recreates
    // the blob). The decomp does not reset the object event on this path (SpawnObjectEventOnReturn
    // ToField reuses the persisted one); preserving the graphicsId (source of the re-derivation) = same net effect.
    const persistedPlayerGfxId = returnToField
      ? gObjectEvents[gPlayerAvatar.objectEventId]?.graphicsId
      : undefined;
    // FIX Birch (verdict wf_6b138a4f-02b) — 1:1 decomp overworld.c:1961
    // (ReturnToFieldLocal): on return from battle/menu the player is restored from
    // its preserved RAM currentCoords (SpawnObjectEventsOnReturnToField), NEVER
    // from gSaveBlock1Ptr.pos (= the camera, which legitimately diverges from the player
    // after a setobjectxy — Birch tutorial). We snapshot the logical coords of the
    // player slot BEFORE the destroy and substitute them for sx/sy (taken from pos).
    const persistedPlayer = returnToField ? gObjectEvents[gPlayerAvatar.objectEventId] : undefined;
    const psx = persistedPlayer?.active ? persistedPlayer.currentCoordsX - MAP_OFFSET : undefined;
    const psy = persistedPlayer?.active ? persistedPlayer.currentCoordsY - MAP_OFFSET : undefined;
    const spawnPX = psx !== undefined && psx >= 0 ? psx : sx;
    const spawnPY = psy !== undefined && psy >= 0 ? psy : sy;
    // Phase 4.6: destroy player sprite before re-init to avoid an OAM leak.
    DestroyPlayerAvatar(this.rt);
    // Bug fix session 122: 'MALE' was hardcoded → player always Brendan
    // even if the user had chosen May/Female in the Birch speech. Reads gameState.gender
    // (= single source: synced from gSaveBlock2Ptr.playerGender via the Birch flow
    // OR from a save reload). 1:1 decomp field_player_avatar.c, which reads
    // `gSaveBlock2Ptr->playerGender` to pick the sprite asset (= Brendan or May).
    // 1:1 decomp field_player_avatar.c: reads `gSaveBlock2Ptr->playerGender`.
    const playerGender: 'MALE' | 'FEMALE' = gSaveBlock2Ptr.playerGender === 1 ? 'FEMALE' : 'MALE';
    // FIX Birch (camera≡player debt) — 1:1 decomp: on return from battle/menu,
    // gSaveBlock1Ptr.pos (= the CAMERA) is never rewritten (overworld.c:1961
    // does not call InitPlayerAvatar again). Our InitPlayerAvatar (port adaptation,
    // recreates the sprite) writes pos=mapX/mapY (field_player_avatar.ts:695):
    // we preserve it across the call → the legitimately offset framing of the tutorial
    // (setobjectxy without camera movement) survives the battle, as on GBA.
    // The player sprite is world-anchored (currentCoords) → independent of pos.
    const savedCamPosX = gSaveBlock1Ptr.pos.x;
    const savedCamPosY = gSaveBlock1Ptr.pos.y;
    await InitPlayerAvatar(spawnPX, spawnPY, spawnDir, playerGender, this.rt);
    if (returnToField) {
      gSaveBlock1Ptr.pos.x = savedCamPosX;
      gSaveBlock1Ptr.pos.y = savedCamPosY;
      // FIX D-2 (post-battle framing) — 1:1 decomp `SpawnObjectEventOnReturnToField`
      // (event_object_movement.c:1772-1776): on return to the field, the screen anchor of a restored object
      // event is derived from the PRESERVED `gSaveBlock1Ptr->pos` (= the CAMERA):
      //     GetMapCoordsFromSpritePos(x + currentCoords.x, y + currentCoords.y, &sprite->x, &sprite->y);
      //     sprite->x += 8;
      // and `ReturnToFieldLocal` (overworld.c:1955-1962) NEVER calls InitPlayerAvatar — so
      // the decomp does not touch `pos`, the framing from before the battle is kept as-is.
      // Our InitPlayerAvatar (port adaptation: it RECREATES the player sprite) does
      // `SetCameraTopLeftCoords(mapX, mapY)` (field_player_avatar.ts:908) — i.e. `pos = coords
      // PLAYER`, `_camPos` being the alias of `gSaveBlock1Ptr.pos` (field_camera.ts:669-680) — THEN
      // computes worldX/Y against this pos (:915-918). Restoring pos after the call (above) repairs
      // the BG (DrawWholeMapView reads pos) but NOT the player's anchor, already frozen at "player at the centre
      // of the screen" : this is the reframing observed on return from the starter battle (the player was
      // teleported by `setobjectxy LOCALID_PLAYER, 6, 13` without the camera following — 1:1
      // MoveObjectEventToMapCoords → CameraObjectReset, event_object_movement.c:2143).
      // So we re-derive the anchor against the restored camera pos, here — i.e. BEFORE
      // `InitCameraUpdateCallback` (below): otherwise CameraObject_Init would anchor on the stale value
      // and the camera would scroll by the delta on the first UpdateObjectEvents.
      const playerSlotRTF = gObjectEvents[gPlayerAvatar.objectEventId];
      if (playerSlotRTF) {
        const anchor = SetSpritePosToMapCoords(playerSlotRTF.currentCoordsX, playerSlotRTF.currentCoordsY);
        // Same convention as InitPlayerAvatar / MoveObjectEventToMapCoords (event_object_movement
        // .ts:9146): worldX = destX + 8, worldY = destY (the `+16+ctcvY` lives in sprite.y2).
        playerSlotRTF.worldX = anchor.x + 8;
        playerSlotRTF.worldY = anchor.y;
        const playerSpriteRTF = this.rt.gSprites[gPlayerAvatar.spriteId];
        if (playerSpriteRTF) {
          playerSpriteRTF.x = playerSlotRTF.worldX;
          playerSpriteRTF.y = playerSlotRTF.worldY;
        }
      }
    }

    // FIX 2 (Bug 2b/3b) — 1:1 decomp `InitObjectEventsLocal` (overworld.c:2172-2174):
    //   player = GetInitialPlayerAvatarState();
    //   SetPlayerAvatarTransitionFlags(player->transitionFlags);
    //   ResetInitialPlayerAvatarState();
    // Derives the MOUNTED state on arrival (UNDERWATER if underwater map; SURFING if the tile under the
    // player is surfable water; bike preserved via StoreInitialPlayerAvatarState before a dive)
    // and applies it via the transition machine (PlayerAvatarTransition_Surfing recreates the blob).
    // returnToField=FALSE path only (warp/boot/resume) → a refresh while surfing stays surfing,
    // diving → underwater, surfacing → surf. Return from battle/menu (returnToField=true) preserves
    // the PERSISTED state separately (FIX 1). The direction is already adjusted harness-side (GetAdjustedInitial
    // Direction in executeWarp) → so we ONLY wire transitionFlags here.
    if (!returnToField) {
      const initialState = GetInitialPlayerAvatarState();
      // state = position of the flag bit = 1:1 index of DoPlayerAvatarTransition (NORMAL=0, MACH_BIKE=1,
      // ACRO_BIKE=2, SURFING=3, UNDERWATER=4). >0 = mounted state → preload its gfx. The NORMAL gfx is
      // already in VRAM (reserved sheet from InitPlayerAvatar) → no preloading for the on-foot state.
      const state = Math.log2(initialState.transitionFlags) | 0;
      if (state > 0) {
        // port ADAPTATION: PNGs are fetched async → on refresh (_npcPngCache empty) we must preload
        // BEFORE the transition, otherwise ObjectEventSetGraphicsId misses the surf/underwater PNG (sprite walking
        // on the water). The decomp has the ROM synchronously → no such need. .catch = Rule 3 (logs loudly if the fetch fails).
        await PreloadObjectEventGraphics(GetPlayerAvatarGraphicsIdByStateId(state))
          .catch((e) => console.error('[loadAndInitMap] preload gfx mounted state (surf/underwater)', e));
      }
      // FIX D-1 (arrival direction) — 1:1 decomp `InitObjectEventsLocal` (overworld.c:2171-2177):
      //     player = GetInitialPlayerAvatarState();            // :2172 → GetAdjustedInitialDirection (:906)
      //     InitPlayerAvatar(x, y, player->direction, gender); // :2173 ← the arrival direction is set HERE
      //     SetPlayerAvatarTransitionFlags(player->transitionFlags);
      //     ResetInitialPlayerAvatarState();
      //     TrySpawnObjectEvents(0, 0);
      //     TryRunOnWarpIntoMapScript();                       // :2177 ← SO the OnWarp script has the last word
      // Our InitPlayerAvatar already spawned the sprite (with `spawnDir`) a few lines above:
      // we apply the adjusted direction at the SAME point in the flow, so BEFORE the
      // `TryRunOnWarpIntoMapScript()` of this function. Before this fix the adjustment lived in
      // `executeWarp`, AFTER the return of `loadAndInitMap` — so AFTER TryRunOnWarpIntoMapScript —
      // and OVERWROTE the `turnobject LOCALID_PLAYER, DIR_NORTH` of the ON_WARP_INTO_MAP_TABLE tables
      // (LittlerootTown_ProfessorBirchsLab_OnWarp → EventScript_SetPlayerPosForReceiveStarter,
      // data/maps/LittlerootTown_ProfessorBirchsLab/scripts.inc): after `warp BIRCHS_LAB, 6, 5`
      // (Route101/scripts.inc:242) the player arrived LOOKING SOUTH, with its back to the prof.
      SetObjectEventDirection(gObjectEvents[gPlayerAvatar.objectEventId], initialState.direction);
      SetPlayerAvatarTransitionFlags(initialState.transitionFlags);
      ResetInitialPlayerAvatarState();
    }

    // [M3-C3.2] 1:1 decomp `SetCameraToTrackPlayer()` (overworld.c:2187-2191) —
    // called AFTER InitObjectEventsLocal (= InitPlayerAvatar), BEFORE ResetFieldCamera
    // (case 3 then case 5 of LoadMapInStepsLocal, overworld.c:1908-1919). Activates the
    // 1:1 camera mechanism: the CameraObject (invisible sprite) follows gPlayerAvatar.
    // spriteId and measures its worldX/Y delta → CameraUpdateCallback OVERWRITES gFieldCamera.
    // movementSpeed from this delta every frame → the camera DRIFTS with the player sprite
    // (the manual drivers become dead, removed in C3.3). CameraObject_Init
    // aligns on the current position (delta=0) → no jump at spawn.
    {
      const playerSlot = gObjectEvents[gPlayerAvatar.objectEventId];
      if (playerSlot) playerSlot.trackedByCamera = true;
      InitCameraUpdateCallback(gPlayerAvatar.spriteId);
    }

    // 1:1 decomp `ResetFieldCamera()` (field_camera.c:69-72) — case 5 of
    // LoadMapInStepsLocal (overworld.c:1893+) — AFTER InitObjectEventsLocal +
    // InitPlayerAvatar (= case 3 + 4). Resets `sFieldCameraOffset` to 0 when
    // `pos` is already set → the DrawWholeMapView sequence that follows sees a
    // consistent sFieldCameraOffset (= 0 tile/pixel offset) with pos = new.
    ResetFieldCamera();
    // 1:1 decomp `InstallCameraPanAheadCallback()` (field_camera.c:448-454) —
    // called by ResumeMap (overworld.c:2139). Resets sVerticalCameraPan = 32 +
    // sHorizontalCameraPan = 0 (= default). Without it, stale values from a
    // previous session persist → BG_VOFS misaligned post-warp.
    InstallCameraPanAheadCallback();

    // Weather assets preload (platform, async, idempotent): started EARLY to leave
    // time for the fetch (fog.pal / *.png) to finish before StartWeather (moved AFTER the spawn).
    const _pw = (p: Promise<void>, tag: string): void => { p.catch((e) => console.error(`[weather-preload] ${tag}:`, e)); };
    _pw(preloadWeatherFogPalette(), 'fogPal');
    _pw(preloadWeatherAshSprites(), 'ash');
    _pw(preloadWeatherFogHorizontalSprites(), 'fogH');
    _pw(preloadWeatherCloudSprites(), 'clouds');  // WEATHER_SUNNY_CLOUDS (Route 119/120) — otherwise CreateCloudSprites tile 0 garbage.
    // Wave 3 families (8380f57c0) — preload MANDATORY before StartWeather (otherwise Snow_InitAll loops).
    _pw(preloadWeatherSandstormSprites(), 'sandstorm');
    _pw(preloadWeatherFogDiagonalSprites(), 'fogDiag');
    _pw(preloadWeatherSnowSprites(), 'snow');
    _pw(preloadWeatherBubbleSprites(), 'bubbles');
    _pw(preloadWeatherRainSprites(), 'rain');
    // port ADAPTATION (async assets): preloads OBJ_EVENT_GFX_BOY_1 into the PNG cache so that
    // `SpawnCameraObject` (SYNC special, field_specials.ts) can spawn the object event
    // CAMERA (invisible BOY_1) without await — the decomp loads the gfx from the ROM in SYNC. The
    // pack of legendary maps (Sootopolis/SkyPillar climax) does not include BOY_1 → without it the
    // scripted camera travelling would be skipped. Cache-only (no VRAM/palette alloc). Rule 3.
    void PreloadObjectEventGraphics('OBJ_EVENT_GFX_BOY_1')
      .catch((e) => console.error('[camera-object] preloading OBJ_EVENT_GFX_BOY_1', e));
    // ⚠️ StartWeather() + readyForInit + DoCurrentWeather() are set AFTER SpawnObjectEventsOnMap
    // (decomp ResumeMap order: objects first). Before, StartWeather ran HERE (before the spawn)
    // → the weather palette (AllocSpritePalette) took a low OBJ slot that the object events
    // CLOBBERED afterwards (weather rendered pink; the ash survived because it is monochrome-white). By
    // placing it after the spawn, the weather takes a FREE OBJ slot (above the objects) → no more
    // clobbering. See [[chantier-palslot-object-event-palettes]].

    // 1:1 decomp `SetUpFieldTasks()` (overworld.c:2149, called by ResumeMap right
    // after InstallCameraPanAheadCallback:2139). Creates the persistent task
    // `Task_RunPerStepCallback` (idempotent via FuncIsActiveTask) which dispatches the
    // per-step callbacks (Route 113 ash, bridges, ice…) EVERY FRAME via RunTasks.
    SetUpFieldTasks();
    // NB: RunOnResumeMapScript (overworld.c:2150) is called LATER, after
    // `loadMapScripts` (async) has populated _scriptsByLabel — otherwise the ON_RESUME script
    // (e.g. Route113_OnResume = setstepcallback STEP_CB_ASH) is not found. See the infra
    // right after RunOnTransitionMapScript.

    // 1:1 decomp `DrawWholeMapView` (field_camera.c:94-98) — no args,
    // reads `gSaveBlock1Ptr->pos.x/y` (= `_camPos` on the TS side) + gMapHeader.mapLayout
    // internally. At this point, _camPos was set by SetCameraTopLeftCoords()
    // from InitPlayerAvatar → consistent with gPlayerAvatar.
    clearOverworldTilemaps();
    DrawWholeMapView();
    flushOverworldTilemaps(this.rt);
    // [M3-C3.2c] Refreshes gSpriteCoordOffset.x/y for the NEW map (1:1 decomp
    // UpdateCameraPanning, field_camera.c:456). Symmetric to FieldUpdateBgTilemapScroll
    // (which refreshes the BG). Without it, during the weather fade-in of the 1st warp (where
    // warpInProgress=true → the body early-returns → UpdateCameraPanning does not run),
    // gSpriteCoordOffsetY stayed STALE from the previous map (e.g. -24 after a
    // walk-up into the door that had accumulated totY=16) → the player sprite (world coords
    // since C2) rendered 1 tile too low while the BG was correct = a few frames of desync
    // on entry, which corrected itself at the 1st UpdateCameraPanning post-fade.
    UpdateCameraPanning();
    FieldUpdateBgTilemapScroll(this.rt);
    // ⚠️ DO NOT call `gPlttBufferFaded.flushTo()` here (= old code).
    // LoadMapTilesetPalettes wrote the NEW colors into gPlttBufferFaded; a
    // flushTo here pushes them to PaletteBanks → screen flash visible BEFORE the
    // FillPalBufferBlack of Phase 4. 1:1 decomp = palette transfer gated by
    // gPaletteFade.bufferTransferDisabled (= set TRUE by executeWarp Phase 3
    // start, FALSE after FillPalBufferBlack in Phase 4).

    // 1:1 STRICT decomp branch: LoadMapInStepsLocal (= inter-map warp, resets
    // everything) vs ReturnToFieldLocal (= bag/menu close, preserves gObjectEvents).
    if (!returnToField) {
      // Phase 4.4.a: destroy old NPC sprites first (= 1:1 decomp ResetObjectEvents).
      destroyAllNpcSprites(this.rt);
      resetObjectEventAllocations();
      // H2: reset ScriptMovement task data (= 1:1 decomp Script_ResetTask at the
      // map switch, otherwise stale objEventIds reference the old map's NPCs).
      ScriptMovement_Reset();
      // H3.2: reset LevitateMovementTask registry.
      ResetLevitateMovementTasks();
    }
    // returnToField=true: we do NOT touch gObjectEvents. On the bag close cycle,
    // gObjectEvents.currentCoords is preserved (= MOM stays at its post-
    // applymovement chair position, rather than at template.x/y = 4,5 in front of the TV).
    // 1:1 decomp `RotatingGate_InitPuzzle` (rotating_gate.c:933-940) called by
    // `RotatingGate_InitPuzzleAndGraphics` (= overworld.c LoadMap step). Init
    // puzzle config + reset gate orientations to VAR_TEMP_0. No-op if the current
    // map has no rotating gate puzzle (= demo maps).
    void import('../../src/rotating_gate').then(m => m.RotatingGate_InitPuzzle());

    // Phase 4.5: preload font + scripts (fonts cached, scripts re-fetched).
    // The scriptsBaseName is derived from header.mapScripts (= e.g.
    // 'LittlerootTown_BrendansHouse_1F_MapScripts' → strip `_MapScripts`).
    // CRITICAL: must run BEFORE the NPC spawn because OnTransition updates VAR_OBJ_GFX_ID_*
    // which are read by the spawn to resolve OBJ_EVENT_GFX_VAR_N (= rival NPC
    // sprite of the opposite gender).
    const scriptsBaseName = header.mapScripts.replace(/_MapScripts$/, '');
    await Promise.all([
      preloadFontData(),
      preloadTextWindowFrames(),
      preloadStandardMenuPalette(),
      loadMapScripts(scriptsBaseName),
      preloadDoorTiles(),  // Phase 4.7: door anims rendering
      preloadMapNames(),   // Phase 4.9: map-names.json for ShowMapNamePopup
      loadGameData(),      // Phase 4.10: 21 Pokémon tables (= base Pokédex / battles)
    ]);
    installDexDevtools();  // dev.dex.* accessible in console

    // 1:1 STRICT decomp `LoadObjEventTemplatesFromHeader` (overworld.c:469-478)
    // called by LoadMapFromWarp:840 BEFORE RunOnTransitionMapScript. Clears the
    // saveblock objectEventTemplates for this map + copies from mapHeader
    // (= resets the setobjectxyperm of the previous map). OnTransition fires
    // afterwards and re-applies setobjectxyperm according to the current state of the vars.
    //
    // If returnToField=true (= bag/menu close, same map), we SKIP this reset
    // to preserve gObjectEvents memory (= already done by A3 ReturnToFieldLocal).
    if (!returnToField) {
      const headerTemplates = (header.events?.objectEvents ?? []).map(t => ({
        localId: t.localId,
        localIdRaw: t.localIdRaw,
        graphicsId: t.graphicsId,
        graphicsIdRaw: (t as { graphicsIdRaw?: string }).graphicsIdRaw ?? '',
        kind: (t as { kind?: number }).kind ?? 0,
        x: t.x,
        y: t.y,
        elevation: (t as { elevation?: number }).elevation ?? 0,
        movementType: (t as { movementType?: number | string }).movementType ?? 0,
        movementTypeRaw: (t as { movementTypeRaw?: string }).movementTypeRaw ?? '',
        movementRangeX: (t as { movementRangeX?: number }).movementRangeX ?? 0,
        movementRangeY: (t as { movementRangeY?: number }).movementRangeY ?? 0,
        trainerType: (t as { trainerType?: number }).trainerType ?? 0,
        trainerRange_berryTreeId: (t as { trainerRange_berryTreeId?: number }).trainerRange_berryTreeId ?? 0,
        script: (t as { script?: string }).script ?? '',
        flagId: (t as { flagId?: number | string }).flagId ?? 0,
      }));
      LoadObjEventTemplatesFromHeader(header.id, headerTemplates);

      // 1:1 STRICT decomp `DoTimeBasedEvents()` (clock.c:26, declared in clock.h).
      // Called in the map loading flow BEFORE the object event spawn:
      //   - `LoadMapFromWarp` (overworld.c:853, `if (a1 != TRUE)`): the standard local
      //     warp goes through CB2_LoadMap → CB2_LoadMap2 → DoMapLoadLoop →
      //     `LoadMapInStepsLocal(state, FALSE)` → `LoadMapFromWarp(FALSE)` → RUNS.
      //     (The only `a1=TRUE` site = CB2_ReturnToFieldContestHall:1599, outside the demo;
      //      the multiplayer link LoadMapInStepsLink:1823 passes TRUE = skip.)
      //   - `CB2_ContinueSavedGame` (overworld.c:1726, resume): RUNS too, after
      //     LoadSaveblockObjEventScripts, before InitMapFromSavedGame.
      // 1:1 position: AFTER LoadObjEventTemplatesFromHeader (overworld.c:840),
      // BEFORE RunOnTransitionMapScript (:860) + the spawn (TrySpawnObjectEvents). Computes
      // the RTC minutes delta from gSaveBlock1Ptr.lastBerryTreeUpdateMin + advances
      // the berry trees (BerryTreeTimeUpdate) → the trees SpawnObjectEventsOnMap
      // further down spawn at an UP-TO-DATE stage (= growth over time, not just manual).
      // !returnToField gate: the bag/menu/options return (ReturnToFieldLocal) does NOT
      // reload the map and does NOT call DoTimeBasedEvents (1:1; otherwise growth
      // continues via the per-step task RunTimeBasedEvents = field_tasks.c:157,
      // per-step callbacks debt not yet ported).
      DoTimeBasedEvents();
    }

    // 1:1 decomp `RunOnTransitionMapScript` (overworld.c:807,860). Called
    // in LoadMapFromWarp BEFORE InitMap → BEFORE TrySpawnObjectEvents. Sets
    // the vars (= VAR_OBJ_GFX_ID_*, FLAG_VISITED_*, VAR_LITTLEROOT_TOWN_STATE)
    // which are READ by the spawn templates (= OBJ_EVENT_GFX_VAR_0 resolves
    // via VAR_OBJ_GFX_ID_0). REORDER session 123: before, we spawned
    // THEN OnTransition → rival NPC spawned with gfxId=0 (= invalid) →
    // silently skipped → rival never visible.
    // 1:1 decomp `SetSavedWeatherFromCurrMapHeader()` (overworld.c:803/854, RIGHT BEFORE
    // RunOnTransitionMapScript). Sets the SAVED weather = the default one of the header of the
    // NEW map → RESETS the weather between maps (otherwise Route 113's ash PERSISTS in
    // Littleroot). OnTransition (below) can then override it (e.g. Route113 → ash).
    SetSavedWeatherFromCurrMapHeader();
    // 1:1 decomp `SetDefaultFlashLevel()` (overworld.c:805, right before
    // RunOnTransitionMapScript): a cave without the HM Flash is shown in
    // dimness (gSaveBlock1->flashLevel = 7 → WIN0 circle armed further down by
    // InitCurrentFlashLevelScanlineEffect). OnTransition can override via setflashlevel.
    SetDefaultFlashLevel();
    RunOnTransitionMapScript();

    // 1:1 decomp `RunOnResumeMapScript()` (overworld.c:2150, ResumeMap). Here (and not
    // near SetUpFieldTasks) because `loadMapScripts` (await Promise.all above) has
    // populated _scriptsByLabel → the MAP_SCRIPT_ON_RESUME script is findable. E.g. Route 113
    // `Route113_OnResume = setstepcallback STEP_CB_ASH` → ACTIVATES the per-step callback of
    // the ash grass (footprints when walking). Without it the sPerStepCallbacks table stays on
    // DUMMY → "the grass doesn't react". The per-step task already exists (SetUpFieldTasks
    // above). Was implemented but not wired (debt R3).
    RunOnResumeMapScript();

    // 1:1 decomp `LoadMapHeaderInternal` (overworld.c:870-874) — after
    // `RunOnTransitionMapScript` + `InitMap`, if we are INDOOR:
    //     UpdateTVScreensOnMap(gBackupMapLayout.width, gBackupMapLayout.height);
    // Sets all the MB_TELEVISION metatiles to TV_On/Off according to
    // CheckForPlayersHouseNews (= 1:1 tv.c:3359). In the early-game player's house
    // (FLAG_SYS_TV_HOME not set) → TV_LATI default → TV_On → cycling
    // active via TilesetAnim_Building (= TV cycle for the PetalburgGymReport event).
    // On non-indoor maps: early return NONE in CheckForPlayersHouseNews,
    // the loop over the metatiles finds nothing, no-op. Safe to call unconditionally.
    // DrawWholeMapView again afterwards (= 1:1 decomp DrawWholeMapView call in the flow)
    // to make the BG tilemap changes visible immediately.
    UpdateTVScreensOnMap(header.mapLayout.width, header.mapLayout.height);
    DrawWholeMapView();
    flushOverworldTilemaps(this.rt);

    // 1:1 STRICT decomp branch: LoadMapInStepsLocal (= warp) calls
    // TrySpawnObjectEvents (= spawn from templates), ReturnToFieldLocal (= bag
    // close) calls SpawnObjectEventsOnReturnToField (= preserves gObjectEvents).
    if (!returnToField) {
      // Phase 4.4.a: spawn NPCs after the vars are set by OnTransition.
      await SpawnObjectEventsOnMap(this.rt);

      // 1:1 STRICT decomp: `CopyPartyAndObjectsFromSave` (= LoadObjectEvents)
      // is called ONLY on RESUME of a save (= CB2_ContinueSavedGame
      // → load_save.c:LoadGameSave → CopyPartyAndObjectsFromSave). Not on every
      // warp. If we applied it on every warp, the player slot0 snapshot (= persisted
      // with an empty or stale mapId) would OVERWRITE slot0 freshly initialized by
      // InitPlayerAvatar(destX, destY), keeping the player at the position of the LAST
      // save (= initial TRUCK for a new game). Symptom: slot0.initialCoords =
      // (9, 9) INTERNAL = (2, 2) LOGICAL = truck spawn position, while
      // sb1.pos = (8, 7) = warp dest position → PlayerStep sees a collision (=
      // wall around (2, 1)) → blocked. Fix: gated by `initFromSavedGame`, which
      // is true only on resume.
      if (initFromSavedGame) {
        CopyPartyAndObjectsFromSave();
      }
    } else {
      // 1:1 STRICT decomp event_object_movement.c:1715-1726
      // `SpawnObjectEventsOnReturnToField`: iterates gObjectEvents[i].active and
      // just recreates the OAM sprites (= ResetSpriteData clears gSprites +
      // OAMs). gObjectEvents memory (currentCoords/facing/etc.) preserved
      // from before the bag open → MOM stays at its post-script position.
      //
      // CRITICAL: SpawnObjectEventsOnReturnToField CREATES new OAM sprites
      // (CreateSprite + reassign npc.spriteId) ASSUMING the old ones have been
      // cleared (= ResetSpriteData in the decomp). Our port skipped this
      // clear for returnToField → the OLD NPC sprites (re-displayed by the
      // stash restore after battle) stayed inUse → DUPLICATES piling up at
      // every battle (user-flag 2026-05-29 "NPC duplication at every battle").
      // Fix 1:1: destroyAllNpcSprites destroys the sprites + frees the tiles +
      // resets npc.spriteId=-1, BUT preserves gObjectEvents data (npc.active/
      // currentCoords). Equivalent of the decomp ResetSpriteData, scoped to NPCs
      // (player handled by DestroyPlayerAvatar, battle sprites by battle cleanup).
      destroyAllNpcSprites(this.rt);
      // FIX piste-3 (AUDIT-CS-PC bug 3 — Dive sprite corrupted at the transition): the preload
      // of the MOUNTED gfx (surf/underwater) is skipped by the !returnToField gate (:1180). On RETURN from a
      // battle/menu ON the underwater map, SpawnObjectEventsOnReturnToField re-derives the mounted state via
      // ObjectEventSetGraphicsId(persistedPlayerGfxId); if the underwater PNG is NOT cached, it
      // BAILS ("PNG not preloaded") → the avatar keeps the OLD gfx (surf/normal) WITH the underwater OAM =
      // corrupted sprite. We preload the persisted mounted gfx BEFORE the spawn (idempotent; NORMAL goes
      // through the reserved sheet, no PNG → we only preload the mounted states). The decomp has the ROM
      // always loaded → no such need. .catch = Rule 3 (logs loudly if the fetch fails).
      if (persistedPlayerGfxId && persistedPlayerGfxId !== GetPlayerAvatarGraphicsIdByStateId(0)) {
        await PreloadObjectEventGraphics(persistedPlayerGfxId)
          .catch((e) => console.error('[loadAndInitMap] preload gfx persisted mounted (returnToField surf/underwater)', e));
      }
      // FIX (Bug 2a): passes the PERSISTED graphicsId (surf/underwater) snapshotted before
      // InitPlayerAvatar (which clobbered it) → 1:1 re-derivation of the player's mounted state.
      await SpawnObjectEventsOnReturnToField(this.rt, persistedPlayerGfxId);
    }

    // 1:1 decomp PALSLOT: reserves [0, OBJ_PALSLOT_COUNT=12) for the object events (which have
    // loaded their palettes into FIXED slots [0,11] marked via PatchObjectEventPalette).
    // → StartWeather/AllocSpritePalette now only allocates within [12,16) (field effects + weather),
    // DISJOINT from the objects → the weather palette is NEVER clobbered by an object event (even if
    // the spawn loads asynchronously). This is the timing-proof fix of the sprite weather (see
    // [[chantier-palslot-object-event-palettes]]). The player (slot 0) stays in the reserved zone.
    setReservedSpritePaletteCount(OBJ_PALSLOT_COUNT);

    // 1:1 decomp ResumeMap order (overworld.c:2146): StartWeather AFTER the spawn of the object
    // events. The weather palette (AllocSpritePalette/PALTAG_WEATHER) takes a slot in [12,16).
    // preloadWeatherFogPalette (started above) had time to finish → fog palette loaded.
    // readyForInit: our fade does not call FadeScreen → set here (otherwise Task_WeatherInit never
    // gets to Task_WeatherMain). Debt: fade-in via game FadeScreen. DoCurrentWeather
    // (overworld.c:818) APPLIES the saved weather → SetNextWeather → transition (ash).
    StartWeather();
    gWeatherPtr.readyForInit = true;
    DoCurrentWeather();

    // Reserves the 2 general field effect palettes (GENERAL_0/GENERAL_1) in [12,16)
    // RIGHT AFTER the weather (which took its slot) and BEFORE all the other field
    // effect preloads. Without it, GENERAL_0 (jump dust, splash, feet-in-flowing-water)
    // was requested after [12,16) was saturated → paletteBank=255 → rendered BLACK. See
    // field_effect_helpers.ts:preloadGeneralFieldEffectPalettes + [[diag-glitches-2026-06-18]].
    await preloadGeneralFieldEffectPalettes(this.rt);

    // Sync NPC sprite OAM positions IMMEDIATELY after spawn. Without it, the
    // NPCs created via CreateSpriteAtOam(x:0, y:0) stay at (0, 0) on screen
    // until MainCB2_Overworld ticks UpdateObjectEvents (= warpInProgress
    // false in Phase 5). The user therefore sees all the NPCs flash in the top-left
    // for 1-2 frames before the fade in. An explicit sync here fixes the flash.
    UpdateObjectEvents(this.rt);
    // Phase 4.10: sync child OAMs of the subsprite-driven NPCs (= truck 48×48)
    // IMMEDIATELY after UpdateObjectEvents. Without it: SetSubspriteTables at
    // spawn writes OAM coords = (sprite.x=0 + sub.x) = (-24..8, -24..16),
    // UpdateObjectEvents updates sprite.x to the right place (= 104 for the truck
    // FEMALE 11,10), but syncSubspriteOam only ticks on the NEXT frame in
    // MainCB2_Overworld → 1-2 frames of fade-in where the truck subsprites stay
    // displayed in the top-left of the screen (= user-flag: "the truck at the top left
    // should be where I am, it's right at the fade after getting out of it").
    syncSubspriteOam();

    // 1:1 decomp `TryRunOnWarpIntoMapScript()` (= overworld.c:2160 in
    // `InitObjectEventsLocal` → AFTER TrySpawnObjectEvents). Runs the table
    // `MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE` which contains entries `map_script_2
    // VAR, value, scriptLabel`. Used by e.g. LittlerootTown_OnWarp to
    // position Rival/Birch during the DexUpgrade event, or
    // BrendansHouse_2F_OnWarp for the 2F room decorations (audit Littleroot A2).
    TryRunOnWarpIntoMapScript();

    // Phase 4.7: warp arrow sprite (= 1:1 decomp `CreateWarpArrowSprite`).
    // Re-create at each map load (= the old sprite is cleaned up automatically internally).
    DestroyWarpArrowSprite(this.rt);
    await CreateWarpArrowSprite(this.rt);
    // 1:1 decomp `LoadFieldEffectGraphics` (field_effect.c): preload tile +
    // palette of the emote icons (!?♥, game/trainer_see.ts) used by the movement
    // actions `emote_exclamation_mark` / `emote_question_mark` / `emote_heart`.
    // Idempotent; the active sprites self-destroy (FieldEffectStop on animEnded).
    await preloadEmoteIcons(this.rt);
    // Tall grass (FLDEFF_TALL_GRASS): assets only (migrated into game/field_effect_helpers.ts,
    // callback-driven via the dispatcher).
    await preloadTallGrassEffect(this.rt);
    // Sparkle (FLDEFF_BERRY_TREE_GROWTH_SPARKLE + FLDEFF_SPARKLE): assets only (one-shot
    // auto-despawn via callback, migrated into game/field_effect_helpers.ts).
    await preloadSparkleEffect(this.rt);
    // Jump dust (FLDEFF_DUST): preloaded via preloadJumpImpactEffects (JUMP_CFG entry, migrated into the mirror).
    // Water ripples (FLDEFF_RIPPLE): assets only (one-shot auto-despawn).
    await preloadRippleEffect(this.rt);
    // Long grass (FLDEFF_LONG_GRASS): assets only (sprite.callback, migrated into the mirror).
    await preloadLongGrassEffect(this.rt);
    // Short grass (FLDEFF_SHORT_GRASS) assets + pool.
    await preloadShortGrassEffect(this.rt);
    // Cut grass (FLDEFF_CUT_GRASS): rotating sprites + palette (fldeff_cut.ts). Assets only —
    // dynamic spawn at the Cut party-menu on tall grass (FldEff_CutGrass).
    await preloadCutGrassEffect(this.rt);
    // Jump impact effects (jump tall/long grass + jump small/big splash) assets + pool.
    await preloadJumpImpactEffects(this.rt);
    // Splash + feet-in-flowing-water (FLDEFF_SPLASH/FEET): assets only (sprite.callback).
    await preloadSplashEffect(this.rt);
    // Footprints/tracks (sand/deep footprints + bike tire tracks): assets only (migrated into the mirror).
    await preloadFootprintsEffects(this.rt);
    // Sand pile: assets only (the sprite.callback self-destroys, no pool to reset).
    await preloadSandPileEffect(this.rt);
    // Hot springs water (Lavaridge): assets only (the sprite.callback self-destroys).
    await preloadHotSpringsEffect(this.rt);
    // Bubbles (column of bubbles over seaweed while diving): assets only (one-shot auto-despawn).
    await preloadBubblesEffect(this.rt);
    // Ash (ash cloud + reveals the ashgrass tile, Route 113): assets only (sprite.callback).
    await preloadAshEffect(this.rt);
    // Ash puff/launch (geyser + ash puff of the Lavaridge Gym): assets only (sprite.callback
    // self-destroys). Unlocks FLDEFF_ASH_PUFF/LAUNCH (Lavaridge B1F/1F warps).
    await preloadAshLaunchPuffEffect(this.rt);
    // Surf blob (surf mount that follows the player + bobbing): assets only (migrated into the mirror).
    await preloadSurfBlobEffect(this.rt);
    // Disguises (tree/mountain/sand covering the disguised player): assets only (migrated
    // into game/field_effect_helpers.ts, callback-driven via the dispatcher).
    await preloadDisguiseEffects(this.rt);
    // 1:1 decomp `FldEff_Shadow` (migrated into game/field_effect_helpers.ts): the jump shadow
    // spawns DYNAMICALLY on the ledge/acro jump (DoShadowFieldEffect) and despawns at the jump end
    // (hasShadow=FALSE → UpdateShadowFieldEffect). No permanent spawn — preload assets only.
    await preloadShadowEffect(this.rt);
    // PokéCenter heal (poké balls rise + glow palette + monitor): assets only (migrated
    // into game/field_effect_helpers.ts). Triggered by `dofieldeffect FLDEFF_POKECENTER_HEAL` from the
    // nurse script → unlocks the healing (waitfieldeffect no longer freezes).
    await preloadPokecenterHealEffect(this.rt);
    // Hall of Fame record (poké balls rise + 5 wall monitors blink): monitor assets +
    // reuses pokeball_glow. Triggered by `dofieldeffect 62` from the EverGrandeCity_HallOfFame script
    // → unlocks the Hall of Fame (waitfieldeffect 62 no longer freezes BEFORE GameClear).
    await preloadHallOfFameRecordEffect(this.rt);
    // Field Move Show Mon (shared HM anim: streak banner + the mon slides in + cry):
    // OUTDOORS streaks assets only. Triggered by `FieldEffectStart(FLDEFF_FIELD_MOVE_SHOW_MON_INIT)`
    // from Surf/Cut/Fly/Strength/Waterfall/Dive (these effects were waiting for it in the active list).
    await preloadFieldMoveShowMonEffect(this.rt);
    InitFieldMessageBox();
    ScriptContext_Init();

    // 1:1 decomp `Overworld_PlaySpecialMapMusic()` at map entry
    // (field_screen_effect.c:128). The resolution (header.music, savedMusic,
    // underwater, surf) + the dedup "same music → no restart" (guard
    // `music != GetCurrentMapMusic()`, overworld.c:1156) live in the home file
    // src/overworld.ts; the actual play starts at the MapMusicMain tick (sound.c:64).
    // 🐛 fix 2026-07-02 (evolution of bug 4): replaces the home-made tracker
    // `_currentMapBgmId` + direct PlayBGM — it short-circuited sCurrentMapMusic,
    // so Overworld_PlaySpecialMapMusic never knew what to restart.
    Overworld_PlaySpecialMapMusic();

    // 1:1 decomp `InitOverworldGraphicsRegisters` (overworld.c:2096, state 4 of
    // LoadMapInStepsLocal) — turns the display back on (OW DISPCNT: OBJ + WIN0/1 +
    // OBJ_1D_MAP + HBLANK_INTERVAL) now that the BG buffer is rewritten
    // (DrawWholeMapView), the NPCs spawned + synced (UpdateObjectEvents) and the palette
    // ready (LoadMapTilesetPalettes). ALSO SETS all the OW GPU registers (MOSAIC=0,
    // full-screen windows, OW 2nd-target blend no-op) + (re)enables the 4 BGs (ShowBg)
    // + BG config (InitOverworldBgs). This is what OVERWRITES the WIN/BLD/MOSAIC state left
    // by the previous screen (intro/title) → no more need for the ad-hoc clears in
    // transitionToOverworld (the dialogue window's shadow disappears cleanly).
    //
    // 1:1 decomp `InitViewGraphics` (overworld.c:2088): InitCurrentFlashLevelScanline
    // Effect() THEN InitOverworldGraphicsRegisters(). The 1st arms the WIN0
    // per-scanline window of the cave dimness (if gSaveBlock1->flashLevel != 0, set by
    // SetDefaultFlashLevel above) — replaces the former flash-mask.ts patch.
    InitCurrentFlashLevelScanlineEffect();
    InitOverworldGraphicsRegisters();

    // 1:1 decomp `ShowMapNamePopup()` (overworld.c:1947 LoadMapInStepsLocal case 11).
    // Boot + warp: show the map name.
    if (header.showMapName) {
      ShowMapNamePopup();
    }

    // Phase 4.10: update gameState.map IN-MEMORY (no auto save). The user
    // must explicitly save via the Start Menu → SAVE (= 1:1 decomp where
    // the overworld does not auto-save; it is the Save menu that calls TrySavingData).
    SetCurrentMap({ name: mapId, x: sx, y: sy, facing: spawnDir });

    // J — 1:1 STRICT cross-border: preload the PNGs of the NPCs of the CONNECTED maps
    // in the background. ROM-equivalent always available:
    //   - Decomp: sprite graphics in ROM (= sync access always)
    //   - Our TS: PNGs via fetch (= async)
    //   - Solution: pre-cache the neighbouring maps while the current map
    //     plays; when the player crosses the border, preloadNpcGraphicsForMap is instant
    //     because _npcPngCache.has() = true for all NPCs → sync spawn.
    // Fire-and-forget: we do not wait (= the rest of loadAndInitMap continues).
    this._preloadConnectedMapsNpcGraphicsBackground(header);

    return header;
  }

  /** 1:1 strict cross-border safety: pre-cache the PNGs of the NPCs of the maps
   *  connected to `currentHeader`. Lets `handleConnectionTransition` spawn
   *  sync (= like the ROM decomp) without waiting for an async fetch.
   *
   *  Fire-and-forget. Failures are logged (= they do not block the scene). */
  private _preloadConnectedMapsNpcGraphicsBackground(currentHeader: MapHeader): void {
    const connections = currentHeader.connections ?? [];
    for (const conn of connections) {
      // Skip dive/emerge (= cross-dimension, separate from the standard cross-border).
      if ((conn.direction as unknown) === 'dive' || (conn.direction as unknown) === 'emerge') continue;
      const connMapId = (conn as { map?: string; mapId?: string }).map
                     ?? (conn as { mapId?: string }).mapId;
      if (!connMapId) continue;
      // Async fire-and-forget: load + preload, does not block.
      loadMapByName(connMapId)
        .then(connHeader => preloadNpcGraphicsForMap(connHeader))
        .catch(e => {
          console.warn(`[scene] background preload connected map ${connMapId} failed:`, e);
        });
    }
  }

  /** Phase 4.6 1:1 decomp warp dispatch: `DoWarp` / `DoDoorWarp` / etc. depending on
   *  WarpKind. Implements the task sequence `Task_DoDoorWarp` + `Task_WarpAndLoadMap`
   *  + `FieldCB_DefaultWarpExit` + `SetUpWarpExitTask` (`Task_ExitDoor` /
   *  `Task_ExitNonAnimDoor` / `Task_ExitNonDoor`).
   *
   *  Phases:
   *    1. Pre-warp anim (kind-specific):
   *       - 'door': `Task_DoDoorWarp` (= door open SE + anim + walk-up + door close)
   *       - 'teleport': SE_WARP_IN
   *       - others: nothing
   *    2. WarpFadeOutScreen (+ SE_EXIT for step warps)
   *    3. WarpIntoMap = load dest map + spawn player
   *    4. WarpFadeInScreen
   *    5. SetUpWarpExitTask = exit task depending on dest tile metatile_behavior:
   *       - 'door': `Task_ExitDoor` (= door open instant + walk-down + door close)
   *       - 'non_anim': `Task_ExitNonAnimDoor` (= just walk-down)
   *       - 'none': `Task_ExitNonDoor` (= just unlock)
   *
   *  During phases 1 + 5: `warpInProgress = false` (= MainCB2_Overworld
   *  runs to tick PlayerStep which drives forceMovement walks). During
   *  phases 2-4: `warpInProgress = true` (= scene logic skipped, just fade
   *  + load).
   */
  /** true for the kinds whose exit anim AND arrival are 1:1 tasks
   *  (field_effect.c) driven here like door/fly/fall (executeWarp owns fade+load). */
  private isEscalatorOrLavaridgeKind(kind: WarpKind): boolean {
    return kind === 'escalator_up' || kind === 'escalator_down'
        || kind === 'lavaridge_b1f' || kind === 'lavaridge_1f';
  }

  /** Phase 1 escalator/lavaridge ('door' model): plays the EXIT anim 1:1
   *  (`Task_EscalatorWarpOut` / `Task_LavaridgeGym{B1F,1F}Warp`, field_effect.c). The task
   *  slides/lifts the player THEN starts its fade (shim __WarpFadeOutScreen = real
   *  black fade), which FREEZES its `_Warp` state (gate `!paletteFadeActive`). We wait for the
   *  start of the fade (= anim finished) then DESTROY the task before its decomp
   *  `WarpIntoMap`/`CB2_LoadMap` (executeWarp owns the async load). The fade already started
   *  serves as Phase 2 (we skip the normal `BeginNormalPaletteFade`). Safety cap: never a permanent freeze. */
  private async driveWarpOutTaskAnim(kind: WarpKind): Promise<void> {
    // Shims of the decomp warp path (field_screen_effect.ts): the task's exit fade
    // = real BLACK fade of executeWarp (escalator/lavaridge = indoor, never the white cave-enter
    // one). __WarpFadeInScreen/__SetMainCallback2LoadMap = no-op (Phase 4 owns the
    // fade-in; the task is destroyed before its CB2_LoadMap).
    const g = globalThis as Record<string, unknown>;
    g.__WarpFadeOutScreen = (): void => {
      this.rt.BeginNormalPaletteFade('PALETTES_ALL', 0, 0, 16, 'RGB_BLACK');
    };
    g.__WarpFadeInScreen = (): void => { /* Phase 4 owns the fade-in */ };
    g.__SetMainCallback2LoadMap = (): void => { /* executeWarp owns the async load */ };
    // Launches the 1:1 exit task (creates the Task_* via _createTask → ticked by RunTasks).
    if (kind === 'escalator_up') DoEscalatorWarp(MB_UP_ESCALATOR);
    else if (kind === 'escalator_down') DoEscalatorWarp(MB_DOWN_ESCALATOR);
    else if (kind === 'lavaridge_b1f') DoLavaridgeGymB1FWarp();
    else if (kind === 'lavaridge_1f') DoLavaridgeGym1FWarp();
    // Wait for the task to have started its fade (= exit anim finished). Cap ~4 s.
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const check = (): void => {
        if (this.rt.gPaletteFade.active || performance.now() - start > 4000) resolve();
        else setTimeout(check, 17);
      };
      check();
    });
    // Destroys the exit task BEFORE its decomp WarpIntoMap + cleans up the residual state.
    if (kind === 'escalator_up' || kind === 'escalator_down') AbortEscalatorWarpOut();
    else if (kind === 'lavaridge_b1f') AbortLavaridgeGymB1FWarp();
    else if (kind === 'lavaridge_1f') AbortLavaridgeGym1FWarp();
    // Safety net: if the cap expired BEFORE the task starts its fade, we guarantee
    // the black screen (Phase 2 skips its BeginNormalPaletteFade for this kind → otherwise the load is bare).
    if (!this.rt.gPaletteFade.active) {
      this.rt.BeginNormalPaletteFade('PALETTES_ALL', 0, 0, 16, 'RGB_BLACK');
    }
  }

  private async executeWarp(warp: WarpEvent, kind: WarpKind): Promise<void> {
    if (this.warpInProgress) return;
    setPendingWarp(null, null);  // claim the pending warp
    LockPlayerFieldControls();
    console.log(`[executeWarp] START kind=${kind} → ${warp.destMap}#${warp.warpId}`);

    try {
      // ─── Phase 1: kind-specific pre-warp anim (= Task_DoDoorWarp for 'door') ───
      // 1:1 decomp `Task_DoDoorWarp` (field_screen_effect.c:677-728).
      // warpInProgress = false: ScriptMovement_MoveObjects tick = applymovement advances.
      if (kind === 'door') {
        // Door tile = the position in front of the player (= player.x, player.y - 1
        // because the player faces NORTH at the moment of the collision dispatch).
        const doorX = gSaveBlock1Ptr.pos.x;
        const doorY = gSaveBlock1Ptr.pos.y - 1;
        // case 0: FreezeObjectEvents + PlayerGetDestCoords + PlaySE +
        // FieldAnimateDoorOpen. The freeze freezes the NPCs (= skip player) so
        // that the door anim + the walk up are not disturbed.
        FreezeObjectEvents();
        PlaySE(GetDoorSoundEffect(doorX, doorY));
        await FieldAnimateDoorOpen(doorX, doorY);
        // case 1: ObjectEventSetHeldMovement(WALK_NORMAL_UP) — force walk player UP.
        // [M3-C3.2c] 1:1 STRICT decomp `Task_DoDoorWarp` case 1 (field_screen_effect.c:699)
        // via the forceMovement mechanism: the scene sets forceMovement=DIR_NORTH, PlayerStep
        // (controls locked since executeWarp:1281) executes the held WALK_NORMAL_UP
        // (ObjectEventSetHeldMovement) → worldY advances via _NpcTakeStep → the CameraObject
        // follows. The scene waits for forceMovement===DIR_NONE (set at the step end). Replaces
        // the former applyMovement (_queues legacy path = dead camera driver, no longer
        // advanced worldY → player/door desync reported by the user).
        gPlayerAvatar.forceMovement = DIR_NORTH;
        await this.waitForForceMovementDone();
        // case 2: FieldAnimateDoorClose + **SetPlayerVisibility(FALSE)**.
        // Decomp order: ObjectEventClearHeldMovementIfFinished then
        // SetPlayerVisibility(FALSE), then door close.
        // → the player sprite disappears INTO the door before the close anim plays.
        // Without it: player visible standing on the door tile during the close = not 1:1.
        SetPlayerVisibility(this.rt, false);
        await FieldAnimateDoorClose(doorX, doorY);
      }
      // ─── Phase 1 escalator/lavaridge ('door' model): 1:1 exit anim ───
      // Plays `Task_EscalatorWarpOut` / `Task_LavaridgeGym{B1F,1F}Warp` (ride/rise+geyser)
      // which then starts its fade (= Phase 2). Destroys the task before its decomp load.
      else if (this.isEscalatorOrLavaridgeKind(kind)) {
        await this.driveWarpOutTaskAnim(kind);
      }

      // ─── Phase 2: fade out (= WarpFadeOutScreen + SE_EXIT) ─────────────
      this.warpInProgress = true;
      // 1:1 decomp `Do*Warp` (field_screen_effect.c:484/495/505/549/559…):
      // SetupWarp set sWarpDestination BEFORE; then TryFadeOutOldMapMusic
      // compares the dest music to the current one and starts
      // FadeOutMapMusic(GetMapMusicFadeoutSpeed()) if they differ.
      // Port: resolves the dest (MAP_DYNAMIC sync via GetDynamicWarp) + preloads
      // the dest header (the decomp reads gMapGroups from the ROM = sync; for us the
      // JSON must be in cache for GetLocationMusic/GetMapMusicFadeoutSpeed),
      // then sets sWarpDestination (overworld.ts).
      {
        let musicDestMapId = warp.destMap;
        if (musicDestMapId === 'MAP_DYNAMIC')
          musicDestMapId = GetDynamicWarp()?.mapId ?? musicDestMapId;
        if (musicDestMapId !== 'MAP_DYNAMIC') {
          try {
            await loadMapHeader(musicDestMapId);
          } catch (e) {
            console.warn(`[executeWarp] preloading header of dest '${musicDestMapId}' FAILED:`, e);
          }
          if (warp.destMap === 'MAP_DYNAMIC') {
            // 1:1 SetWarpDestinationToDynamicWarp (overworld.c:653): copies the
            // WHOLE dynamicWarp into sWarpDestination (warpId/x/y of the
            // dynamicWarp, NOT those of the warp event).
            const dw = GetDynamicWarp();
            SetWarpDestinationFromMapName(musicDestMapId, -1, dw?.x ?? -1, dw?.y ?? -1);
          } else {
            // 1:1 ScrCmd_warp (scrcmd.c:739): warpId encoded as u8 in the
            // byte-stream (WARP_ID_NONE = 0xFF) → s8 cast like the decomp.
            // Then SetupWarp (field_control_avatar.c:817): valid warpId →
            // SetWarpDestinationToMapWarp(group, num, warpId) = x/y -1;
            // warpsilent/explicit coords (warpId < 0) → coords passed through.
            const warpIdS8 = (warp.warpId << 24) >> 24;
            if (warpIdS8 >= 0)
              SetWarpDestinationFromMapName(musicDestMapId, warpIdS8, -1, -1);
            else
              SetWarpDestinationFromMapName(musicDestMapId, warpIdS8, warp.x, warp.y);
            // 1:1 decomp `SetupWarp` (field_control_avatar.c:826): right after
            // SetWarpDestinationToMapWarp (map-warp branch, NOT dynamic), remembers
            // the entry for the Escape Rope / Dig. Only does something on an
            // OUTDOOR→INDOOR transition. `pos` = LOGICAL on the port side → +MAP_OFFSET to
            // rebuild the INTERNAL coords expected by UpdateEscapeWarp.
            // 'fly' excluded (Task_UseFly does not go through SetupWarp in the decomp).
            if (kind !== 'fly')
              UpdateEscapeWarp(gSaveBlock1Ptr.pos.x + MAP_OFFSET, gSaveBlock1Ptr.pos.y + MAP_OFFSET);
          }
        }
        TryFadeOutOldMapMusic();
      }
      if (kind === 'fly') {
        // 1:1 `Task_UseFly` (field_effect.c:1370-1377): the screen is ALREADY black —
        // WarpFadeOutScreen was played BY FLDEFF_USE_FLY (FlyOutFieldEffect_
        // WaitFlyOff) and FlyOutFieldEffect_End gates !gPaletteFade.active. The decomp
        // warps CUT under the black (WarpIntoMap + CB2_LoadMap immediately) — re-launching
        // BeginNormalPaletteFade would restart from FULL colors → flash + double
        // fade-out (user bug recording 2026-07-17, frames 4.06→4.69s). We just guarantee
        // the black (idempotent).
        FillPalBufferBlack();
        this.rt.gPlttBufferFaded.flushTo();
      } else if (this.isEscalatorOrLavaridgeKind(kind)) {
        // The exit fade was ALREADY started by the 1:1 task (driveWarpOutTaskAnim →
        // shim __WarpFadeOutScreen = black fade) DURING the ride/rise. We do not re-fade;
        // waitForFadeComplete below waits for its end. Same logic as 'fly' (screen already
        // handled by the exit anim).
      } else {
        // 1:1 `WarpFadeOutScreen` (field_screen_effect.c:100): fade to WHITE if we
        // ENTER a cave (GetMapPairFadeToType(currentType, destType) = isEnter),
        // otherwise to BLACK. sWarpDestination was set just above (Phase 2).
        const fadeToWhite = GetMapPairFadeToType(GetCurrentMapType(), GetDestinationWarpMapType());
        this.rt.BeginNormalPaletteFade('PALETTES_ALL', 0, 0, 16, fadeToWhite ? 'RGB_WHITE' : 'RGB_BLACK');
      }
      // 1:1 decomp `DoWarp` (field_screen_effect.c:484): PlaySE(SE_EXIT) for
      // step warps. For 'door': SE already played in Task_DoDoorWarp.
      // For 'aqua_teleport' / 'mossdeep_gym': SE_WARP_IN (= 1:1 decomp
      // `DoTeleportTileWarp` line 554 + `DoMossdeepGymWarp` line 566).
      // For 'fall': SE_FALL (= 1:1 decomp `DoFallWarp` chain → DoDiveWarp).
      // For 'lavaridge_*' / 'escalator_*' / 'mt_pyre_hole' / 'union_room' /
      // 'secret_base': SE handled in their specific task (= TODO port).
      if (kind === 'step' || kind === 'arrow' || kind === 'ladder') {
        PlaySE(SE_EXIT);
      } else if (kind === 'aqua_teleport' || kind === 'mossdeep_gym') {
        PlaySE(SE_WARP_IN);
      }
      await this.waitForFadeComplete();
      // 1:1 decomp `Task_WarpAndLoadMap` case 1 (field_screen_effect.c:657-667):
      // waits for `!PaletteFadeActive() && BGMusicStopped()` before WarpIntoMap →
      // the music fade-out (TryFadeOutOldMapMusic) ends BEFORE the load.
      // Harness safeguard (not decomp): 10 s cap — the m4a fade runs on a
      // setInterval wall-clock; if the audio is blocked by the browser
      // (autoplay policy), we still do not freeze the warps.
      {
        const bgmWaitStart = performance.now();
        while (!BGMusicStopped()) {
          if (performance.now() - bgmWaitStart > 10000) {
            console.warn('[executeWarp] BGMusicStopped timeout (10 s) — continuing');
            break;
          }
          await new Promise<void>((r) => setTimeout(r, 17));
        }
      }

      // ─── Phase 3: WarpIntoMap = load dest map + spawn ─────────────────
      // 1:1 decomp `WarpIntoMap` → `ApplyCurrentWarp` + `SetPlayerCoordsFromWarp`.
      // SetPlayerCoordsFromWarp (overworld.c:603) does NOT touch the facing → facing
      // carries over from the source map. The player walked UP in the source = facing
      // NORTH at the warp, and Task_ExitDoor case 1 dispatches WALK_NORMAL_DOWN which sets
      // facing to DIR_SOUTH at step 0 (= 1 frame after SetPlayerVisibility(TRUE)).
      // → we see 1 frame of sprite facing UP then an automatic walk-down.
      // Ours: preserves the current GetPlayerFacingDirection() (= from the
      // source map). The automatic walk-down overrides facing at step start. For the
      // non-door warps (= ladder/arrow/teleport), we preserve it too.
      //
      // Phase 4.10 Chunk 1: MAP_DYNAMIC + WARP_ID_DYNAMIC = destination
      // resolved via GetDynamicWarp() (= 1:1 decomp gSaveBlock1Ptr->dynamicWarp).
      // Set by the `setdynamicwarp` opcode in the scripts (e.g. truck →
      // setdynamicwarp MAP_LITTLEROOT_TOWN, 3, 10) or directly by our
      // boot init for the demo.
      let destMapId = warp.destMap;
      let destX: number;
      let destY: number;
      let destDir: number;
      if (destMapId === 'MAP_DYNAMIC') {
        const dw = GetDynamicWarp();
        if (!dw) {
          console.error('[executeWarp] MAP_DYNAMIC without dynamicWarp set, abort');
          this.warpInProgress = false;
          return;
        }
        destMapId = dw.mapId;
        destX = dw.x;
        destY = dw.y;
        destDir = GetPlayerFacingDirection();  // preserve facing
        console.log(`[executeWarp] MAP_DYNAMIC → ${destMapId} (${destX}, ${destY})`);
      } else {
        // 1:1 decomp `SetPlayerCoordsFromWarp` (overworld.c:603):
        //   if (warpId >= 0 && warpId < destWarpCount) → use destWarps[warpId]
        //   else if (x >= 0 && y >= 0) → use those coords
        //   else → fallback (= map center / preserve facing)
        //
        // Bug fix 2026-05-09: before, we checked `warp.x >= 0` BEFORE `warpId`.
        // warp.x/y is the SOURCE position (= where the warp tile exists on the
        // current map) — for the map.json warp_events, x/y is almost always >= 0.
        // → we always took warp.x/y as the dest coords → all the warps of
        // Littleroot Town arrived at the wrong position in the dest map.
        // Reported by user "all the warps of littleroot town are offset".
        // The decomp checks warpId FIRST. Our WarpEvent.warpId comes from
        // map.json:dest_warp_id (= valid 0..destWarpCount-1 for the tile-driven warps).
        // For `warpsilent MAP, NONE, X, Y` (= explicit script coords), we set warpId = -1 elsewhere.
        const destPreheader = await loadMapByName(destMapId);
        if (warp.warpId >= 0 && warp.warpId < destPreheader.events.warps.length) {
          const coords = getPlayerCoordsFromWarp(destPreheader, warp.warpId);
          destX = coords.x;
          destY = coords.y;
          destDir = coords.facing;
          console.log(`[executeWarp] warpId-driven → ${destMapId}#${warp.warpId} = (${destX}, ${destY})`);
        } else if (warp.x >= 0 && warp.y >= 0) {
          // warpsilent script form `warpsilent MAP, NONE, X, Y` — uses explicit
          // dest coords, warpId is sentinel -1 / 0xFF.
          destX = warp.x;
          destY = warp.y;
          destDir = GetPlayerFacingDirection();
          console.log(`[executeWarp] explicit coords → ${destMapId} (${destX}, ${destY})`);
        } else {
          // Both invalid → fallback to map center (= 1:1 decomp behavior).
          destX = Math.floor(destPreheader.mapLayout.width / 2);
          destY = Math.floor(destPreheader.mapLayout.height / 2);
          destDir = GetPlayerFacingDirection();
          console.warn(`[executeWarp] no valid warpId or coords → map center (${destX}, ${destY})`);
        }
      }
      // ⚠️ 1:1 decomp gate: `gPaletteFade.bufferTransferDisabled = TRUE` during
      // the load. Without it, the VBlank auto-flushTo pushes the NEW colors written by
      // LoadMapTilesetPalettes (into gPlttBufferFaded) to PaletteBanks → screen
      // flash visible BEFORE FillPalBufferBlack (= 1 frame of old BG / new BG
      // partially visible during the truck → Littleroot warp, bug session 124).
      // 1:1 decomp pattern used by battle_pyramid_bag, berry_crush, contest, etc.
      // during loads where we want to prevent a palette flash.
      this.rt.gPaletteFade.bufferTransferDisabled = true;
      // 1:1 decomp `Task_WarpAndLoadMap` case 2 → `WarpIntoMap()` →
      // `ApplyCurrentWarp()` (overworld.c:540): gLastUsedWarp = location;
      // location = sWarpDestination (REAL group/num — consumed by
      // GetCurrLocationDefaultMusic/GetWarpDestinationMusic/NoMusicInSootopolis…).
      // sWarpDestination was set in Phase 2 (including the resolved MAP_DYNAMIC).
      ApplyCurrentWarp();
      const destHeader = await this.loadAndInitMap(destMapId, destX, destY, destDir);
      console.log(`[executeWarp] loaded ${destHeader.id}, player at (${destX},${destY}) facing=${destDir}`);

      // 1:1 `WarpFadeInScreen` (field_screen_effect.c:74): fade from WHITE if we
      // EXIT a cave (GetMapPairFadeFromType(prevType, currentType) = isExit),
      // otherwise from BLACK. Computed AFTER ApplyCurrentWarp (gLastUsedWarp = source,
      // location = dest) + loadAndInitMap (dest header in cache → GetMapTypeByGroupAndId
      // resolves). Serves the 3 masking/fade-in sites below.
      const warpFadeFromWhite = GetMapPairFadeFromType(GetLastUsedWarpMapType(), GetCurrentMapType());
      const _warpFadeInColor: 'RGB_WHITE' | 'RGB_BLACK' = warpFadeFromWhite ? 'RGB_WHITE' : 'RGB_BLACK';
      const _warpFillFadeIn = (): void => { if (warpFadeFromWhite) FillPalBufferWhite(); else FillPalBufferBlack(); };

      // ─── Anti-flash: re-mask BLACK BEFORE the awaits of Pre-Phase 4 ────────
      // `loadAndInitMap` → LoadMapTilesetPalettes has flushTo()'d the NEW colors into
      // VRAM (direct push that bypasses `bufferTransferDisabled`, see Phase 3). The
      // awaits of Pre-Phase 4 (especially `FieldSetDoorOpened`, several frames on a
      // cold cache) then render NON-masked frames: NEW tileset + transitional
      // palette = "magenta + weird tiles" (user glitch on an indoor warp,
      // [[warp-stale-camera-glitch]]). The decomp keeps the screen BLACK
      // during the WHOLE load (WarpFadeOut → WarpFadeIn); our load being async,
      // we re-set BLACK/WHITE here — before any await — to keep the same invariant
      // (WHITE if leaving a cave, see warpFadeFromWhite above).
      // `FillPalBufferBlack/White` + flushTo already used in Phase 4 (same precedent).
      _warpFillFadeIn();
      this.rt.gPlttBufferFaded.flushTo();

      // ─── Pre-Phase 4: determine exit task kind + setup pre-fade-in state ──
      // 1:1 decomp `Task_ExitDoor` case 0 (field_screen_effect.c:325-330) +
      // `Task_ExitNonAnimDoor` case 0 (field_screen_effect.c:373-378):
      //   SetPlayerVisibility(FALSE)
      //   FreezeObjectEvents()
      //   PlayerGetDestCoords(x, y)
      //   FieldSetDoorOpened(x, y)   ← door OPEN visually BEFORE fade in!
      //   tState = 1
      // → the fade in shows the map with the door already open + player invisible (=
      // "the player is in the door"). Then case 1: SetPlayerVisibility(TRUE)
      // + walk-down. Visually: the sprite appears on the door tile, walk-down,
      // close anim.
      // If we call FieldSetDoorOpened AFTER the fade in (= in Phase 5), the user
      // sees the door closed during the fade in then popping open, which is not 1:1.
      const postWarpBehavior = getMetatileBehaviorAtPlayerPos();
      // kind 'fly' (Task_UseFly, field_effect.c:1374): the arrival is NOT an exit
      // metatile — it is gFieldCallback = FieldCallback_FlyIntoMap (the bird drops
      // the player), played in Phase 5 below in place of the exit-task.
      // kind 'fall' (DoFallWarp, field_screen_effect.c:522): the arrival is NOT an
      // exit metatile — it is gFieldCallback = FieldCB_FallWarpExit (the player falls from
      // the top of the screen + camera shake), played in Phase 5 below in place of the
      // exit-task. Same treatment as 'fly'.
      // kind 'aqua_teleport' (DoTeleportTileWarp, field_screen_effect.c:549): arrival =
      // gFieldCallback = FieldCB_SpinEnterWarp (the player descends spinning), played in
      // Phase 5. Same treatment as 'fly'/'fall'.
      const exitKind: ReturnType<typeof getExitTaskKindFor> | 'fly' | 'fall' | 'spin_enter' =
        kind === 'fly' ? 'fly'
        : kind === 'fall' ? 'fall'
        : kind === 'aqua_teleport' ? 'spin_enter'
        : getExitTaskKindFor(postWarpBehavior);
      console.log(`[executeWarp] exit task kind=${exitKind}`);
      // 1:1 decomp `Task_ExitDoor` case 0 / `Task_ExitNonAnimDoor` case 0:
      //   SetPlayerVisibility(FALSE);
      //   FreezeObjectEvents();   ← freeze all NPCs (skip player)
      //   PlayerGetDestCoords + FieldSetDoorOpened (door only)
      // Important: FreezeObjectEvents BEFORE the fade in so the NPCs do not
      // move during the transition.
      if (exitKind === 'door' || exitKind === 'non_anim') {
        SetPlayerVisibility(this.rt, false);
        FreezeObjectEvents();
      }
      // 1:1 `FieldCallback_FlyIntoMap` (field_effect.c:1382-1387): the player is
      // INVISIBLE before the fade-in (the bird will make it reappear) + NPCs frozen.
      // Set here (before Phase 4) so the fade-in never shows the player —
      // same move as door/non_anim above. + hide the sprite directly: the freeze
      // freezes the slot→sprite resync (UpdateObjectEvents skips frozen) → setting the slot
      // alone leaves the sprite visible during the fade-in (user film bug, frame 5.31s).
      // Same for 'fall': FallWarpEffect_Init (field_effect.c:1442) makes the player
      // invisible on its 1st tick, but we hide it BEFORE the fade-in so that it
      // never appears standing on the landing tile (it has to fall from the top).
      if (exitKind === 'fly' || exitKind === 'fall') {
        SetPlayerVisibility(this.rt, false);
        const _ps = this.rt.gSprites[gPlayerAvatar.spriteId];
        if (_ps) _ps.invisible = true;
        FreezeObjectEvents();
      }
      // Lavaridge b1f/1f: the player POPS OUT (ash pop-out / fall) → invisible before fade-in
      // (LavaridgeGymB1FWarpExitEffect_Init / FallWarpEffect_Init hide it on their 1st
      // tick, but we hide it before so that it does not appear standing — same move as
      // fly/fall). Escalator: player VISIBLE (it slides out of the escalator on arrival).
      if (kind === 'lavaridge_b1f' || kind === 'lavaridge_1f') {
        SetPlayerVisibility(this.rt, false);
        const _ps = this.rt.gSprites[gPlayerAvatar.spriteId];
        if (_ps) _ps.invisible = true;
        FreezeObjectEvents();
      }
      if (exitKind === 'door') {
        // 1:1 case 0: FieldSetDoorOpened (= instant draw open frame, no SE, no anim).
        // Called NOW before the fade in, not in Phase 5.
        await FieldSetDoorOpened(gSaveBlock1Ptr.pos.x, gSaveBlock1Ptr.pos.y);
      }

      // FIX D-1: the `GetAdjustedInitialDirection` adjustment (overworld.c:929) is NO LONGER done
      // here. 1:1 decomp, the arrival direction is set by `InitObjectEventsLocal` at
      // InitPlayerAvatar (overworld.c:2172-2173), BEFORE `TryRunOnWarpIntoMapScript()` (:2177) —
      // so in `loadAndInitMap` (see FIX D-1 there). Applying it HERE, after the return from
      // loadAndInitMap, overwrote the `turnobject` of the ON_WARP_INTO_MAP_TABLE tables.
      // The exit tasks below therefore read the CURRENT facing (= 1:1 Task_ExitNonAnimDoor,
      // field_screen_effect.c:386) or a hardcoded DIR_SOUTH (= 1:1 Task_ExitDoor, :338).

      // ─── Phase 4: fade in (= 1:1 decomp `WarpFadeInScreen` field_screen_effect.c:74) ─
      // The 1:1 decomp order:
      //   FillPalBufferBlack();   // = CpuFastFill16(RGB_BLACK, gPlttBufferFaded, PLTT_SIZE)
      //   FadeScreen(FADE_FROM_BLACK, 0);  // = BeginNormalPaletteFade(ALL, 0, 16, 0, RGB_BLACK)
      //
      // Without FillPalBufferBlack: LoadMapTilesetPalettes (in loadAndInitMap) wrote
      // the NEW colors into gPlttBufferFaded → flushTo() pushes the NEW
      // colors → full-color screen flash before the fade in (bug visible session 102:
      // lab entry = magenta + weird tiles because the palette transition was wrong).
      // WHITE if leaving a cave (1:1 WarpFadeInScreen case 1, see warpFadeFromWhite).
      _warpFillFadeIn();
      // Force flush BLACK/WHITE to the PLTT register IMMEDIATELY to override the push
      // of NEW colors done by loadAndInitMap (= flushTo() at the end of
      // LoadMapTilesetPalettes). Without it, the screen shows 1 full-color frame before
      // the fade in starts blending toward BLACK → visible flash.
      this.rt.gPlttBufferFaded.flushTo();
      // 1:1 decomp gate release: now that PaletteBanks contains BLACK
      // (= FillPalBufferBlack + flushTo), we re-open the VBlank auto-flushTo so that
      // the fade-in tick (= UpdatePaletteFade) pushes the interpolated colors.
      this.rt.gPaletteFade.bufferTransferDisabled = false;
      this.rt.BeginNormalPaletteFade('PALETTES_ALL', 0, 16, 0, _warpFadeInColor);
      await this.waitForFadeComplete();

      // ─── Phase 5: SetUpWarpExitTask (kind-specific exit task) ──────────
      // warpInProgress = false: we let PlayerStep tick the automatic walk-down.
      this.warpInProgress = false;

      // 1:1 STRICT decomp: do NOT redo `clear+DrawWholeMapView+flush+
      // FieldUpdateBgTilemapScroll` here. `loadAndInitMap` ALREADY did it (= case
      // 9 of LoadMapInStepsLocal). The double call was a defensive workaround
      // (= "Defensive: force BG buffer redraw") that MASKED the real bug of
      // the `ResetFieldCamera` before `InitPlayerAvatar` order (= now fixed).
      // OW workstream audit: removed for 1:1 strict + stop masking divergences.

      // 1:1 ESCALATOR/LAVARIDGE arrival (fly/fall model): gFieldCallback set by the decomp
      // exit task (WarpAtEndOf* / _Warp) — here played DIRECTLY by the scene after the
      // load (like FieldCallback_FlyIntoMap / FieldCB_FallWarpExit). The arrival task
      // (Task_EscalatorWarpIn / Task_LavaridgeGymB1FWarpExit / Task_FallWarpFieldEffect)
      // owns lock/unlock/visibility → the finally does not touch it (see the exclusion below).
      if (this.isEscalatorOrLavaridgeKind(kind)) {
        if (kind === 'escalator_up' || kind === 'escalator_down') {
          // 1:1 `FieldCallback_EscalatorWarpIn` (field_effect.c:1691): the player slides out
          // of the escalator (Task_EscalatorWarpIn, ride-in Cos/Sin), then unlock.
          FieldCallback_EscalatorWarpIn();
        } else if (kind === 'lavaridge_b1f') {
          // 1:1 `FieldCB_LavaridgeGymB1FWarpExit` (field_effect.c:2062): the player pops out of
          // the ash (FLDEFF_ASH_PUFF) + jump; Task_LavaridgeGymB1FWarpExit owns unlock.
          FieldCB_LavaridgeGymB1FWarpExit();
        } else {
          // 1:1 `LavaridgeGym1FWarpEffect_Warp` (field_effect.c:2208): the arrival reuses
          // `FieldCB_FallWarpExit` (the player falls from the top + camera shake).
          FieldCB_FallWarpExit();
        }
      }
      else if (exitKind === 'door') {
        // 1:1 decomp `Task_ExitDoor` (field_screen_effect.c:317-363):
        // case 1: ObjectEventSetHeldMovement(WALK_NORMAL_DOWN). Doors always
        // exit DOWN (= player came IN from below, exits OUT toward south).
        // Note: FieldSetDoorOpened already called in Pre-Phase 4 (= 1:1 case 0).
        const doorX = gSaveBlock1Ptr.pos.x;
        const doorY = gSaveBlock1Ptr.pos.y;
        // 1:1 decomp `FieldCB_DefaultWarpExit` (field_screen_effect.c:278):
        // `LockPlayerFieldControls()` holds the lock for the whole duration
        // of the `Task_ExitDoor`. DoCB1_Overworld (overworld.c:1445) skips
        // PlayerStep if locked → no D-pad input during the automatic walk.
        LockPlayerFieldControls();
        // case 1: SetPlayerVisibility(TRUE) + ObjectEventSetHeldMovement(WALK_NORMAL_DOWN).
        // 1:1 decomp: queues the movement action via `applyMovement` (=
        // ObjectEventSetHeldMovement). `Task_ExitDoor` hardcodes
        // WALK_NORMAL_DOWN (= door always south, behavior MB_ANIMATED_DOOR
        // returns DIR_SOUTH via GetAdjustedInitialDirection).
        SetPlayerVisibility(this.rt, true);
        // [M3-C3.2c] 1:1 STRICT decomp `Task_ExitDoor` case 1 (field_screen_effect.c:338):
        // ObjectEventSetHeldMovement(player, WALK_NORMAL_DOWN) via forceMovement → held
        // movement advances worldY (_NpcTakeStep) → the CameraObject follows. The scene waits
        // for forceMovement===DIR_NONE. Replaces the legacy applyMovement (dead driver → desync).
        // 1:1 STRICT: `Task_ExitDoor` HARDCODES `MOVEMENT_ACTION_WALK_NORMAL_DOWN`
        // (field_screen_effect.c:338) — no derivation from the facing.
        gPlayerAvatar.forceMovement = DIR_SOUTH;
        await this.waitForForceMovementDone();
        // case 2: FieldAnimateDoorClose at the original door position +
        // ObjectEventClearHeldMovementIfFinished (= the held movement is already
        // cleared by ScriptMovement when the current action has finished).
        await FieldAnimateDoorClose(doorX, doorY);
        // case 3: UnfreezeObjectEvents (= reset frozen on all NPCs).
        // case 4: UnlockPlayerFieldControls + DestroyTask (= done in finally).
        UnfreezeObjectEvents();
      } else if (exitKind === 'non_anim') {
        // 1:1 decomp `Task_ExitNonAnimDoor` (field_screen_effect.c:366-402)
        // for MB_NON_ANIMATED_DOOR / MB_WATER_DOOR / MB_DEEP_SOUTH_WARP:
        // case 1: ObjectEventSetHeldMovement(GetWalkNormalMovementAction(
        //          GetPlayerFacingDirection())).
        // The facing was adjusted by GetAdjustedInitialDirection before
        // Phase 5:
        //   - MB_NON_ANIMATED_DOOR / MB_WATER_DOOR → DIR_SOUTH (push down)
        //   - MB_DEEP_SOUTH_WARP                  → DIR_NORTH (push up)
        // So the walk action is derived from the current facing, 1:1 decomp.
        LockPlayerFieldControls();
        SetPlayerVisibility(this.rt, true);
        // [M3-C3.2c] 1:1 STRICT decomp `Task_ExitNonAnimDoor` case 1 (field_screen_effect.c:386):
        // ObjectEventSetHeldMovement(player, GetWalkNormalMovementAction(GetPlayerFacingDirection()))
        // → we read the CURRENT facing (set by GetAdjustedInitialDirection at spawn, possibly
        // turned again by the ON_WARP_INTO_MAP_TABLE script of the arrival map), not a snapshot.
        gPlayerAvatar.forceMovement = GetPlayerFacingDirection();
        await this.waitForForceMovementDone();
        // case 2: IsPlayerStandingStill → case 3 UnfreezeObjectEvents.
        UnfreezeObjectEvents();
      }
      // 1:1 FLY arrival (kind 'fly'): gFieldCallback = FieldCallback_FlyIntoMap —
      // set by Task_UseFly in the decomp, played HERE by the scene (= the
      // RunFieldCallback post-CB2_LoadMap, safe from the warp-exit clobber).
      // Task_FlyIntoMap (gTasks, gated on fade+asset) starts FLDEFF_FLY_IN: the bird
      // descends, drops the player (makes it visible); unlock/unfreeze at the END.
      else if (exitKind === 'fly') {
        FieldCallback_FlyIntoMap();
      }
      // 1:1 FALL arrival (kind 'fall'): gFieldCallback = FieldCB_FallWarpExit
      // (field_effect.c:1425) — set by DoFallWarp, played HERE by the scene. The
      // Task_FallWarpFieldEffect (gTasks) gates the weather then drops the player from the
      // top of the screen + camera shake + landing; unlock/unfreeze at the END
      // (FallWarpEffect_End). Like 'fly', the scene does not touch the lock/visibility
      // in the finally (the task owns them).
      else if (exitKind === 'fall') {
        FieldCB_FallWarpExit();
      }
      // 1:1 TELEPORT arrival (kind 'aqua_teleport'): gFieldCallback = FieldCB_SpinEnterWarp
      // (field_screen_effect.c:298) — Task_SpinEnterWarp lowers the player while
      // spinning (DoPlayerSpinEntrance) then unlock/unfreeze at the end. Like 'fly'/'fall',
      // the scene does not touch the lock/visibility in the finally (the task owns them).
      else if (exitKind === 'spin_enter') {
        FieldCB_SpinEnterWarp();
      }
      // exitKind === 'none' (= MB_LADDER, MB_*_ARROW_WARP, etc.):
      // 1:1 decomp `Task_ExitNonDoor` (field_screen_effect.c:404-421):
      //   case 0: FreezeObjectEvents + LockPlayerFieldControls
      //   case 1: WaitForWeatherFadeIn → UnfreezeObjectEvents + UnlockPlayerFieldControls
      // NO 1-tile push (= ladder / arrow does not push the player), but
      // freeze/unfreeze NPCs anyway + lock during the transition. The fade
      // in has already happened, so we freeze/unfreeze here for 1:1 strict.
      else if (exitKind === 'none') {
        LockPlayerFieldControls();
        FreezeObjectEvents();
        UnfreezeObjectEvents();
      }

      this.statusText?.setText(`${destHeader.id} ${destHeader.mapLayout.width}x${destHeader.mapLayout.height}`);
    } catch (e) {
      console.error('[executeWarp] failed:', e);
      this.statusText?.setText(`WARP ERROR: ${e}`);
    } finally {
      // Always unlock + reset state — EXCEPT kind 'fly'/'fall'/'aqua_teleport' AND
      // escalator/lavaridge: their arrival task (Task_FlyIntoMap / Task_FallWarpFieldEffect /
      // Task_EscalatorWarpIn / Task_LavaridgeGymB1FWarpExit, gTasks, async) owns the lock AND
      // the visibility (1:1: the player stays handled by the FLDEFF until the end; unlock/unfreeze
      // at the end of the task).
      if (kind !== 'fly' && kind !== 'fall' && kind !== 'aqua_teleport'
          && !this.isEscalatorOrLavaridgeKind(kind)) {
        UnlockPlayerFieldControls();
        SetPlayerVisibility(this.rt, true);
      }
      this.warpInProgress = false;
      gPlayerAvatar.forceMovement = DIR_NONE;  // cleanup safety.
      // Safety: if an exception is thrown between Phase 3 and Phase 4, bufferTransferDisabled
      // could stay true → permanent palette freeze. Systematic reset.
      this.rt.gPaletteFade.bufferTransferDisabled = false;
      console.log('[executeWarp] DONE');
    }
  }

  /** Phase 4.8: seamless cross-border transition. 1:1 decomp
   *  `LoadMapFromCameraTransition` (overworld.c:784) called by `CameraMove`
   *  when the camera crosses a border to a connection.
   *
   *  Sync (= no fade, no async load) because the prefetch depth 1 in `loadMapByName`
   *  guarantees that all the assets of the connection are in cache.
   *
   *  Steps:
   *    1. Get pending connection (= direction + connection info from CameraMove).
   *    2. ComputeConnectionDestPos: new player.x/y in destination map's
   *       logical coords (= 1:1 decomp `SetPositionFromConnection` + delta).
   *    3. TransitionToConnection : sync swap gMapHeader + InitMap + secondary
   *       tileset/palette. Primary tileset stays in VRAM.
   *    4. Update gSaveBlock1Ptr.pos.x/y to new logical coords.
   *    5. SetCameraTopLeftCoords to the new map's view top-left.
   *    6. clearOverworldTilemaps + DrawWholeMapView for new map.
   *    7. flushOverworldTilemaps + FieldUpdateBgTilemapScroll.
   *    8. destroyAllNpcSprites + async SpawnObjectEventsOnMap (= new map's NPCs
   *       appear over a few frames, ~50ms; not critical because the player is near the
   *       border, NPCs are in the centre/far).
   *    9. Switch BGM if needed (= 1:1 `TransitionMapMusic`).
   *   10. Clear pending connection. */
  private handleConnectionTransition(pending: PendingConnection): void {
    const { connection } = pending;
    console.log(`[connection] crossing dir=${pending.direction} → ${connection.destMap}`);

    // Phase 4.9 strict 1:1 decomp: CameraMove has already done the WHOLE sync swap
    // (= TransitionToConnection + gPlayerAvatar pre-step + _camPos update +
    // MoveMapViewToBackup + gCamera.active tracking). The BG buffer is already
    // in the right state thanks to RedrawMapSlicesForCameraUpdate which runs
    // post-CameraMove in CameraUpdate with the NEW gBackupMapLayout.
    //
    // handleConnectionTransition does:
    //   - Script loading + OnTransition (D1 fix audit DEMO-D, demo priority).
    //   - NPC orchestrator (= UpdateCoords + TrySpawn + RemoveOutsideView).
    //   - BGM transition.
    //   - Status text update.
    const newHeader = (globalThis as Record<string, unknown>).gMapHeader as MapHeader;
    if (!newHeader || newHeader.id === '') {
      console.warn('[connection] gMapHeader not swapped, abort');
      clearPendingConnection();
      return;
    }

    // D1 fix (DEMO-AUDIT-FINDINGS): 1:1 decomp `LoadMapFromCameraTransition`
    // (overworld.c:807,860). On a cross-border, load the scripts of the new
    // map + run RunOnTransitionMapScript. Without it:
    //   - _scriptsByLabel keeps the scripts of the old map.
    //   - The OnFrame poll is a silent no-op on the new map.
    //   - VAR_ROUTE101_STATE stays at 0 → the Birch coord_event (10,19)/(11,19)
    //     check STATE===1 is false → the Birch script never fires (= user-flag bug).
    //
    // Symmetric with afterMapLoad:679-698 but without TryRunOnWarpIntoMapScript
    // (= explicit warps only). Async fire-and-forget: the OnFrame poll keeps running
    // each frame, so as soon as the scripts are loaded + OnTransition fires, the state
    // converges on its own.
    //
    // NB on OnLoad: TransitionToConnection.InitMap has already run _runOnLoadMapScriptHook
    // (= map-loader.ts:748). If Route101 had an OnLoad, it would have silently
    // no-op'd for lack of loaded scripts. Route101 has no OnLoad (= cf.
    // data/maps/Route101/scripts.inc:1-4). For the maps WITH OnLoad that we
    // cross via a connection, we accept that OnLoad does not run (= documented debt —
    // most routes have no critical OnLoad).
    const newScriptsBaseName = newHeader.mapScripts.replace(/_MapScripts$/, '');
    void loadMapScripts(newScriptsBaseName).then(() => {
      // Re-check gMapHeader (= the user did not cross another border in the meantime).
      const curHeader = (globalThis as Record<string, unknown>).gMapHeader as MapHeader;
      if (curHeader !== newHeader) {
        console.log(`[connection] scripts load done but map changed (${newHeader.id} → ${curHeader?.id}), skip OnTransition`);
        return;
      }
      console.log(`[connection] scripts loaded for ${newHeader.id}, run OnTransition`);
      RunOnTransitionMapScript();
      // 1:1 decomp: the decomp goes through ResumeMap on a connection too → ON_RESUME runs
      // (e.g. Route113_OnResume = setstepcallback STEP_CB_ASH → reaction of the ash grass when
      // walking). Without it, "the grass does not react" when entering through a border.
      RunOnResumeMapScript();
    });

    // 1:1 STRICT decomp `LoadMapFromCameraTransition` (overworld.c:796):
    //   LoadObjEventTemplatesFromHeader();
    // → loads the ObjectEventTemplates of the NEW map into gSaveBlock1Ptr->
    //   objectEventTemplates. Without it, TrySpawnObjectEvents filters on
    //   `t.mapId === currentMapId` and returns 0 templates → the NPCs of the NEW map
    //   (= Birch, Zigzagoon, Bag, etc. on Route101) are NEVER spawned.
    //
    // BUG observed: cross-border Littleroot Town → Route101, the OnFrame coord
    // event for Birch runs but setobjectxy LOCALID_ROUTE101_BIRCH fails silently
    // because no Route101 NPC is in gObjectEvents (= never spawned from missing
    // templates). Fix: load the templates BEFORE UpdateObjectEvents.
    if (newHeader.events?.objectEvents) {
      const headerTemplates = newHeader.events.objectEvents.map(t => ({
        localId: (t as { localId?: number }).localId ?? 0,
        localIdRaw: (t as { localIdRaw?: string }).localIdRaw ?? '',
        graphicsId: (t as { graphicsId?: number | string }).graphicsId ?? 0,
        graphicsIdRaw: (t as { graphicsIdRaw?: string }).graphicsIdRaw ?? '',
        kind: (t as { kind?: number }).kind ?? 0,
        x: t.x,
        y: t.y,
        elevation: (t as { elevation?: number }).elevation ?? 0,
        movementType: (t as { movementType?: number | string }).movementType ?? 0,
        movementTypeRaw: (t as { movementTypeRaw?: string }).movementTypeRaw ?? '',
        movementRangeX: (t as { movementRangeX?: number }).movementRangeX ?? 0,
        movementRangeY: (t as { movementRangeY?: number }).movementRangeY ?? 0,
        trainerType: (t as { trainerType?: number }).trainerType ?? 0,
        trainerRange_berryTreeId: (t as { trainerRange_berryTreeId?: number }).trainerRange_berryTreeId ?? 0,
        script: (t as { script?: string }).script ?? '',
        flagId: (t as { flagId?: number | string }).flagId ?? 0,
      }));
      LoadObjEventTemplatesFromHeader(newHeader.id, headerTemplates);
    }

    // ── FIX BUG "player sprite invisible for a few frames at the cross-border" (1:1) ──
    // 1:1 STRICT decomp: `UpdateObjectEventsForCameraUpdate` (so the shift of the coords
    // `UpdateObjectEventCoordsForCameraUpdate`) runs SYNCHRONOUSLY in `CameraUpdate`,
    // in the SAME FRAME as `CameraMove` (which shifts `gSaveBlock1Ptr.pos` by the connection delta).
    // Our port deferred the WHOLE block to async (gated by `preloadNpcGraphicsForMap`) → on
    // a NON-CACHED map, the shift of the player's `currentCoords` arrived ~2 frames after the
    // shift of `pos` → desync (cx ≠ px+MAP_OFFSET) → the "out-of-view" player was hidden (sprite
    // .invisible) until the async ran ("disappears for a few frames before repositioning").
    // This desync was previously masked by `SyncPlayerObjectEvent` (removed at
    // step 1b-iii as redundant in normal walking, but not at the cross-border). Fix: do the
    // coords shift SYNCHRONOUSLY here (the player does not need graphics), and leave ONLY the
    // NPC spawn (which needs the PNGs) async. We set `gCamera.active = false` after the shift
    // so that the async `UpdateObjectEventsForCameraUpdate` skips its re-shift (guard
    // `if (!gCamera.active) return` — the only reader of this flag) → no double shift.
    UpdateObjectEventCoordsForCameraUpdate();  // shift player currentCoords + NPCs SYNCHRONOUSLY (1:1)
    gCamera.active = false;                    // prevents the re-shift in the async block below
    UpdateObjectEvents(this.rt);               // resync slot.invisible→sprite + positions, same frame

    // 1:1 decomp NPC orchestrator post-cross.
    // J — BUG FIX (2026-05-26): sync preload BEFORE spawn. Before: `void preloadNpcGraphicsForMap`
    // (= fire-and-forget async) + `UpdateObjectEventsForCameraUpdate` immediate → TrySpawn
    // called `_npcPngCache.get(pngPath)` which returned undefined (= preload not finished) →
    // spawn silently skipped → cross-map NPCs invisible (= e.g. ZIGZAGOON_1 missing on
    // Route101 while PROF_BIRCH appears because its PNG is already cached from Littleroot Town).
    // Fix: await the preload then spawn in the .then() callback. The rest of handleConnection
    // (BGM, popup, etc.) continues immediately — independent of the spawn timing. The coords shift
    // above has already run SYNCHRONOUSLY (gCamera.active=false → UpdateObjectEventsForCameraUpdate
    // does not re-shift, it only does TrySpawnObjectEvents + RemoveObjectEventsOutsideView).
    void preloadNpcGraphicsForMap(newHeader).then(() => {
      // Re-check gMapHeader (= the user did not cross another border in the meantime).
      const curHeader = (globalThis as Record<string, unknown>).gMapHeader as MapHeader | undefined;
      if (curHeader !== newHeader) return;
      UpdateObjectEventsForCameraUpdate(this.rt, pending.deltaX, pending.deltaY);
      UpdateObjectEvents(this.rt);
    });

    // 1:1 decomp `LoadMapFromCameraTransition` (overworld.c:788-794):
    //   SetWarpDestination(mapGroup, mapNum, WARP_ID_NONE, -1, -1);
    //   if (gMapHeader.regionMapSectionId != MAPSEC_BATTLE_FRONTIER)
    //       TransitionMapMusic();
    //   ApplyCurrentWarp();
    // At the time of the decomp check, gMapHeader = the OLD map (LoadCurrentMapData
    // comes later); ours gMapHeader is already the new one → we read the old
    // header via location (not yet ApplyCurrentWarp). The 2 BF Outside
    // West/East maps are anyway both MAPSEC_BATTLE_FRONTIER.
    // TransitionMapMusic: fade-out + deferred play if the music of the new
    // map (= GetWarpDestinationMusic on sWarpDestination) differs (guards
    // ABNORMAL_WEATHER/underwater/surf/bike).
    SetWarpDestinationFromMapName(newHeader.id, -1, -1, -1);
    const oldHeaderForMusic = Overworld_GetMapHeaderByGroupAndId(
      gSaveBlock1Ptr.location.mapGroup, gSaveBlock1Ptr.location.mapNum,
    ) as { regionMapSectionId?: string | number };
    if (oldHeaderForMusic?.regionMapSectionId !== 'MAPSEC_BATTLE_FRONTIER')
      TransitionMapMusic();
    ApplyCurrentWarp();

    // 1:1 decomp `ShowMapNamePopup()` (overworld.c:822-824, end of LoadMapFromCameraTransition).
    // Skipped if same mapsec (= e.g. cross-border to the same region). Internally the
    // condition is checked via _sLastMapSectionId tracking.
    if (newHeader.showMapName) {
      ShowMapNamePopup();
    }

    // Status text.
    this.statusText?.setText(`${newHeader.id} ${newHeader.mapLayout.width}x${newHeader.mapLayout.height}`);

    clearPendingConnection();
    void connection;
  }

  /** Wait until the movement queue of the player (= LOCALID_PLAYER) is finished.
   *  1:1 decomp pattern: `ObjectEventClearHeldMovementIfFinished` polled in case
   *  2 of `Task_ExitDoor` / `Task_ExitNonAnimDoor` (field_screen_effect.c:343 +
   *  391): `IsPlayerStandingStill()` = check ObjectEventCheckHeldMovementStatus
   *  == 0x10 (= heldMovementFinished).
   *
   *  Ours: `isMovementDone('LOCALID_PLAYER')` returns true when the
   *  applyMovement queue is finished (= all the actions consumed). */
  private waitForPlayerMovementDone(): Promise<void> {
    return new Promise((resolve) => {
      const check = (): void => {
        if (isMovementDone('LOCALID_PLAYER')) {
          resolve();
        } else {
          setTimeout(check, 17);
        }
      };
      check();
    });
  }

  /** [M3-C3.2c] Waits for the end of a forced movement (door warp). 1:1 decomp: the scene
   *  sets gPlayerAvatar.forceMovement = DIR_X, PlayerStep (locked) executes the held
   *  WALK_NORMAL and resets forceMovement = DIR_NONE at the step end. Polls ~17ms (1 frame). */
  private waitForForceMovementDone(): Promise<void> {
    return new Promise((resolve) => {
      const check = (): void => {
        if (gPlayerAvatar.forceMovement === DIR_NONE) {
          resolve();
        } else {
          setTimeout(check, 17);
        }
      };
      check();
    });
  }

  /** Async wait until the palette fade has finished. Polls via setTimeout
   *  ~17ms (= 1 GBA frame). Simpler than creating a decomp task for the MVP. */
  private waitForFadeComplete(): Promise<void> {
    return new Promise((resolve) => {
      const check = (): void => {
        if (!this.rt.gPaletteFade.active) {
          resolve();
        } else {
          setTimeout(check, 17);
        }
      };
      check();
    });
  }
}
