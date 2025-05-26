// PARTIAL 1:1 mirror of `src/overworld.c` (pokeemerald) — map music functions +
// bike gating. Created "on the way" for the bike subsystem (bike.ts) which calls them.
//
// Map music: the full RESOLUTION chain ported 2026-07-02 (bug 4 evolution) —
// GetLocationMusic/GetCurrLocationDefaultMusic/Overworld_PlaySpecialMapMusic/
// TransitionMapMusic (overworld.c:1010-1205). The STATE (sCurrentMapMusic +
// MapMusicMain ticked each frame) lives in the home src/sound.ts (sound.c). The m4a
// sound engine itself stays exempt ([[hardware-non-1to1-exemptions]]).

import { SetGpuReg } from './gpu_regs';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import {
  gMapHeader, getCachedMapHeader, SetGMapHeader,
  InitBattlePyramidMap, InitTrainerHillMap, InitMapFromSavedGame,
  MAP_OFFSET, MapGridGetMetatileBehaviorAt,
  type MapConnection, type WarpEvent, type MapHeader,
} from './fieldmap';
// MetatileBehavior_IsSurfableWaterOrUnderwater: LEAF predicate (metatile_behavior.ts, no edge
// to overworld → no cycle, verified). Read by GetAdjustedInitialTransitionFlags (FIX 2).
import { MetatileBehavior_IsSurfableWaterOrUnderwater } from './metatile_behavior';
import {
  getRuntime, LoadOam, gMain, ResetTasks, ResetPaletteFade, FillPalBufferBlack,
  WININ_WIN0_BG_ALL, WININ_WIN0_OBJ, WININ_WIN1_BG_ALL, WININ_WIN1_OBJ,
  WINOUT_WIN01_BG0, WINOUT_WINOBJ_BG0, BLDALPHA_BLEND,
} from '../harness/runtime/decomp-globals';
import {
  REG_OFFSET_DISPCNT, REG_OFFSET_MOSAIC, REG_OFFSET_WININ, REG_OFFSET_WINOUT,
  REG_OFFSET_WIN0H, REG_OFFSET_WIN0V, REG_OFFSET_WIN1H, REG_OFFSET_WIN1V,
  REG_OFFSET_BLDCNT, REG_OFFSET_BLDALPHA,
  BLDCNT_TGT2_BG0, BLDCNT_TGT2_BG1, BLDCNT_TGT2_BG2, BLDCNT_TGT2_BG3,
  BLDCNT_TGT2_OBJ, BLDCNT_EFFECT_BLEND,
} from '../harness/runtime/decomp-runtime';

import {
  DISPCNT_OBJ_ON, DISPCNT_WIN0_ON, DISPCNT_WIN1_ON,
  DISPCNT_OBJ_1D_MAP, DISPCNT_HBLANK_INTERVAL,
  DISPCNT_BG0_ON, DISPCNT_BG1_ON, DISPCNT_BG2_ON, DISPCNT_BG3_ON,
} from '../include/gba/io_reg';
import {
  ShowBg, ChangeBgX, ChangeBgY, ScheduleBgCopyTilemapToVram,
  ClearScheduledBgCopiesToVram, ResetTempTileDataBuffers, SetBgMode,
} from './window';
import { ScanlineEffect_Stop } from './scanline_effect';
import { ResetOamRange, ResetSpriteData } from './sprite';
import { InitFieldMessageBox } from './field_message_box';
import { FreeAllOverworldWindowBuffers, InitStandardTextBoxWindows } from './menu';
import { FadeScreen, FADE_FROM_BLACK } from './field_weather';
import {
  MUS_DUMMY, MUS_NONE, MUS_ABNORMAL_WEATHER, MUS_ENCOUNTER_MAGMA, MUS_MT_CHIMNEY,
  MUS_DESERT, MUS_ROUTE118, MUS_ROUTE110, MUS_ROUTE119, MUS_UNDERWATER, MUS_SURF,
} from '../include/constants/songs';
import * as SongsTable from '../include/constants/songs';
import {
  PlayNewMapMusic, GetCurrentMapMusic, FadeOutAndPlayNewMapMusic,
  FadeOutAndFadeInNewMapMusic, ResetMapMusic, FadeOutMapMusic,
  IsNotWaitingForBGMStop, StopMapMusic,
} from './sound';
import {
  MAP_TYPE_NONE, MAP_TYPE_INDOOR, MAP_TYPE_SECRET_BASE, MAP_TYPE_UNDERGROUND, MAP_TYPE_UNKNOWN,
  MAP_TYPE_TOWN, MAP_TYPE_CITY, MAP_TYPE_ROUTE, MAP_TYPE_UNDERWATER, MAP_TYPE_OCEAN_ROUTE,
} from '../include/constants/map_types';
import { MAP_CONSTANTS } from '../include/constants/map_groups';
import { GetSavedWeather } from './field_weather_effect';
import { WEATHER_SANDSTORM } from '../include/constants/weather';
import { FlagGet, FlagClear, VarGet, VarSet } from './engine/script/script-vars';
import { GetHealLocationByName } from './heal_location';
import { GetMoney, SetMoney } from './money';
import { HealPlayerParty } from './script_pokemon_util';
// Warp block (unification batch 16, former engine/field/warp-system.ts): leaf include/* modules
// for the header constants; GetPlayerFacingDirection = hoisted function (benign
// overworld ↔ field_player_avatar cycle); WarpKind = TYPE-only import (erased at compile →
// no runtime edge overworld → field_control_avatar).
import { CONNECTION_DIVE, CONNECTION_EMERGE, OBJECT_EVENT_TEMPLATES_COUNT } from '../include/constants/global';
import { DIR_NORTH, DIR_SOUTH, DIR_EAST, DIR_WEST } from '../include/global.fieldmap';
import {
  MetatileBehavior_IsDeepSouthWarp, MetatileBehavior_IsNonAnimDoor, MetatileBehavior_IsDoor,
  MetatileBehavior_IsSouthArrowWarp, MetatileBehavior_IsNorthArrowWarp,
  MetatileBehavior_IsWestArrowWarp, MetatileBehavior_IsEastArrowWarp, MetatileBehavior_IsLadder,
} from './metatile_behavior';
import { GetPlayerFacingDirection } from './field_player_avatar';
// ANTI-TDZ: PLAYER_AVATAR_FLAG_ON_FOOT from its 1:1 home (include/global.fieldmap.ts,
// LEAF module) — importing it via field_player_avatar (in an ESM cycle with this module) left
// the binding in TDZ when overworld was evaluated first → sInitialPlayerAvatarState:1397
// crashed the WHOLE boot (ReferenceError before any rendering).
import { PLAYER_AVATAR_FLAG_ON_FOOT } from '../include/global.fieldmap';
import type { WarpKind } from './field_control_avatar';
// Historical host shim `ReturnToFieldFromBattleOrMenu` (ex-TestOverworldScene):
// ScriptContext_* (script.ts) and TrySpawnTallGrassOnReturnToField (field_effect_helpers.ts)
// are ALREADY in overworld's static eval graph (script via field_player_avatar above;
// field_effect_helpers via field_weather_effect) → direct import AFTER them = no eval
// reordering (anti-TDZ, verified find-import-cycle.cjs).
import { ScriptContext_Snapshot, ScriptContext_Restore } from './script';
import { TrySpawnTallGrassOnReturnToField } from './field_effect_helpers';
import { GetOverworldHost, SetReturnToFieldFn, GetMainCB2Fn } from './engine/overworld-host';
import { setFieldCameraSuspended } from './field_camera';

// ─── Dependencies of the CB2_NewGame / CB2_ContinueSavedGame bodies: LAZY (anti-TDZ) ──
// overworld.ts is evaluated VERY EARLY at boot. Importing these ~15 UI-connected modules
// STATICALLY (field_specials→party_menu→item_menu, load_save, tv, event_object_
// movement…) reorders the ESM evaluation and BLOWS UP the latent item_menu↔text cycle
// (`FONT_NARROW before initialization`, item_menu.ts top-level) — a documented TDZ
// bomb ([[find-import-cycle]]: "a new early import edge = reorders the
// evaluation"). These fns are only called at the CALL-TIME of the CB2 bodies (New Game /
// Continue, well after boot) → LAZY resolution via dynamic `import()`
// (separate chunks, no evaluation edge), preloaded by `primeFieldInitDeps()` which the
// harness `await`s before running the bodies. NB: sound/fieldmap/field_player_avatar
// are ALREADY statically imported above (StopMapMusic, InitMapFromSavedGame,
// InitBattlePyramidMap, InitTrainerHillMap, SetGMapHeader, PLAYER_AVATAR_FLAG_ON_FOOT)
// → no new edge, kept as direct imports.
let _fieldInitDeps: {
  safari: typeof import('./safari_zone');
  newGame: typeof import('./new_game');
  playTime: typeof import('./play_time');
  script: typeof import('./script');
  trainerHill: typeof import('./trainer_hill');
  battlePyramid: typeof import('./battle_pyramid');
  eom: typeof import('./event_object_movement');
  clock: typeof import('./clock');
  matchCall: typeof import('./match_call');
  loadSave: typeof import('./load_save');
  tv: typeof import('./tv');
  frontier: typeof import('./frontier_util');
  mapPopup: typeof import('./map_name_popup');
  fieldSpecials: typeof import('./field_specials');
  save: typeof import('./save');
} | null = null;

/** Preloads (call-time, separate chunks) the module deps of the CB2 field-init bodies.
 *  To be `await`ed by the harness BEFORE calling CB2_NewGame / CB2_ContinueSavedGame.
 *  Idempotent. Anti-TDZ: see the note above. */
export async function primeFieldInitDeps(): Promise<void> {
  if (_fieldInitDeps) return;
  const [
    safari, newGame, playTime, script, trainerHill, battlePyramid, eom, clock,
    matchCall, loadSave, tv, frontier, mapPopup, fieldSpecials, save,
  ] = await Promise.all([
    import('./safari_zone'), import('./new_game'), import('./play_time'), import('./script'),
    import('./trainer_hill'), import('./battle_pyramid'), import('./event_object_movement'),
    import('./clock'), import('./match_call'), import('./load_save'), import('./tv'),
    import('./frontier_util'), import('./map_name_popup'), import('./field_specials'), import('./save'),
  ]);
  _fieldInitDeps = {
    safari, newGame, playTime, script, trainerHill, battlePyramid, eom, clock,
    matchCall, loadSave, tv, frontier, mapPopup, fieldSpecials, save,
  };
}

function fieldInitDeps(): NonNullable<typeof _fieldInitDeps> {
  if (!_fieldInitDeps) {
    throw new Error('[overworld] primeFieldInitDeps() must be awaited BEFORE CB2_NewGame/'
      + 'CB2_ContinueSavedGame (harness bootOverworld)');
  }
  return _fieldInitDeps;
}

/** 1:1 decomp `enum { BG_COORD_SET, BG_COORD_ADD }` (bg.h:26) → BG_COORD_SET = 0.
 *  Local const (no bg.h enum ported on the value side). */
const BG_COORD_SET = 0;

/** 1:1 decomp `gMaxFlashLevel = ARRAY_COUNT(sFlashLevelToRadius) - 1 = 8`. Local
 *  const (a static import of script-opcodes-screen-fx would close an ESM cycle → TDZ). */
const gMaxFlashLevel = 8;

// ─── Map header lookup (1:1 decomp `src/overworld.c:579`) ─────────────────────
//
// Decoupled from the bridge (1:1 home = overworld.c). Our map data is async (fetch
// JSON) whereas the decomp fn is sync (`return gMapGroups[mapGroup][mapNum];`).
// Port: (1) registry `defineMapHeaderEntry` (legacy, empty to date), then
// (2) SYNC cache of fieldmap.ts (`getCachedMapHeader`, populated by loadMapHeader:
// boot + connection prefetch + preloading the dest header before a warp) via the
// MAP_CONSTANTS reverse index (group, num) → 'MAP_*'. Otherwise a
// structurally empty header to avoid the crash.
const _mapHeaderRegistry = new Map<string, any>();
export function defineMapHeaderEntry(key: string, header: any): void {
  _mapHeaderRegistry.set(key, header);
}
/** Reverse index (group<<8|num) → 'MAP_*' name, built lazily from MAP_CONSTANTS
 *  (map_groups.ts, generated 1:1 from map_groups.json). */
let _mapNameByPacked: Map<number, string> | null = null;
function _mapNameByGroupAndNum(mapGroup: number, mapNum: number): string | undefined {
  if (!_mapNameByPacked) {
    _mapNameByPacked = new Map<number, string>();
    for (const [name, packed] of Object.entries(MAP_CONSTANTS))
      _mapNameByPacked.set(packed, name);
  }
  return _mapNameByPacked.get(((mapGroup & 0xFF) << 8) | (mapNum & 0xFF));
}
/** 1:1 decomp `src/overworld.c:579 Overworld_GetMapHeaderByGroupAndId(group, num)`:
 *    return gMapGroups[mapGroup][mapNum]; */
export function Overworld_GetMapHeaderByGroupAndId(mapGroup: number, mapNum: number): any {
  const key = `${mapGroup}.${mapNum}`;
  const header = _mapHeaderRegistry.get(key);
  if (header) return header;
  // gMapGroups in ROM = sync read; port equivalent = fieldmap cache.
  const name = _mapNameByGroupAndNum(mapGroup, mapNum);
  if (name) {
    const cached = getCachedMapHeader(name);
    if (cached) return cached;
  }
  // Fallback: structurally empty header (.music/.mapType/.battleType fields = 0/undef).
  return {
    mapLayoutId: 0,
    events: { objectEventCount: 0, warpCount: 0, coordEventCount: 0, bgEventCount: 0,
              objectEvents: [], warps: [], coordEvents: [], bgEvents: [] },
    mapScripts: [],
    connections: { count: 0, connections: [] },
    music: 0,
    mapLayoutId16: 0,
    regionMapSectionId: 0,
    cave: 0,
    weather: 0,
    mapType: 0,
    bikingAllowed: 0,
    allowEscaping: 0,
    allowRunning: 0,
    showMapName: 0,
    battleType: 0,
  };
}

/** 1:1 STRICT decomp `Overworld_MapTypeAllowsTeleportAndFly(u8 mapType)` (overworld.c:1366):
 *    return (mapType == ROUTE || TOWN || OCEAN_ROUTE || CITY).
 *  `mapType` = STRING in the port (= json.map_type, e.g. "MAP_TYPE_TOWN"). */
export function Overworld_MapTypeAllowsTeleportAndFly(mapType: string | number | undefined): boolean {
  return mapType === 'MAP_TYPE_ROUTE'
      || mapType === 'MAP_TYPE_TOWN'
      || mapType === 'MAP_TYPE_OCEAN_ROUTE'
      || mapType === 'MAP_TYPE_CITY';
}

/** 1:1 decomp `bool8 IsMapTypeIndoors(u8 mapType)` (overworld.c:1377-1384):
 *    if (mapType == MAP_TYPE_INDOOR || mapType == MAP_TYPE_SECRET_BASE) return TRUE;
 *  `mapType` = STRING in the port's JSON headers (e.g. 'MAP_TYPE_INDOOR');
 *  also accepts the numeric form (legacy registry). */
export function IsMapTypeIndoors(mapType: string | number | undefined): boolean {
  if (mapType === 'MAP_TYPE_INDOOR'
   || mapType === 'MAP_TYPE_SECRET_BASE'
   || mapType === MAP_TYPE_INDOOR
   || mapType === MAP_TYPE_SECRET_BASE)
    return true;
  else
    return false;
}

/** 1:1 STRICT decomp `Overworld_ResetStateAfterTeleport(void)` (overworld.c: upper part):
 *    ResetInitialPlayerAvatarState();
 *    FlagClear(FLAG_SYS_CYCLING_ROAD/CRUISE_MODE/SAFARI_MODE/USE_STRENGTH/USE_FLASH);
 *    RunScriptImmediately(EventScript_ResetMrBriney);
 *  Port: the FlagClear calls (transient map state). `ResetInitialPlayerAvatarState`
 *  (avatar re-spawn) + `RunScriptImmediately(EventScript_ResetMrBriney)` (reset of the
 *  Mr. Brine boat NPC) = minor debt (not ported here). */
export function Overworld_ResetStateAfterTeleport(): void {
  FlagClear('FLAG_SYS_CYCLING_ROAD');
  FlagClear('FLAG_SYS_CRUISE_MODE');
  FlagClear('FLAG_SYS_SAFARI_MODE');
  FlagClear('FLAG_SYS_USE_STRENGTH');
  FlagClear('FLAG_SYS_USE_FLASH');
}

/** 1:1 STRICT decomp `Overworld_ResetStateAfterFly(void)` (overworld.c:370-378):
 *    ResetInitialPlayerAvatarState();   // minor debt (avatar re-spawn), see siblings
 *    FlagClear(FLAG_SYS_CYCLING_ROAD/CRUISE_MODE/SAFARI_MODE/USE_STRENGTH/USE_FLASH);
 *  Called by Task_UseFly (field_effect_helpers) before the fly warp. */
export function Overworld_ResetStateAfterFly(): void {
  FlagClear('FLAG_SYS_CYCLING_ROAD');
  FlagClear('FLAG_SYS_CRUISE_MODE');
  FlagClear('FLAG_SYS_SAFARI_MODE');
  FlagClear('FLAG_SYS_USE_STRENGTH');
  FlagClear('FLAG_SYS_USE_FLASH');
}

/** 1:1 STRICT decomp `Overworld_ResetStateAfterDigEscRope(void)` (overworld.c):
 *    ResetInitialPlayerAvatarState();   // minor debt (avatar re-spawn)
 *    FlagClear(FLAG_SYS_CYCLING_ROAD/CRUISE_MODE/SAFARI_MODE/USE_STRENGTH/USE_FLASH);
 *  (= identical to ResetStateAfterTeleport without the RunScriptImmediately(ResetMrBriney).) */
export function Overworld_ResetStateAfterDigEscRope(): void {
  FlagClear('FLAG_SYS_CYCLING_ROAD');
  FlagClear('FLAG_SYS_CRUISE_MODE');
  FlagClear('FLAG_SYS_SAFARI_MODE');
  FlagClear('FLAG_SYS_USE_STRENGTH');
  FlagClear('FLAG_SYS_USE_FLASH');
}

/** 1:1 STRICT decomp `Overworld_ResetStateAfterWhiteOut(void)` (overworld.c:399):
 *    ResetInitialPlayerAvatarState();   // minor debt (avatar re-spawn, same as Teleport/DigEscRope)
 *    FlagClear(FLAG_SYS_CYCLING_ROAD/CRUISE_MODE/SAFARI_MODE/USE_STRENGTH/USE_FLASH);
 *    if (VarGet(VAR_SHOULD_END_ABNORMAL_WEATHER) == 1) {
 *        VarSet(VAR_SHOULD_END_ABNORMAL_WEATHER, 0);
 *        VarSet(VAR_ABNORMAL_WEATHER_LOCATION, ABNORMAL_WEATHER_NONE);  // = 0
 *    }
 *  Called by DoWhiteOut (overworld.c:363) after HealPlayerParty, BEFORE the respawn warp:
 *  puts the avatar back on foot + cuts surf/strength/flash/bike (otherwise we would reappear surfing). */
export function Overworld_ResetStateAfterWhiteOut(): void {
  FlagClear('FLAG_SYS_CYCLING_ROAD');
  FlagClear('FLAG_SYS_CRUISE_MODE');
  FlagClear('FLAG_SYS_SAFARI_MODE');
  FlagClear('FLAG_SYS_USE_STRENGTH');
  FlagClear('FLAG_SYS_USE_FLASH');
  // End of the abnormal weather (Kyogre/Groudon) if the step counter has saturated.
  if (VarGet('VAR_SHOULD_END_ABNORMAL_WEATHER') === 1) {
    VarSet('VAR_SHOULD_END_ABNORMAL_WEATHER', 0);
    VarSet('VAR_ABNORMAL_WEATHER_LOCATION', 0);  // ABNORMAL_WEATHER_NONE
  }
}

/** 1:1 decomp `SetContinueGameWarp(s8 mapGroup, s8 mapNum, s8 warpId, s8 x, s8 y)`
 *  (overworld.c:723) = SetWarpData(&sb1->continueGameWarp, …). Name-based
 *  adaptation: mapGroup/mapNum → map name + bridge `__continueGameWarpMapId`
 *  (same pattern as dynamicWarp/__dynamicWarpMapId, see load_save.ts). */
export function SetContinueGameWarp(mapName: string, warpId: number, x: number, y: number): void {
  const b1 = gSaveBlock1Ptr as {
    continueGameWarp?: { mapGroup: number; mapNum: number; warpId: number; x: number; y: number };
    __continueGameWarpMapId?: string;
  };
  b1.continueGameWarp = { mapGroup: -1, mapNum: -1, warpId, x, y };
  b1.__continueGameWarpMapId = mapName;
}

/** 1:1 decomp `SetContinueGameWarpToHealLocation(u8 healLocationId)` (overworld.c:728):
 *  resolves the heal location → continueGameWarp (WARP_ID_NONE = -1). Name-based. */
export function SetContinueGameWarpToHealLocation(healLocationId: string): void {
  const healLocation = GetHealLocationByName(healLocationId);
  if (healLocation) SetContinueGameWarp(healLocation.map, -1, healLocation.x, healLocation.y);
}

/** 1:1 decomp `DoWhiteOut(void)` (overworld.c:358-366):
 *  ```c
 *  RunScriptImmediately(EventScript_WhiteOut);      // reset Elite Four + Mr Briney
 *  SetMoney(&gSaveBlock1Ptr->money, GetMoney(...) / 2);
 *  HealPlayerParty();
 *  Overworld_ResetStateAfterWhiteOut();
 *  SetWarpDestinationToLastHealLocation();
 *  WarpIntoMap();
 *  ```
 *  ADAPTATIONS: the warp = pending warp name-based via respawnLocation (same mechanism
 *  as the battle whiteout, battle-decomp-loop.ts); RunScriptImmediately via a dynamic
 *  import (anti-cycle script ↔ overworld); setPendingWarp = LOCAL since batch 16
 *  unification (former warp-system dissolved here). */
export function DoWhiteOut(): void {
  void import('./script').then((m) => {
    try { m.RunScriptImmediately('EventScript_WhiteOut'); } catch (e) { console.warn('[DoWhiteOut] EventScript_WhiteOut failed', e); }
  });
  SetMoney(Math.floor(GetMoney() / 2));
  HealPlayerParty();
  Overworld_ResetStateAfterWhiteOut();
  const respawn = (gSaveBlock1Ptr as { respawnLocation?: string }).respawnLocation;
  const heal = GetHealLocationByName(respawn);
  if (heal) {
    setPendingWarp({ destMap: heal.map, x: heal.x, y: heal.y, elevation: 0, warpId: -1 }, 'step');
    console.log(`[DoWhiteOut] respawn warp → ${heal.map} (${heal.x},${heal.y})`);
  } else {
    console.warn('[DoWhiteOut] respawnLocation not resolved:', respawn);
  }
}

/** 1:1 STRICT decomp `SetDefaultFlashLevel(void)` (overworld.c:970):
 *    if (!gMapHeader.cave)            gSaveBlock1Ptr->flashLevel = 0;          // full light
 *    else if (FlagGet(FLAG_SYS_USE_FLASH)) gSaveBlock1Ptr->flashLevel = 1;    // large circle (Flash used)
 *    else                            gSaveBlock1Ptr->flashLevel = gMaxFlashLevel - 1;  // = 7 (small circle, dark cave)
 *  Called on map load (overworld.c:805, just before RunOnTransitionMapScript) →
 *  a cave (cave = json.requires_flash) without the Flash HM shows in dimness.
 *  `SetFlashLevel` sets `gSaveBlock1Ptr->flashLevel` — read by `GetFlashLevel()` and
 *  `InitCurrentFlashLevelScanlineEffect` (arms the per-scanline WIN0 window of the flash). */
export function SetDefaultFlashLevel(): void {
  let level: number;
  if (!gMapHeader || !gMapHeader.cave) level = 0;
  else if (FlagGet('FLAG_SYS_USE_FLASH')) level = 1;
  else level = gMaxFlashLevel - 1;  // = 7
  // SetFlashLevel via globalThis (anti-cycle ESM) — sets gSaveBlock1Ptr->flashLevel.
  const setFlash = (globalThis as Record<string, unknown>).__SetFlashLevel as ((l: number) => void) | undefined;
  setFlash?.(level);
}

/** 1:1 decomp `Overworld_SetSavedMusic` (overworld.c:1160):
 *    gSaveBlock1Ptr->savedMusic = songNum; */
export function Overworld_SetSavedMusic(songNum: number): void {
  gSaveBlock1Ptr.savedMusic = songNum;
}

/** 1:1 decomp `Overworld_ClearSavedMusic` (overworld.c:1165):
 *    gSaveBlock1Ptr->savedMusic = MUS_DUMMY; */
export function Overworld_ClearSavedMusic(): void {
  gSaveBlock1Ptr.savedMusic = MUS_DUMMY;
}

// ─── sWarpDestination + warp chain (1:1 overworld.c:194 + 540-641) ──────────

/** 1:1 decomp `EWRAM_DATA static struct WarpData sWarpDestination = {0};`
 *  (overworld.c:194) — destination of the next warp. Set by
 *  `SetWarpDestination*` (sites: executeWarp harness = SetupWarp/Do*Warp,
 *  SetDiveWarp below, handleConnectionTransition =
 *  LoadMapFromCameraTransition:788); consumed by GetWarpDestinationMusic,
 *  GetDestinationWarpMapHeader/GetMapMusicFadeoutSpeed, TryFadeOutOldMapMusic
 *  and ApplyCurrentWarp. */
const sWarpDestination: WarpData = { mapGroup: 0, mapNum: 0, warpId: 0, x: 0, y: 0 };

/** 1:1 decomp `static void SetWarpData(struct WarpData *warp, s8 mapGroup,
 *  s8 mapNum, s8 warpId, s8 x, s8 y)` (overworld.c:554-561). */
function SetWarpData(warp: WarpData, mapGroup: number, mapNum: number, warpId: number, x: number, y: number): void {
  warp.mapGroup = mapGroup;
  warp.mapNum = mapNum;
  warp.warpId = warpId;
  warp.x = x;
  warp.y = y;
}

/** 1:1 decomp `void SetWarpDestination(s8 mapGroup, s8 mapNum, s8 warpId, s8 x, s8 y)`
 *  (overworld.c:633-636): SetWarpData(&sWarpDestination, …). */
export function SetWarpDestination(mapGroup: number, mapNum: number, warpId: number, x: number, y: number): void {
  SetWarpData(sWarpDestination, mapGroup, mapNum, warpId, x, y);
}

/** ADAPTATION port (name-based warp model): resolves 'MAP_*' → (group, num) via
 *  MAP_CONSTANTS then SetWarpDestination 1:1. Consumed by the decomp call sites
 *  which, in our port, carry the map NAME (executeWarp, SetDiveWarp
 *  below, handleConnectionTransition). Unknown map → (-1, -1)
 *  (≈ MAP_UNDEFINED): GetLocationMusic will fall back to the empty header (music 0). */
export function SetWarpDestinationFromMapName(mapName: string, warpId: number, x: number, y: number): void {
  const packed = MAP_CONSTANTS[mapName];
  if (packed === undefined) {
    console.warn(`[overworld] SetWarpDestinationFromMapName: unknown map '${mapName}'`);
    SetWarpDestination(-1, -1, warpId, x, y);
    return;
  }
  SetWarpDestination(packed >> 8, packed & 0xFF, warpId, x, y);
}

/** ADAPTATION port (by-value model of the pending warp, see setPendingWarp below):
 *  reads `sWarpDestination` for the field_effect homes — Task_UseFly translates the
 *  decomp's `WarpIntoMap(); SetMainCallback2(CB2_LoadMap)` into setPendingWarp(kind 'fly').
 *  Also resolves the map NAME (destMap) from (group, num) via the fieldmap cache. */
export function getWarpDestination(): { destMap: string | null; x: number; y: number; warpId: number } {
  return {
    destMap: _mapNameByGroupAndNum(sWarpDestination.mapGroup, sWarpDestination.mapNum) ?? null,
    x: sWarpDestination.x,
    y: sWarpDestination.y,
    warpId: sWarpDestination.warpId,
  };
}

/** 1:1 decomp `struct MapHeader const *const GetDestinationWarpMapHeader(void)`
 *  (overworld.c:584-587). */
export function GetDestinationWarpMapHeader(): any {
  return Overworld_GetMapHeaderByGroupAndId(sWarpDestination.mapGroup, sWarpDestination.mapNum);
}

/** Map type of the destination of the next warp (= `GetDestinationWarpMapHeader()->mapType`
 *  of the decomp, resolved to a numeric enum). Exposed for the WHITE/BLACK fade choice 1:1
 *  `WarpFadeOutScreen` (field_screen_effect.c:100) — the scene passes it to `GetMapPairFadeToType`
 *  (fldeff_flash.ts) without importing overworld↔fldeff_flash (static cycle via
 *  field_effect_helpers). */
export function GetDestinationWarpMapType(): number {
  return GetMapTypeByGroupAndId(sWarpDestination.mapGroup, sWarpDestination.mapNum);
}

/** 1:1 decomp `void ApplyCurrentWarp(void)` (overworld.c:540-546):
 *    gLastUsedWarp = gSaveBlock1Ptr->location;
 *    gSaveBlock1Ptr->location = sWarpDestination;
 *    sFixedDiveWarp = sDummyWarpData;
 *    sFixedHoleWarp = sDummyWarpData;
 *  `gLastUsedWarp` now lives here (unification batch 16 — the former bridge
 *  `globalThis.__setLastUsedWarp` anti-cycle warp-system↔overworld is dissolved).
 *  `sFixedDiveWarp`/`sFixedHoleWarp`: statics not ported (fixed dive/hole debt
 *  documented on SetDiveWarp below) → the 2 clears are moot. */
export function ApplyCurrentWarp(): void {
  setLastUsedWarp(gSaveBlock1Ptr.location as WarpData);
  gSaveBlock1Ptr.location = { ...sWarpDestination };
}

/** 1:1 decomp `EWRAM_DATA static u8 sLastMapSectionId`. Written by LoadCurrentMapData
 *  (regionMapSectionId of the old map, for the map name popup transition).
 *  Our `regionMapSectionId` is a string → static string. */
let sLastMapSectionId: string | number = 0;

/** 1:1 decomp `static void ClearDiveAndHoleWarps(void)` (overworld.c:548-552):
 *    sFixedDiveWarp = sDummyWarpData; sFixedHoleWarp = sDummyWarpData;
 *  `sFixedDiveWarp`/`sFixedHoleWarp` = statics NOT ported (fixed dive/hole debt
 *  already documented on ApplyCurrentWarp/SetDiveWarp) → 1:1 no-op. */
function ClearDiveAndHoleWarps(): void {
  // sFixedDiveWarp = sDummyWarpData; sFixedHoleWarp = sDummyWarpData; (statics not ported)
}

/** 1:1 decomp `static void LoadCurrentMapData(void)` (overworld.c:589-595):
 *    sLastMapSectionId = gMapHeader.regionMapSectionId;
 *    gMapHeader = *Overworld_GetMapHeaderByGroupAndId(location.mapGroup, location.mapNum);
 *    gSaveBlock1Ptr->mapLayoutId = gMapHeader.mapLayoutId;
 *    gMapHeader.mapLayout = GetMapLayout();
 *
 *  ROM→fetch ADAPTATION: header served by the map-loader cache
 *  (`Overworld_GetMapHeaderByGroupAndId` = sync cache, see overworld.ts:130),
 *  preloaded by the harness BEFORE the body is called (see executeWarp). NEVER a fetch here.
 *  - `gSaveBlock1Ptr->mapLayoutId = gMapHeader.mapLayoutId`: vestigial in the port
 *    (saveblock mapLayoutId = number, header = string 'LAYOUT_*'; the port does not port
 *    `gMapLayouts` — the layout is resolved at fetch time and lives in `header.mapLayout`).
 *  - `gMapHeader.mapLayout = GetMapLayout()`: no-op (the cached header already carries
 *    its `.mapLayout`, populated from the JSON at load). */
function LoadCurrentMapData(): void {
  if (gMapHeader) sLastMapSectionId = gMapHeader.regionMapSectionId;
  SetGMapHeader(Overworld_GetMapHeaderByGroupAndId(
    gSaveBlock1Ptr.location.mapGroup, gSaveBlock1Ptr.location.mapNum));
}

/** 1:1 decomp `static void LoadSaveblockMapHeader(void)` (overworld.c:597-601):
 *    gMapHeader = *Overworld_GetMapHeaderByGroupAndId(location.mapGroup, location.mapNum);
 *    gMapHeader.mapLayout = GetMapLayout();
 *  Same ROM→fetch ADAPTATION as LoadCurrentMapData (header served by the map-loader
 *  cache, preloaded by the harness; the assignment `.mapLayout = GetMapLayout()`
 *  is a no-op — the cached header already carries its layout). */
function LoadSaveblockMapHeader(): void {
  SetGMapHeader(Overworld_GetMapHeaderByGroupAndId(
    gSaveBlock1Ptr.location.mapGroup, gSaveBlock1Ptr.location.mapNum));
}

/** 1:1 decomp `static void SetPlayerCoordsFromWarp(void)` (overworld.c:603-624) —
 *  MUTATING variant: resolves `gSaveBlock1Ptr->pos` from `location.warpId` +
 *  `gMapHeader`. NB: distinct from `getPlayerCoordsFromWarp` (RETURNING variant
 *  below) — the latter takes the dest header as a parameter and does NOT have the
 *  middle branch `location.x/y valid`; different semantics → direct transcription
 *  (no reuse). */
function SetPlayerCoordsFromWarp(): void {
  const loc = gSaveBlock1Ptr.location;
  const warps = gMapHeader?.events?.warps ?? [];
  if (loc.warpId >= 0 && loc.warpId < warps.length) {
    // warpId valid for this map → coords of this warp.
    gSaveBlock1Ptr.pos.x = warps[loc.warpId].x;
    gSaveBlock1Ptr.pos.y = warps[loc.warpId].y;
  } else if (loc.x >= 0 && loc.y >= 0) {
    // warpId invalid but coords valid (WARP_ID_NONE deliberately arrives here).
    gSaveBlock1Ptr.pos.x = loc.x;
    gSaveBlock1Ptr.pos.y = loc.y;
  } else {
    // warpId AND coords invalid → map centre.
    gSaveBlock1Ptr.pos.x = Math.floor((gMapHeader?.mapLayout?.width ?? 0) / 2);
    gSaveBlock1Ptr.pos.y = Math.floor((gMapHeader?.mapLayout?.height ?? 0) / 2);
  }
}

/** 1:1 decomp `void WarpIntoMap(void)` (overworld.c:626-631):
 *    ApplyCurrentWarp(); LoadCurrentMapData(); SetPlayerCoordsFromWarp(); */
export function WarpIntoMap(): void {
  ApplyCurrentWarp();
  LoadCurrentMapData();
  SetPlayerCoordsFromWarp();
}

/** 1:1 decomp `static void SetWarpDestinationToContinueGameWarp(void)`
 *  (overworld.c:718-721): `sWarpDestination = gSaveBlock1Ptr->continueGameWarp;`.
 *  Field-by-field mutation (sWarpDestination kept by reference — GetLocationMusic reads it). */
function SetWarpDestinationToContinueGameWarp(): void {
  const cgw = gSaveBlock1Ptr.continueGameWarp as WarpData;
  sWarpDestination.mapGroup = cgw.mapGroup;
  sWarpDestination.mapNum = cgw.mapNum;
  sWarpDestination.warpId = cgw.warpId;
  sWarpDestination.x = cgw.x;
  sWarpDestination.y = cgw.y;
}

// ─── Pending warp + dynamic/dive warp + map types (unification batch 16) ───────
// Moved in from engine/field/warp-system.ts — 1:1 home overworld.c (unless noted).

/** ADAPTATION port (pending-warp model): equivalent of the pair
 *  `sWarpDestination` + trigger. The decomp chains SetupWarp → DoWarp() →
 *  CreateTask(Task_WarpAndLoadMap) → SetMainCallback2(CB2_LoadMap); our scene
 *  (MainCB2_Overworld, harness OverworldScene) consumes the warp set here via
 *  `getPendingWarp()` → executeWarp (1:1 fade + load dest + exit task depending on
 *  the arrival tile). The dest travels BY VALUE ({destMap, x, y, warpId}) instead
 *  of the static sWarpDestination — same path as __devGotoMap. */
let _gPendingWarp: WarpEvent | null = null;
let _gPendingWarpKind: WarpKind | null = null;

export function setPendingWarp(warp: WarpEvent | null, kind: WarpKind | null = null): void {
  _gPendingWarp = warp;
  _gPendingWarpKind = kind;
}

export function getPendingWarp(): { warp: WarpEvent; kind: WarpKind } | null {
  if (!_gPendingWarp || !_gPendingWarpKind) return null;
  return { warp: _gPendingWarp, kind: _gPendingWarpKind };
}

/** 1:1 decomp `GetAdjustedInitialDirection` (overworld.c:929-952). Determines
 *  the direction the player faces after the dest map loads, based on the
 *  metatile_behavior at the post-warp position + its previous facing.
 *
 *  The decomp calls it via `GetInitialPlayerAvatarState()` → `InitObjectEventsLocal`
 *  → `InitPlayerAvatar(x, y, direction, gender)` at the spawn in the dest map.
 *  So the facing is set BEFORE `FieldCB_DefaultWarpExit` launches
 *  `Task_ExitNonAnimDoor`, which reads `GetPlayerFacingDirection()` to walk
 *  in this direction (= push 1 tile).
 *
 *  Skipped (documented debt, to port if needed):
 *  - FLAG_SYS_CRUISE_MODE + MAP_TYPE_OCEAN_ROUTE → DIR_EAST
 *  - underwater/surfing transition flags
 *  - MetatileBehavior_IsWaterDoor → treated as MB_NON_ANIMATED_DOOR
 *    (= our IsNonAnimDoor classifier includes MB_WATER_DOOR, which is consistent). */
export function GetAdjustedInitialDirection(
  metatileBehavior: number,
  previousDirection: number,
): number {
  // 1:1 decomp branches (= overworld.c:929-952, order kept so the priority is
  // identical).
  if (MetatileBehavior_IsDeepSouthWarp(metatileBehavior)) return DIR_NORTH;
  if (MetatileBehavior_IsNonAnimDoor(metatileBehavior)) return DIR_SOUTH;
  if (MetatileBehavior_IsDoor(metatileBehavior)) return DIR_SOUTH;
  if (MetatileBehavior_IsSouthArrowWarp(metatileBehavior)) return DIR_NORTH;
  if (MetatileBehavior_IsNorthArrowWarp(metatileBehavior)) return DIR_SOUTH;
  if (MetatileBehavior_IsWestArrowWarp(metatileBehavior)) return DIR_EAST;
  if (MetatileBehavior_IsEastArrowWarp(metatileBehavior)) return DIR_WEST;
  if (MetatileBehavior_IsLadder(metatileBehavior)) return previousDirection;
  // Default 1:1 decomp line 951: DIR_SOUTH.
  return DIR_SOUTH;
}

/** 1:1 decomp `SetPlayerCoordsFromWarp` (overworld.c:603) — resolves the coords
 *  of the player in the dest map from warp.warpId.
 *
 *  1:1 decomp behaviour: preserves the current facing; it is the executeWarp
 *  scene that overrides DIR_SOUTH for the door/non_anim exit tasks
 *  (Task_ExitDoor/Task_ExitNonAnimDoor = walk-down), and the ladders/arrows/
 *  escalators keep their facing (GetAdjustedInitialDirection above).
 *
 *  @returns { x, y, facing } to spawn in the dest map. */
export function getPlayerCoordsFromWarp(
  destMapHeader: MapHeader,
  destWarpId: number,
): { x: number; y: number; facing: number } {
  const warps = destMapHeader.events.warps;
  const id = (destWarpId >= 0 && destWarpId < warps.length) ? destWarpId : 0;
  if (id !== destWarpId) {
    console.warn(`[overworld] destWarpId ${destWarpId} out of range (${warps.length} warps), fallback 0`);
  }
  const dest = warps[id];
  if (!dest) {
    return {
      x: Math.floor(destMapHeader.mapLayout.width / 2),
      y: Math.floor(destMapHeader.mapLayout.height / 2),
      facing: GetPlayerFacingDirection(),  // = preserve current facing
    };
  }
  return { x: dest.x, y: dest.y, facing: GetPlayerFacingDirection() };
}

/** 1:1 decomp `ScrCmd_setdynamicwarp` (scrcmd.c):
 *    SetDynamicWarp(mapGroup, mapNum, warpId);
 *  Stores in `gSaveBlock1Ptr->dynamicWarp` the next MAP_DYNAMIC destination.
 *  Our port: mapId is a string (= mapGroup/mapNum → name conversion deferred),
 *  stored in the `__dynamicWarpMapId` overlay. */
export function SetDynamicWarp(mapId: string, x: number, y: number): void {
  gSaveBlock1Ptr.dynamicWarp = { mapGroup: 0, mapNum: 0, warpId: -1, x, y };
  (gSaveBlock1Ptr as unknown as Record<string, string>).__dynamicWarpMapId = mapId;
}

/** 1:1 decomp `GetDynamicWarp` accessor: reads gSaveBlock1Ptr->dynamicWarp.
 *  Returns undefined if not set. */
export function GetDynamicWarp(): { mapId: string; x: number; y: number } | undefined {
  const w = gSaveBlock1Ptr.dynamicWarp as { x: number; y: number } | undefined;
  const mapId = (gSaveBlock1Ptr as unknown as Record<string, string>).__dynamicWarpMapId;
  if (!mapId || !w) return undefined;
  return { mapId, x: w.x, y: w.y };
}

// ─── Dive warp (1:1 overworld.c:740-781 + field_screen_effect.c:495) ─────────
//
// The decomp stores the destination in `sWarpDestination` (consumed by
// WarpIntoMap at load). Our pending-warp model carries the dest INSIDE
// the object (destMap/x/y, warpId:-1 = direct coords — same path as
// __devGotoMap, PROVEN: an underwater map does load). So we store the dest
// in `_sDiveWarpDest` and then `DoDiveWarp` pushes it via setPendingWarp.

/** Destination of the next Dive warp, set by SetDiveWarp, consumed by DoDiveWarp. */
let _sDiveWarpDest: { destMap: string; x: number; y: number } | null = null;

/** 1:1 STRICT decomp `SetDiveWarp(u8 dir, u16 x, u16 y)` (overworld.c:756):
 *    connection = GetMapConnection(dir);
 *    if (connection != NULL) SetWarpDestination(connection->mapGroup, mapNum, WARP_ID_NONE, x, y);
 *    else { RunOnDiveWarpMapScript(); if (IsDummyWarp(&sFixedDiveWarp)) return FALSE; SetWarpDestinationToDiveWarp(); }
 *    return TRUE;
 *  (x, y) = the player's LOCAL coords. Connection branch = common case (Route124→Underwater).
 *  ⚠️ DEBT: the `sFixedDiveWarp` branch (maps with a fixed dive warp via the `setdivewarp`
 *  opcode: Marine Cave, Sealed Chamber…) is not ported → we return FALSE when there is no
 *  connection (= "no dive here", honest behaviour, not a stub pretending). */
function SetDiveWarp(dir: number, x: number, y: number): boolean {
  const connection = GetMapConnection(dir);
  if (connection !== null) {
    // 1:1 decomp `SetWarpDestination(connection->mapGroup, connection->mapNum,
    // WARP_ID_NONE, x, y)` (overworld.c:762): sets sWarpDestination — consumed
    // by TryFadeOutOldMapMusic/GetWarpDestinationMusic + ApplyCurrentWarp at
    // the moment of the warp.
    SetWarpDestinationFromMapName(connection.destMap, -1, x, y);
    // Port's pending-warp model: the dest ALSO travels through _sDiveWarpDest
    // (consumed by DoDiveWarp → setPendingWarp).
    _sDiveWarpDest = { destMap: connection.destMap, x, y };
    return true;
  }
  // Fixed-dive-warp branch not ported (documented debt).
  return false;
}

/** 1:1 STRICT decomp `SetDiveWarpEmerge(u16 x, u16 y)` (overworld.c:774). */
export function SetDiveWarpEmerge(x: number, y: number): boolean {
  return SetDiveWarp(CONNECTION_EMERGE, x, y);
}

/** 1:1 STRICT decomp `SetDiveWarpDive(u16 x, u16 y)` (overworld.c:779). */
export function SetDiveWarpDive(x: number, y: number): boolean {
  return SetDiveWarp(CONNECTION_DIVE, x, y);
}

/** 1:1 decomp `DoDiveWarp(void)` — ⚠️ decomp home = field_screen_effect.c:495;
 *  hosted here (overworld.ts) by the `_sDiveWarpDest` channel of the pending-warp
 *  adaptation — to move once Task_WarpAndLoadMap & co are transcribed into
 *  field_screen_effect.ts. Decomp:
 *    LockPlayerFieldControls(); TryFadeOutOldMapMusic(); WarpFadeOutScreen();
 *    PlayRainStoppingSoundEffect(); gFieldCallback = FieldCB_DefaultWarpExit;
 *    CreateTask(Task_WarpAndLoadMap, 10);
 *  Port adaptation: the warp = `setPendingWarp(dest, 'step')` (the MainCB2 scene
 *  consumes it → executeWarp = LockPlayerFieldControls + TryFadeOutOldMapMusic +
 *  fade + Task_WarpAndLoadMap + exit task depending on the dest tile, as in
 *  __devGotoMap). The dest must have been set by SetDiveWarpDive/Emerge
 *  (which also sets sWarpDestination above). */
export function DoDiveWarp(): void {
  if (!_sDiveWarpDest) return;
  setPendingWarp(
    { destMap: _sDiveWarpDest.destMap, x: _sDiveWarpDest.x, y: _sDiveWarpDest.y, elevation: 0, warpId: -1 },
    'step',
  );
}
// globalThis bridge (read by specials-registry `special DoDiveWarp`, anti-cycle) + by
// field_screen_effect.DoFallWarp (already captured via the deferred import on the field_screen_effect side).
(globalThis as Record<string, unknown>).__DoDiveWarp = DoDiveWarp;

// ─── Escape warp (1:1 overworld.c:677-693) — Escape Rope / Dig ───────────
//
// SetEscapeWarp remembers the entrance of the current dungeon (set when going from an
// OUTDOOR map to an INDOOR map); consumed by Escape Rope and the Dig move
// via SetWarpDestinationToEscapeWarp. The port also stores the
// dest in `globalThis.__escapeWarp` ({mapName, x, y} LOGICAL) — the channel
// consumed by `field_effect_helpers._warpToEscapeWarpFromHelpers` (EscapeRope/Dig
// arrival spin via setPendingWarp).

/** 1:1 decomp `void SetEscapeWarp(s8 mapGroup, s8 mapNum, s8 warpId, s8 x, s8 y)`
 *  (overworld.c:685): `SetWarpData(&gSaveBlock1Ptr->escapeWarp, …)`. In addition (port),
 *  publishes `globalThis.__escapeWarp` = {mapName resolved from (group,num), x, y}. */
export function SetEscapeWarp(mapGroup: number, mapNum: number, warpId: number, x: number, y: number): void {
  SetWarpData(gSaveBlock1Ptr.escapeWarp as WarpData, mapGroup, mapNum, warpId, x, y);
  const mapName = _mapNameByGroupAndNum(mapGroup, mapNum);
  if (mapName)
    (globalThis as Record<string, unknown>).__escapeWarp = { mapName, x, y };
}

/** 1:1 decomp `void UpdateEscapeWarp(s16 x, s16 y)` (overworld.c:677):
 *    u8 currMapType = GetCurrentMapType();
 *    u8 destMapType = GetMapTypeByGroupAndId(sWarpDestination.mapGroup, sWarpDestination.mapNum);
 *    if (IsMapTypeOutdoors(currMapType) && IsMapTypeOutdoors(destMapType) != TRUE)
 *        SetEscapeWarp(location.mapGroup, location.mapNum, WARP_ID_NONE, x - MAP_OFFSET, y - MAP_OFFSET + 1);
 *  ⚠️ `x`/`y` = INTERNAL coords (with MAP_OFFSET), as in the decomp (`position->x`). The
 *  port's callers therefore pass `gSaveBlock1Ptr.pos.{x,y} + MAP_OFFSET` (pos = LOGICAL
 *  on the port side). Must be called AFTER sWarpDestination is set (SetWarpDestination*). */
export function UpdateEscapeWarp(x: number, y: number): void {
  const currMapType = GetCurrentMapType();
  const destMapType = GetMapTypeByGroupAndId(sWarpDestination.mapGroup, sWarpDestination.mapNum);
  if (IsMapTypeOutdoors(currMapType) && IsMapTypeOutdoors(destMapType) !== true)
    SetEscapeWarp(
      gSaveBlock1Ptr.location.mapGroup, gSaveBlock1Ptr.location.mapNum,
      -1 /* WARP_ID_NONE */, x - MAP_OFFSET, y - MAP_OFFSET + 1,
    );
}

/** 1:1 decomp `void SetWarpDestinationToEscapeWarp(void)` (overworld.c:690):
 *    `sWarpDestination = gSaveBlock1Ptr->escapeWarp;`. */
export function SetWarpDestinationToEscapeWarp(): void {
  const e = gSaveBlock1Ptr.escapeWarp as WarpData;
  sWarpDestination.mapGroup = e.mapGroup;
  sWarpDestination.mapNum = e.mapNum;
  sWarpDestination.warpId = e.warpId;
  sWarpDestination.x = e.x;
  sWarpDestination.y = e.y;
}
// globalThis bridge (read by specials-registry / item flows, anti-cycle).
(globalThis as Record<string, unknown>).__UpdateEscapeWarp = UpdateEscapeWarp;

// ─── Map type helpers (1:1 decomp overworld.c:193 + 1334-1364) ───────────────

/** 1:1 decomp `EWRAM_DATA struct WarpData gLastUsedWarp = {0}` (overworld.c:193).
 *  Remembers the source map the player has just arrived from. Set by ApplyCurrentWarp
 *  (overworld.c:542) BEFORE the location → dest swap.
 *
 *  Our port: kept up to date via setLastUsedWarp() (called by ApplyCurrentWarp).
 *  Documented debt R3: wire setLastUsedWarp into all the Do*Warp flows. */
export const gLastUsedWarp: WarpData = { mapGroup: 0, mapNum: 0, warpId: 0, x: 0, y: 0 };

/** 1:1 decomp ApplyCurrentWarp prelude (overworld.c:542):
 *  `gLastUsedWarp = gSaveBlock1Ptr->location;`. Must be called BEFORE
 *  gSaveBlock1Ptr.location is overwritten by the warp swap. */
export function setLastUsedWarp(w: WarpData): void {
  gLastUsedWarp.mapGroup = w.mapGroup;
  gLastUsedWarp.mapNum = w.mapNum;
  gLastUsedWarp.warpId = w.warpId;
  gLastUsedWarp.x = w.x;
  gLastUsedWarp.y = w.y;
}

/** Resolves the `mapType` field of a header (STRING "MAP_TYPE_*" in the port,
 *  = json.map_type; or already a u8 for the header fallback overworld.c:202) to
 *  the numeric enum of the decomp. Same pattern as `battle_setup._MAP_TYPE_STR_TO_NUM`.
 *  🐛 fix 2026-07-19: without conversion, `string & 0xFF` = `NaN & 0xFF` = 0 for
 *  EVERY map → collapsed GetCurrentMapType/GetLastUsedWarpMapType (weather on Route
 *  119/123 inverted, Marine Cave tide frozen, wrong region map type). */
const _MAP_TYPE_STR_TO_NUM: Record<string, number> = {
  MAP_TYPE_NONE: MAP_TYPE_NONE,
  MAP_TYPE_TOWN: MAP_TYPE_TOWN, MAP_TYPE_CITY: MAP_TYPE_CITY,
  MAP_TYPE_ROUTE: MAP_TYPE_ROUTE, MAP_TYPE_UNDERGROUND: MAP_TYPE_UNDERGROUND,
  MAP_TYPE_UNDERWATER: MAP_TYPE_UNDERWATER, MAP_TYPE_OCEAN_ROUTE: MAP_TYPE_OCEAN_ROUTE,
  MAP_TYPE_UNKNOWN: MAP_TYPE_UNKNOWN, MAP_TYPE_INDOOR: MAP_TYPE_INDOOR,
  MAP_TYPE_SECRET_BASE: MAP_TYPE_SECRET_BASE,
};
function _resolveMapTypeNum(mapType: unknown): number {
  if (typeof mapType === 'number') return mapType & 0xFF;
  if (typeof mapType === 'string') return _MAP_TYPE_STR_TO_NUM[mapType] ?? MAP_TYPE_NONE;
  return MAP_TYPE_NONE;
}

/** 1:1 decomp `u8 GetMapTypeByGroupAndId(s8 mapGroup, s8 mapNum)` (overworld.c:1334):
 *  `return Overworld_GetMapHeaderByGroupAndId(mapGroup, mapNum)->mapType;`. */
export function GetMapTypeByGroupAndId(mapGroup: number, mapNum: number): number {
  const hdr = Overworld_GetMapHeaderByGroupAndId(mapGroup, mapNum);
  return _resolveMapTypeNum(hdr?.mapType);
}

/** 1:1 decomp `u8 GetMapTypeByWarpData(struct WarpData *warp)` (overworld.c:1339):
 *  `return GetMapTypeByGroupAndId(warp->mapGroup, warp->mapNum);`. */
export function GetMapTypeByWarpData(warp: WarpData): number {
  return GetMapTypeByGroupAndId(warp.mapGroup, warp.mapNum);
}

/** 1:1 decomp `u8 GetCurrentMapType(void)` (overworld.c:1344):
 *  `return GetMapTypeByWarpData(&gSaveBlock1Ptr->location);`. */
export function GetCurrentMapType(): number {
  return GetMapTypeByWarpData(gSaveBlock1Ptr.location);
}

/** 1:1 decomp `u8 GetLastUsedWarpMapType(void)` (overworld.c:1349):
 *  `return GetMapTypeByWarpData(&gLastUsedWarp);`. */
export function GetLastUsedWarpMapType(): number {
  return GetMapTypeByWarpData(gLastUsedWarp);
}

/** 1:1 decomp `bool8 IsMapTypeOutdoors(u8 mapType)` (overworld.c:1354):
 *  `return mapType == ROUTE || TOWN || UNDERWATER || CITY || OCEAN_ROUTE;`. */
export function IsMapTypeOutdoors(mapType: number): boolean {
  return mapType === MAP_TYPE_ROUTE
      || mapType === MAP_TYPE_TOWN
      || mapType === MAP_TYPE_UNDERWATER
      || mapType === MAP_TYPE_CITY
      || mapType === MAP_TYPE_OCEAN_ROUTE;
}

// ─── Map music resolution (1:1 overworld.c:1010-1205) ───────────────────
// 🐛 fix 2026-07-02 (evolution bug 4): GetCurrLocationDefaultMusic/GetLocationMusic
// had NEVER been ported (Overworld_PlaySpecialMapMusic = savedMusic-only stub)
// → total silence after the MUS_EVOLVED jingle (StopMapMusic cut it, nothing
// restarted it). The state machine consumed = src/sound.ts (sCurrentMapMusic, tick
// MapMusicMain each frame via runOneFrame = AgbMain main.c:159).

// 1:1 macros map_groups.h: MAP_GROUP(map) = map >> 8; MAP_NUM(map) = map & 0xFF.
const MAP_GROUP = (m: number): number => m >> 8;
const MAP_NUM = (m: number): number => m & 0xFF;
const MC = MAP_CONSTANTS;

// 1:1 global.h PLAYER_AVATAR_FLAG_* — local consts + bridge __TestPlayerAvatarFlags
// (field_player_avatar.ts:593): field_player_avatar imports overworld → ESM cycle,
// so we go through globalThis (project pattern).
const PLAYER_AVATAR_FLAG_MACH_BIKE = 1 << 1;
const PLAYER_AVATAR_FLAG_ACRO_BIKE = 1 << 2;
const PLAYER_AVATAR_FLAG_SURFING = 1 << 3;
const PLAYER_AVATAR_FLAG_UNDERWATER = 1 << 4;  // FIX 2: read by Store/GetAdjustedInitialTransitionFlags.
function TestPlayerAvatarFlags(flags: number): boolean {
  const f = (globalThis as Record<string, unknown>).__TestPlayerAvatarFlags as
    ((fl: number) => number | boolean) | undefined;
  return !!(f && f(flags));
}

/** 1:1 decomp `struct WarpData { s8 mapGroup, mapNum, warpId; s16 x, y; }`
 *  (global.h). The music helpers only read group/num; sWarpDestination
 *  and TryFadeOutOldMapMusic (Sootopolis x/y check) use all 5 fields. */
type WarpData = { mapGroup: number; mapNum: number; warpId: number; x: number; y: number };

/** `mapHeader->music`: in our port the JSON header carries the STRING 'MUS_*' →
 *  resolved via the songs table (same pattern as OverworldScene). */
function _resolveMusicId(music: string | number | undefined): number {
  if (typeof music === 'number') return music;
  if (typeof music === 'string') return (SongsTable as unknown as Record<string, number>)[music] ?? 0;
  return 0;
}

/** 1:1 decomp `ShouldLegendaryMusicPlayAtLocation(warp)` (overworld.c:1010-1041):
 *  Kyogre/Groudon weather active (FLAG_SYS_WEATHER_CTRL) on the coastal maps. */
function ShouldLegendaryMusicPlayAtLocation(warp: WarpData): boolean {
  if (!FlagGet('FLAG_SYS_WEATHER_CTRL'))
    return false;
  if (warp.mapGroup === 0) {
    switch (warp.mapNum) {
      case MAP_NUM(MC.MAP_LILYCOVE_CITY):
      case MAP_NUM(MC.MAP_MOSSDEEP_CITY):
      case MAP_NUM(MC.MAP_SOOTOPOLIS_CITY):
      case MAP_NUM(MC.MAP_EVER_GRANDE_CITY):
      case MAP_NUM(MC.MAP_ROUTE124):
      case MAP_NUM(MC.MAP_ROUTE125):
      case MAP_NUM(MC.MAP_ROUTE126):
      case MAP_NUM(MC.MAP_ROUTE127):
      case MAP_NUM(MC.MAP_ROUTE128):
        return true;
      default:
        if (VarGet('VAR_SOOTOPOLIS_CITY_STATE') < 4)
          return false;
        switch (warp.mapNum) {
          case MAP_NUM(MC.MAP_ROUTE129):
          case MAP_NUM(MC.MAP_ROUTE130):
          case MAP_NUM(MC.MAP_ROUTE131):
            return true;
        }
    }
  }
  return false;
}

/** 1:1 decomp `NoMusicInSootopolisWithLegendaries(warp)` (overworld.c:1043-1053). */
function NoMusicInSootopolisWithLegendaries(warp: WarpData): boolean {
  if (VarGet('VAR_SKY_PILLAR_STATE') !== 1)
    return false;
  else if (warp.mapGroup !== MAP_GROUP(MC.MAP_SOOTOPOLIS_CITY))
    return false;
  else if (warp.mapNum === MAP_NUM(MC.MAP_SOOTOPOLIS_CITY))
    return true;
  else
    return false;
}

/** 1:1 decomp `IsInfiltratedWeatherInstitute(warp)` (overworld.c:1055-1066). */
function IsInfiltratedWeatherInstitute(warp: WarpData): boolean {
  if (VarGet('VAR_WEATHER_INSTITUTE_STATE'))
    return false;
  else if (warp.mapGroup !== MAP_GROUP(MC.MAP_ROUTE119_WEATHER_INSTITUTE_1F))
    return false;
  else if (warp.mapNum === MAP_NUM(MC.MAP_ROUTE119_WEATHER_INSTITUTE_1F)
    || warp.mapNum === MAP_NUM(MC.MAP_ROUTE119_WEATHER_INSTITUTE_2F))
    return true;
  else
    return false;
}

/** 1:1 decomp `IsInfiltratedSpaceCenter(warp)` (overworld.c:1068-1080). */
function IsInfiltratedSpaceCenter(warp: WarpData): boolean {
  if (VarGet('VAR_MOSSDEEP_CITY_STATE') === 0)
    return false;
  else if (VarGet('VAR_MOSSDEEP_CITY_STATE') > 2)
    return false;
  else if (warp.mapGroup !== MAP_GROUP(MC.MAP_MOSSDEEP_CITY_SPACE_CENTER_1F))
    return false;
  else if (warp.mapNum === MAP_NUM(MC.MAP_MOSSDEEP_CITY_SPACE_CENTER_1F)
    || warp.mapNum === MAP_NUM(MC.MAP_MOSSDEEP_CITY_SPACE_CENTER_2F))
    return true;
  return false;
}

/** 1:1 decomp `u16 GetLocationMusic(struct WarpData *warp)` (overworld.c:1082-1094).
 *  ADAPTATION: `Overworld_GetMapHeaderByGroupAndId(...)->music` is now
 *  resolved via the fieldmap cache (loadMapHeader) — for the CURRENT location we
 *  keep the LIVE gMapHeader shortcut (music = STRING 'MUS_*'), robust if the
 *  location is not yet synchronized (boot). */
function GetLocationMusic(warp: WarpData): number {
  if (NoMusicInSootopolisWithLegendaries(warp))
    return MUS_NONE;
  else if (ShouldLegendaryMusicPlayAtLocation(warp))
    return MUS_ABNORMAL_WEATHER;
  else if (IsInfiltratedSpaceCenter(warp))
    return MUS_ENCOUNTER_MAGMA;
  else if (IsInfiltratedWeatherInstitute(warp))
    return MUS_MT_CHIMNEY;
  const loc = gSaveBlock1Ptr.location as WarpData | undefined;
  if (loc && warp.mapGroup === loc.mapGroup && warp.mapNum === loc.mapNum && gMapHeader)
    return _resolveMusicId((gMapHeader as { music?: string | number }).music);
  return _resolveMusicId(Overworld_GetMapHeaderByGroupAndId(warp.mapGroup, warp.mapNum)?.music);
}

/** 1:1 decomp `u16 GetCurrLocationDefaultMusic(void)` (overworld.c:1096-1118). */
export function GetCurrLocationDefaultMusic(): number {
  // Play the desert music only when the sandstorm is active on Route 111.
  const loc = gSaveBlock1Ptr.location as WarpData | undefined;
  if (loc && loc.mapGroup === MAP_GROUP(MC.MAP_ROUTE111)
    && loc.mapNum === MAP_NUM(MC.MAP_ROUTE111)
    && GetSavedWeather() === WEATHER_SANDSTORM)
    return MUS_DESERT;

  const music = loc ? GetLocationMusic(loc) : 0;
  if (music !== MUS_ROUTE118) {
    return music;
  } else {
    // MUS_ROUTE118 = 'split' sentinel (32767): route 118 plays the music
    // of 110 to the west, of 119 to the east.
    const pos = (gSaveBlock1Ptr as { pos?: { x: number } }).pos;
    if ((pos?.x ?? 0) < 24)
      return MUS_ROUTE110;
    else
      return MUS_ROUTE119;
  }
}

/** 1:1 decomp `u16 GetWarpDestinationMusic(void)` (overworld.c:1120-1135):
 *    u16 music = GetLocationMusic(&sWarpDestination);
 *    if (music != MUS_ROUTE118) return music;
 *    else → 110 if the CURRENT location is Mauville (split route), otherwise 119.
 *  sWarpDestination is set BEFORE (SetupWarp/SetDiveWarp/
 *  LoadMapFromCameraTransition) — in our port executeWarp Phase 2 /
 *  SetDiveWarp / handleConnectionTransition via SetWarpDestinationFromMapName. */
function GetWarpDestinationMusic(): number {
  const music = GetLocationMusic(sWarpDestination);
  if (music !== MUS_ROUTE118) {
    return music;
  } else {
    const loc = gSaveBlock1Ptr.location as WarpData | undefined;
    if (loc && loc.mapGroup === MAP_GROUP(MC.MAP_MAUVILLE_CITY)
      && loc.mapNum === MAP_NUM(MC.MAP_MAUVILLE_CITY))
      return MUS_ROUTE110;
    else
      return MUS_ROUTE119;
  }
}

/** 1:1 decomp `void Overworld_ResetMapMusic(void)` (overworld.c:1137-1140). */
export function Overworld_ResetMapMusic(): void {
  ResetMapMusic();
}

/** 1:1 decomp `Overworld_PlaySpecialMapMusic` (overworld.c:1142-1158): resolves the
 *  music of the current map (default / savedMusic / underwater / surf) and
 *  (re)starts it if different from the current music. Called on map entry
 *  (field_screen_effect.c:128) and by the post-jingle evolution scene.
 *  ADAPTATION: UNDERWATER check via gMapHeader.mapType (STRING in the port,
 *  see Overworld_MapTypeAllowsTeleportAndFly) — GetCurrentMapType (above)
 *  = known ESM cycle with overworld. */
export function Overworld_PlaySpecialMapMusic(): void {
  let music = GetCurrLocationDefaultMusic();

  if (music !== MUS_ABNORMAL_WEATHER && music !== MUS_NONE) {
    if (gSaveBlock1Ptr.savedMusic)
      music = gSaveBlock1Ptr.savedMusic;
    else if ((gMapHeader as { mapType?: string | number } | undefined)?.mapType === 'MAP_TYPE_UNDERWATER')
      music = MUS_UNDERWATER;
    else if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_SURFING))
      music = MUS_SURF;
  }

  if (music !== GetCurrentMapMusic())
    PlayNewMapMusic(music);
}

/** 1:1 decomp `static void TransitionMapMusic(void)` (overworld.c:1170-1191) —
 *  exported in our port (consumed by the cross-connection OverworldScene, = the
 *  call site LoadMapFromCameraTransition overworld.c:792). */
export function TransitionMapMusic(): void {
  if (FlagGet('FLAG_DONT_TRANSITION_MUSIC') !== true) {
    let newMusic = GetWarpDestinationMusic();
    const currentMusic = GetCurrentMapMusic();
    if (newMusic !== MUS_ABNORMAL_WEATHER && newMusic !== MUS_NONE) {
      if (currentMusic === MUS_UNDERWATER || currentMusic === MUS_SURF)
        return;
      if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_SURFING))
        newMusic = MUS_SURF;
    }
    if (newMusic !== currentMusic) {
      if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_MACH_BIKE | PLAYER_AVATAR_FLAG_ACRO_BIKE))
        FadeOutAndFadeInNewMapMusic(newMusic, 4, 4);
      else
        FadeOutAndPlayNewMapMusic(newMusic, 8);
    }
  }
}

/** 1:1 decomp `Overworld_ChangeMusicToDefault` (overworld.c:1193-1198). */
export function Overworld_ChangeMusicToDefault(): void {
  const currentMusic = GetCurrentMapMusic();
  if (currentMusic !== GetCurrLocationDefaultMusic())
    FadeOutAndPlayNewMapMusic(GetCurrLocationDefaultMusic(), 8);
}

/** 1:1 decomp `Overworld_ChangeMusicTo` (overworld.c:1200-1205). */
export function Overworld_ChangeMusicTo(newMusic: number): void {
  const currentMusic = GetCurrentMapMusic();
  if (currentMusic !== newMusic && currentMusic !== MUS_ABNORMAL_WEATHER)
    FadeOutAndPlayNewMapMusic(newMusic, 8);
}

/** 1:1 decomp `u8 GetMapMusicFadeoutSpeed(void)` (overworld.c:1207-1214):
 *    mapHeader = GetDestinationWarpMapHeader();
 *    return IsMapTypeIndoors(mapHeader->mapType) == TRUE ? 2 : 4; */
export function GetMapMusicFadeoutSpeed(): number {
  const mapHeader = GetDestinationWarpMapHeader() as { mapType?: string | number } | undefined;
  if (IsMapTypeIndoors(mapHeader?.mapType) === true)
    return 2;
  else
    return 4;
}

/** 1:1 decomp `void TryFadeOutOldMapMusic(void)` (overworld.c:1216-1233):
 *  if FLAG_DONT_TRANSITION_MUSIC is not set and the music of sWarpDestination
 *  differs from the current one → FadeOutMapMusic(GetMapMusicFadeoutSpeed()).
 *  Exception: MUS_SURF is kept on the indoor warp of Sootopolis (29,53) while
 *  VAR_SKY_PILLAR_STATE == 2 (Rayquaza cutscene).
 *  Decomp call sites: DoWarp/DoDiveWarp/DoWhiteFadeWarp/DoTeleportTileWarp/
 *  DoMossdeepGymWarp/DoCableClubWarp/Task_ReturnToWorldFromLinkRoom/
 *  Task_DoDoorWarp/DoContestHallWarp (field_screen_effect.c) + escalator/
 *  Lavaridge/EscapeRope/Teleport (field_effect.c) — in our port these flows all go
 *  through executeWarp Phase 2 (OverworldScene). */
export function TryFadeOutOldMapMusic(): void {
  const currentMusic = GetCurrentMapMusic();
  const warpMusic = GetWarpDestinationMusic();
  if (FlagGet('FLAG_DONT_TRANSITION_MUSIC') !== true && warpMusic !== GetCurrentMapMusic()) {
    if (currentMusic === MUS_SURF
      && VarGet('VAR_SKY_PILLAR_STATE') === 2
      && gSaveBlock1Ptr.location.mapGroup === MAP_GROUP(MC.MAP_SOOTOPOLIS_CITY)
      && gSaveBlock1Ptr.location.mapNum === MAP_NUM(MC.MAP_SOOTOPOLIS_CITY)
      && sWarpDestination.mapGroup === MAP_GROUP(MC.MAP_SOOTOPOLIS_CITY)
      && sWarpDestination.mapNum === MAP_NUM(MC.MAP_SOOTOPOLIS_CITY)
      && sWarpDestination.x === 29
      && sWarpDestination.y === 53)
      return;
    FadeOutMapMusic(GetMapMusicFadeoutSpeed());
  }
}

/** 1:1 decomp `bool8 BGMusicStopped(void)` (overworld.c:1235-1238):
 *    return IsNotWaitingForBGMStop();
 *  Consumed by Task_WarpAndLoadMap case 1 (field_screen_effect.c:657) — the
 *  warp waits for the music fade-out to finish before WarpIntoMap. */
export function BGMusicStopped(): boolean {
  return IsNotWaitingForBGMStop();
}

/** 1:1 decomp `void Overworld_FadeOutMapMusic(void)` (overworld.c:1240-1243). */
export function Overworld_FadeOutMapMusic(): void {
  FadeOutMapMusic(4);
}

/** 1:1 decomp `Overworld_IsBikingAllowed` (overworld.c:959):
 *    if (!gMapHeader.allowCycling) return FALSE; else return TRUE; */
export function Overworld_IsBikingAllowed(): boolean {
  if (!gMapHeader || !gMapHeader.allowCycling)
    return false;
  else
    return true;
}

/** 1:1 STRICT decomp `GetMapConnection(u8 dir)` (overworld.c:740):
 *    for (i = 0; i < count; i++, connection++)
 *        if (connection->direction == dir) return connection;
 *    return NULL;
 *  Returns the FIRST connection of the current map whose direction == dir
 *  (≠ GetMapConnectionAtPos which filters by border position, fieldmap.c). Used
 *  by the Dive warp (`SetDiveWarp` looks for the CONNECTION_DIVE/EMERGE connection). */
export function GetMapConnection(dir: number): MapConnection | null {
  if (!gMapHeader || !gMapHeader.connections) return null;
  for (const connection of gMapHeader.connections) {
    if (connection.direction === dir) return connection;
  }
  return null;
}

/** 1:1 STRICT decomp `ResetScreenForMapLoad(void)` (overworld.c:2077):
 *    SetGpuReg(REG_OFFSET_DISPCNT, 0);
 *    ScanlineEffect_Stop();
 *    DmaClear16(3, PLTT + 2, PLTT_SIZE - 2);
 *    DmaFillLarge16(3, 0, (void *)VRAM, VRAM_SIZE, 0x1000);
 *    ResetOamRange(0, 128);
 *    LoadOam();
 *  Turns the display off (DISPCNT=0) for the duration of the map load.
 *
 *  ⚠️ MODEL DEVIATION (documented): the two raw DMAs `DmaClear16(PLTT…)` +
 *  `DmaFillLarge16(VRAM…)` are NOT ported. The port reloads palettes + tilesets
 *  PER MAP via `LoadMapTilesetPalettes`/`CopyMapTilesetsToVram` (compositor); a raw
 *  VRAM/PLTT wipe would destroy the assets loaded ONCE (BG0 font tiles, player
 *  sprite) that the port does not reload for each map. The visual net result is the same as the
 *  decomp (screen off during the load → turned back on by InitOverworldGraphicsRegisters). */
export function ResetScreenForMapLoad(): void {
  SetGpuReg(REG_OFFSET_DISPCNT, 0);
  ScanlineEffect_Stop();
  // DmaClear16(3, PLTT + 2, PLTT_SIZE - 2) + DmaFillLarge16(3, 0, VRAM, VRAM_SIZE, 0x1000)
  // = model deviation (see header): palettes/tilesets reloaded per map (compositor).
  ResetOamRange(0, 128);
  LoadOam();
}

/** 1:1 STRICT decomp `InitOverworldBgs(void)` (overworld.c:1401):
 *    InitBgsFromTemplates(0, sOverworldBgTemplates, ARRAY_COUNT(sOverworldBgTemplates));
 *    SetBgAttribute(1/2/3, BG_ATTR_MOSAIC, 1);
 *    gOverworldTilemapBuffer_Bg1/2/3 = AllocZeroed(BG_SCREEN_SIZE);
 *    SetBgTilemapBuffer(1/2/3, ...);
 *    InitStandardTextBoxWindows();
 *  Configures the 4 OW BG layers from `sOverworldBgTemplates` (overworld.c:266):
 *    BG0 charBase 2 mapBase 31 prio 0 (UI/dialogue);
 *    BG1 charBase 0 mapBase 29 prio 1; BG2 mapBase 28 prio 2; BG3 mapBase 30 prio 3.
 *
 *  ⚠️ MODEL DEVIATION (documented): `SetBgAttribute(BG_ATTR_MOSAIC)` (door-warp mosaic
 *  effect, not modelled per-bg) and the allocation of the tilemap buffers (= persistent
 *  compositor buffers `gOverworldTilemapBuffer`, managed by clear/flushOverworldTilemaps) are
 *  not re-triggered here.
 *
 *  `InitStandardTextBoxWindows()` IS called (1:1 :1413): it recreates window 0 of the field
 *  (msgbox 27×4 @0x194) on each boot/warp/return-from-menu. Without it, the decomp's window 0
 *  NEVER existed: field_message_box created a PRIVATE DUPLICATE at the same baseBlock
 *  0x194, and every 1:1 screen that writes "windowId 0" (Task_PCMainMenu, player_pc…)
 *  fell onto an arbitrary window → VRAM tiles 404-511 overwritten crosswise = ghost/corrupted
 *  PC menu windows (user bug 2026-07-17). InitWindows purges gWindows
 *  (FreeAllWindowBuffers) = the exact decomp semantics at this point of the flow. */
export function InitOverworldBgs(): void {
  const rt = getRuntime();
  // 1:1 decomp `InitBgsFromTemplates(0, sOverworldBgTemplates, …)` (overworld.c:1403): the
  // 1st arg = video mode 0 → SetBgModeInternal(0). The loop below inlines InitBgFromTemplate,
  // but mode 0 was OMITTED → an earlier affine screen (rayquaza Mode 1) left BG2 affine
  // on the return to the field (black overworld). SetBgMode(0) restores the text mode, as the decomp does.
  SetBgMode(0);
  // 1:1 sOverworldBgTemplates (overworld.c:266-304): [bg, charBaseIndex, mapBaseIndex, priority].
  const templates: ReadonlyArray<readonly [0 | 1 | 2 | 3, number, number, number]> = [
    [0, 2, 31, 0],
    [1, 0, 29, 1],
    [2, 0, 28, 2],
    [3, 0, 30, 3],
  ];
  for (const [bg, charBaseIndex, mapBaseIndex, priority] of templates) {
    const c = rt.gba.bg(bg).config;
    c.charBaseIndex = charBaseIndex;
    c.mapBaseIndex = mapBaseIndex;
    c.screenSize = 0;
    c.paletteMode = 0;
    c.priority = priority;
    c.hofs = 0;
    c.vofs = 0;
  }
  // 1:1 decomp overworld.c:1413 — recreates the field window 0 (msgbox @0x194).
  InitStandardTextBoxWindows();
}

/** 1:1 STRICT decomp `InitOverworldGraphicsRegisters(void)` (overworld.c:2096):
 *    ClearScheduledBgCopiesToVram(); ResetTempTileDataBuffers();
 *    SetGpuReg(MOSAIC, 0);
 *    SetGpuReg(WININ, WININ_WIN0_BG_ALL | WININ_WIN0_OBJ | WININ_WIN1_BG_ALL | WININ_WIN1_OBJ);
 *    SetGpuReg(WINOUT, WINOUT_WIN01_BG0 | WINOUT_WINOBJ_BG0);
 *    SetGpuReg(WIN0H, 0xFF); SetGpuReg(WIN0V, 0xFF);
 *    SetGpuReg(WIN1H, 0xFFFF); SetGpuReg(WIN1V, 0xFFFF);
 *    SetGpuReg(BLDCNT, gOverworldBackgroundLayerFlags[1|2|3] | BLDCNT_TGT2_OBJ | BLDCNT_EFFECT_BLEND);
 *    SetGpuReg(BLDALPHA, BLDALPHA_BLEND(13, 7));
 *    InitOverworldBgs();
 *    ScheduleBgCopyTilemapToVram(1/2/3);
 *    ChangeBgX/Y(0..3, 0, BG_COORD_SET);
 *    SetGpuReg(DISPCNT, OBJ_ON | WIN0_ON | WIN1_ON | OBJ_1D_MAP | HBLANK_INTERVAL);
 *    ShowBg(0..3);
 *    InitFieldMessageBox();
 *  Sets ALL the overworld GPU registers (mosaic OFF, full-screen windows,
 *  2nd-target blend BG1/2/3+OBJ no-op by default (eva=13/evb=7), OW DISPCNT) + (re)enables
 *  the 4 BGs. This is the function that RESETS the WIN/BLD/MOSAIC state left by the previous
 *  screen (intro/title) — hence the disappearance of the "shadow" on the dialogue window
 *  on the intro→OW transition (residual mode-3 blend state overwritten by this OW blend). */
export function InitOverworldGraphicsRegisters(): void {
  // 1:1 decomp `const u16 gOverworldBackgroundLayerFlags[]` (io_reg.c:24):
  //   { BLDCNT_TGT2_BG0, BLDCNT_TGT2_BG1, BLDCNT_TGT2_BG2, BLDCNT_TGT2_BG3 }.
  // ⚠️ Built LOCALLY (lazy read): a module-level `const` reading these imports at
  // init triggers a TDZ (ESM cycle decomp-runtime↔overworld); here the read happens
  // at runtime, with the modules fully initialised. See [[feedback-map-loader-var-tdz]].
  const gOverworldBackgroundLayerFlags = [
    BLDCNT_TGT2_BG0, BLDCNT_TGT2_BG1, BLDCNT_TGT2_BG2, BLDCNT_TGT2_BG3,
  ];
  ClearScheduledBgCopiesToVram();
  ResetTempTileDataBuffers();
  SetGpuReg(REG_OFFSET_MOSAIC, 0);
  SetGpuReg(REG_OFFSET_WININ, WININ_WIN0_BG_ALL | WININ_WIN0_OBJ | WININ_WIN1_BG_ALL | WININ_WIN1_OBJ);
  SetGpuReg(REG_OFFSET_WINOUT, WINOUT_WIN01_BG0 | WINOUT_WINOBJ_BG0);
  SetGpuReg(REG_OFFSET_WIN0H, 0xFF);
  SetGpuReg(REG_OFFSET_WIN0V, 0xFF);
  SetGpuReg(REG_OFFSET_WIN1H, 0xFFFF);
  SetGpuReg(REG_OFFSET_WIN1V, 0xFFFF);
  SetGpuReg(REG_OFFSET_BLDCNT,
    gOverworldBackgroundLayerFlags[1] | gOverworldBackgroundLayerFlags[2] | gOverworldBackgroundLayerFlags[3]
    | BLDCNT_TGT2_OBJ | BLDCNT_EFFECT_BLEND);
  SetGpuReg(REG_OFFSET_BLDALPHA, BLDALPHA_BLEND(13, 7));
  InitOverworldBgs();
  ScheduleBgCopyTilemapToVram(1);
  ScheduleBgCopyTilemapToVram(2);
  ScheduleBgCopyTilemapToVram(3);
  ChangeBgX(0, 0, BG_COORD_SET);
  ChangeBgY(0, 0, BG_COORD_SET);
  ChangeBgX(1, 0, BG_COORD_SET);
  ChangeBgY(1, 0, BG_COORD_SET);
  ChangeBgX(2, 0, BG_COORD_SET);
  ChangeBgY(2, 0, BG_COORD_SET);
  ChangeBgX(3, 0, BG_COORD_SET);
  ChangeBgY(3, 0, BG_COORD_SET);
  SetGpuReg(REG_OFFSET_DISPCNT,
    DISPCNT_OBJ_ON | DISPCNT_WIN0_ON | DISPCNT_WIN1_ON | DISPCNT_OBJ_1D_MAP | DISPCNT_HBLANK_INTERVAL);
  ShowBg(0);
  ShowBg(1);
  ShowBg(2);
  ShowBg(3);
  InitFieldMessageBox();
}

/** 1:1 STRICT decomp `static void InitCurrentFlashLevelScanlineEffect(void)` (overworld.c:1794).
 *  Arms the WIN0H scanline effect of the cave darkness on map load (called by
 *  InitViewGraphics just before InitOverworldGraphicsRegisters). Replaces the former
 *  harness/gba/flash-mask.ts shim: the vision circle is now rendered by the WIN0
 *  window (the compositor clips it per scanline). The flash functions (WriteFlashScanline
 *  EffectBuffer / ScanlineEffect_SetParams(sFlashEffectParams)) live in
 *  field_screen_effect.ts (1:1 home) and are called via globalThis bridges — a static
 *  overworld→field_screen_effect import (which already imports overworld) would close an
 *  ESM cycle with TDZ risk (see [[feedback-map-loader-var-tdz]]).
 *
 *  `InBattlePyramid_()` (solo: Battle Frontier out of scope) → read lazily, false
 *  by default. `flashLevel` = `GetFlashLevel()` (overworld.c:988 = gSaveBlock1Ptr->flashLevel,
 *  set on map load by SetDefaultFlashLevel). */
export function InitCurrentFlashLevelScanlineEffect(): void {
  const g = globalThis as Record<string, unknown>;
  const setupParams = g.__SetupFlashScanlineParams as (() => void) | undefined;
  const inPyramid = (g.InBattlePyramid_ as (() => boolean) | undefined)?.() ?? false;
  if (inPyramid) {
    (g.__WriteBattlePyramidViewScanlineEffectBuffer as (() => void) | undefined)?.();
    setupParams?.();
  } else {
    const flashLevel = gSaveBlock1Ptr.flashLevel & 0xF;
    if (flashLevel) {
      (g.__WriteFlashScanlineEffectBuffer as ((l: number) => void) | undefined)?.(flashLevel);
      setupParams?.();
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
//  CB2_ReturnToField* — return-to-field flow from a submenu (option/bag/party).
//  1:1 decomp overworld.c:1638-1681 (state machine with direct mutable gMain.state,
//  bypassing the `u8 *state` pointer-arg bug of the file auto-transpiler). Moved from the
//  former `engine/ui/option-menu-return.ts` (non-1:1 name) to its real home overworld.c.
//  Refs: overworld.c:1638/1657/1670/1677/1961/1505 + start_menu.c:543-559 +
//  field_screen_effect.c:150/440.
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `bool8 FieldCB_ReturnToFieldOpenStartMenu(void)` (field_screen_effect.c:440).
 *  ShowReturnToFieldStartMenu sets gFieldCallback2 = FieldCB_ReturnToFieldStartMenu;
 *  returns FALSE → RunFieldCallback repeats on the next frame (decomp chain pattern).
 *  ⚠️ FillPalBufferBlack HERE (1st cb2) avoids the 1-frame flash (Faded = new colours
 *  before the FadeScreen of the 2nd cb2). */
function FieldCB_ReturnToFieldOpenStartMenu(): boolean {
  FillPalBufferBlack();
  (globalThis as Record<string, unknown>).gFieldCallback2 = FieldCB_ReturnToFieldStartMenu;
  return false;
}

/** 1:1 decomp `bool8 FieldCB_ReturnToFieldStartMenu(void)` (start_menu.c:543):
 *  if (InitStartMenuStep() == FALSE) return FALSE; ReturnToFieldOpenStartMenu(); return TRUE.
 *  Our `sm.open()` is synchronous (≡ while InitStartMenuStep()==FALSE); we call it
 *  BEFORE FillPalBufferBlack so that the menu palette is in Unfaded → menu+field fade in
 *  together. Cursor persists 1:1 (sStartMenuCursorPos module static). */
function FieldCB_ReturnToFieldStartMenu(): boolean {
  const sm = (globalThis as Record<string, unknown>).startMenu as
    { open?: () => void } | undefined;
  sm?.open?.();
  FillPalBufferBlack();
  FadeScreen(FADE_FROM_BLACK, 0);
  return true;
}

/** 1:1 decomp `bool8 RunFieldCallback(void)` (overworld.c:1505). */
function RunFieldCallback_Manual(): boolean {
  const cb2 = (globalThis as Record<string, unknown>).gFieldCallback2 as (() => boolean) | null | undefined;
  if (cb2) {
    if (!cb2()) return false;
    (globalThis as Record<string, unknown>).gFieldCallback2 = null;
    (globalThis as Record<string, unknown>).gFieldCallback = null;
  } else {
    const cb = (globalThis as Record<string, unknown>).gFieldCallback as (() => void) | null | undefined;
    if (cb) cb();
    (globalThis as Record<string, unknown>).gFieldCallback = null;
  }
  return true;
}

/** Historical host shim (former TestOverworldScene, previously set on
 *  `globalThis._restoreOverworldFromMenu`) — equivalent of `CB2_ReturnToField`
 *  (overworld.c), TO BE RE-TRANSCRIBED 1:1 (state machine ReturnToFieldLocal +
 *  CB2_ReturnToFieldContinueScript). Moved over as-is from the scene:
 *  VERBATIM body, the scene's `this.X` → `GetOverworldHost().X`. */
export async function ReturnToFieldFromBattleOrMenu(): Promise<void> {
  if (!gMapHeader) {
    console.warn('[restoreOverworldFromMenu] no gMapHeader, abort');
    return;
  }
  console.log(`[restoreOverworldFromMenu] mapId=${gMapHeader.id} pos=(${gSaveBlock1Ptr.pos.x},${gSaveBlock1Ptr.pos.y}) facing=${GetPlayerFacingDirection()}`);
  // 1:1 decomp `InitOverworldBgs` (overworld.c): re-config BG0/1/2/3 via
  // `sOverworldBgTemplates`. CB2_InitOptionMenu state 1 does
  // `InitBgsFromTemplates(0, sOptionMenuBgTemplates)` → BG0 charBase=1
  // mapBase=31 (= different from overworld charBase=2). Without re-configuring
  // the BG slots, post-menu BG0 charBase stays at 1 → start menu/dialog
  // tiles rendered from the wrong charBase area = visual garbage.
  // Values 1:1 sOverworldBgTemplates (overworld.c:266-304).
  const bg0c = GetOverworldHost().rt.gba.bg(0).config;
  bg0c.charBaseIndex = 2; bg0c.mapBaseIndex = 31; bg0c.screenSize = 0;
  bg0c.paletteMode = 0; bg0c.priority = 0; bg0c.visible = true;
  bg0c.hofs = 0; bg0c.vofs = 0;
  const bg1c = GetOverworldHost().rt.gba.bg(1).config;
  bg1c.charBaseIndex = 0; bg1c.mapBaseIndex = 29; bg1c.screenSize = 0;
  bg1c.paletteMode = 0; bg1c.priority = 1; bg1c.visible = true;
  bg1c.hofs = 0; bg1c.vofs = 0;
  const bg2c = GetOverworldHost().rt.gba.bg(2).config;
  bg2c.charBaseIndex = 0; bg2c.mapBaseIndex = 28; bg2c.screenSize = 0;
  bg2c.paletteMode = 0; bg2c.priority = 2; bg2c.visible = true;
  bg2c.hofs = 0; bg2c.vofs = 0;
  const bg3c = GetOverworldHost().rt.gba.bg(3).config;
  bg3c.charBaseIndex = 0; bg3c.mapBaseIndex = 30; bg3c.screenSize = 0;
  bg3c.paletteMode = 0; bg3c.priority = 3; bg3c.visible = true;
  bg3c.hofs = 0; bg3c.vofs = 0;
  GetOverworldHost().rt.SetGpuReg(REG_OFFSET_DISPCNT,
    DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP |
    DISPCNT_BG0_ON | DISPCNT_BG1_ON | DISPCNT_BG2_ON | DISPCNT_BG3_ON);
  // 1:1 decomp `ReturnToFieldLocal` (overworld.c:1961) combined state machine:
  //   - state 0 : ResetScreenForMapLoad + ResumeMap + InitObjectEventsReturnToField
  //   - state 1 : InitViewGraphics (= setup BG regs + DrawWholeMapView)
  // Our `loadAndInitMap` does the equivalent in 1 async function.
  // 1:1 decomp `CB2_ReturnToFieldContinueScript*`: this restore is the
  // "return-to-field-CONTINUE" path (post-battle / post-menu). However,
  // loadAndInitMap does `ScriptContext_Init()` (full reset) — correct
  // for boot/warp but it WIPES the suspended ScriptContext that drives
  // the Birch tutorial (`special ChooseStarter` → native flow). Bug: after
  // a battle WIN, the overworld was restored BUT the Birch script was destroyed → it
  // never resumes at `applymovement BIRCH` = reported HANG. 1:1 fix:
  // snapshot BEFORE, restore AFTER = the suspended script survives the
  // field re-init and resumes exactly where it was. No-op if no
  // script is in flight (option menu/bag: status SHUTDOWN).
  const _scriptSnap = ScriptContext_Snapshot();
  // Was a byte-VM script SUSPENDED across this detour (battle/menu)? Probed BEFORE
  // the wipe of loadAndInitMap (diag() after the restore would be misleading).
  const _vmDiag = ((globalThis as Record<string, unknown>).__byteVm as
    { diag?: () => { status?: string } } | undefined)?.diag?.();
  const _scriptWasSuspended = !!_vmDiag?.status && _vmDiag.status !== 'SHUTDOWN';
  // 1:1 STRICT decomp `ReturnToFieldLocal` (overworld.c:1961) — uses
  // SpawnObjectEventsOnReturnToField instead of TrySpawnObjectEvents.
  // returnToField=true preserves gObjectEvents (= currentCoords post-
  // script like MOM-in-flesh after PetalburgGymReport).
  await GetOverworldHost().loadAndInitMap(gMapHeader.id, gSaveBlock1Ptr.pos.x, gSaveBlock1Ptr.pos.y, GetPlayerFacingDirection(), false, true);
  ScriptContext_Restore(_scriptSnap);
  // 1:1 decomp CB2_ReturnToFieldContinueScript[PlayMapMusic] (overworld.c): the suspended
  // script only resumes at the FieldCB's `ScriptContext_Enable`, once the field is
  // FULLY restored — it is HERE, after the restore. Releases the `waitstate` on which
  // the script was suspended (Birch tutorial: `special ChooseStarter; waitstate` —
  // the flow "ends" at the START of the battle, so the waitstate waits for this return).
  // Emitted ONLY if a script was actually suspended (otherwise we would latch a
  // phantom signal at every menu close → wrongly releasing a future waitstate).
  // Fix for the half-done warp after the tutorial (2026-07-19): the former early latch (special_flows,
  // set BEFORE the battle) released the script DURING this restore → its `warp`
  // went into a field that was not ready (location set, objects purged, map never reloaded).
  if (_scriptWasSuspended) {
    const _sig = (globalThis as Record<string, unknown>).__SignalWaitState as (() => void) | undefined;
    if (_sig) _sig();
    else console.error('[restoreOverworldFromMenu] __SignalWaitState bridge missing — suspended script never resumed (freeze)');
  }
  // Clear BG0 tilemap (= mapBase 31, 2KB) after loadAndInitMap: option menu
  // CB2_InitOptionMenu state 8 does `PutWindowTilemap(WIN_OPTIONS)` which writes
  // into BG0 mapBase 31 (= bg=0, baseBlock=0x36, 26×14 tiles). On close,
  // `FreeAllWindowBuffers` frees the window structs but NOT the VRAM tilemap
  // which still holds the WIN_OPTIONS entries pointing at the option menu
  // tile IDs. Without this clear, the post-menu BG0 shows garbled output (= "BATTLE
  // STYLE" / "SHIFT" / "SOUND" etc. visible in the background via mapBase entries).
  // On the ROM this residue is probably not observed because of VBlank / fade-in
  // timing that hides it, but for our engine we must explicitly wipe to guarantee clean rendering.
  const bg0Cfg = GetOverworldHost().rt.gba.bg(0).config;
  const bg0MapStart = bg0Cfg.mapBaseIndex * 2048;
  const vram = GetOverworldHost().rt.gba.vram;
  for (let i = 0; i < 2048; i++) vram[bg0MapStart + i] = 0;
  // Engine invariant "tile 0 = reserved empty" (precedent: trainer garble `8c820d7a9`):
  // the fly map loads its 8bpp map at charBase 2 FROM offset 0
  // → tile 0 (the one that the all-0 BG0 tilemap above repeats full-screen)
  // becomes an OPAQUE piece of map → vertical columns across the whole screen
  // during the fade-in on return (user bug 2026-07-18, frozen frame dev.pause:
  // char2Tile0NonZero=32/32, tilemap BG0 0/1024). On GBA the invariant holds
  // by convention of the GF tilesets (tile 0 empty); our PNG pipeline breaks it
  // → we RESTORE it here, under the black screen, before the fade-in.
  const bg0CharStart = bg0Cfg.charBaseIndex * 0x4000;
  for (let i = 0; i < 32; i++) vram[bg0CharStart + i] = 0;
  // Re-set VBlankCallback (= option menu / bag / battle set another
  // VBlank, or NULL). 1:1 decomp `SetFieldVBlankCallback` called by
  // `CB2_ReturnToFieldLocal`. ⚠️ MUST be the SAME `_fieldVBlankCB` as the
  // boot, otherwise `FieldUpdateBgTilemapScroll` does not run on the return from a menu
  // → BG VOFS registers = 0 → map rendered ~3 tiles too high (bug reproduced by
  // opening the bag/Pokémon and then leaving it).
  GetOverworldHost().rt.SetVBlankCallback(GetOverworldHost()._fieldVBlankCB);
  // Release of the suspend set by CB2_ChooseStarter (starter_choose.ts:390) —
  // HERE and not on exit from the starter screen: the field becomes the owner
  // of the BGs at this exact moment (field VBlank re-armed). Without the release, VOFS
  // frozen at 0 → overworld shifted by 40 px for good ([[warp-stale-camera-glitch]]
  // 3rd path); releasing too early → starter background shifted before the battle.
  setFieldCameraSuspended(false);
  // 1:1 decomp `CB2_ReturnToField` ends with `SetMainCallback2(CB2_Overworld)`:
  // hand control back to the OW loop. WITHOUT this, callback2 stays = the one-shot
  // savedCallback of the battle return (ReturnFromBattleToOverworld) → the OW is rendered ONCE
  // but FROZEN (PlayerStep + CameraUpdate are driven by callback2, see
  // update() l.728). = the missing link of the battle return via route L (the option-menu
  // route already does it via GetMainCB2Fn). The camera then re-centres
  // on the player (the "2 tiles up" = frozen, non-re-centred camera).
  GetOverworldHost().rt.gMain.callback2 = GetMainCB2Fn() as (() => void);
  // 1:1 decomp `GroundEffect_SpawnOnTallGrass`: if the player returns to the field
  // (exit from battle/menu) on a tall-grass tile, re-shows the static overlay
  // (otherwise they stand "on" the grass with no overlay until they move).
  TrySpawnTallGrassOnReturnToField(GetOverworldHost().rt, gSaveBlock1Ptr.pos.x, gSaveBlock1Ptr.pos.y);
  console.log('[restoreOverworldFromMenu] done');
}
// Registers the shim in the leaf registry as soon as this module is evaluated (boot):
// battle-decomp-loop.ts consumes it via GetReturnToFieldFn() without importing overworld
// (avoids the cycle overworld → … → battle-decomp-loop → overworld).
SetReturnToFieldFn(ReturnToFieldFromBattleOrMenu);

/** Internal flag: true between case 1 (kick off async restore) and resolution (state→2). */
let _isRestoringOverworld = false;

/** 1:1 decomp `bool32 ReturnToFieldLocal(u8 *state)` (overworld.c:1961) with `gMain.state`
 *  mutated directly (bypasses the pointer-arg bug of the transpiler). Returns true at case 3 (= done). */
function ReturnToFieldLocal_Manual(): boolean {
  switch (gMain.state) {
    case 0: {
      // Essential ResumeMap steps (ResetTasks/ResetSpriteData/ResetPaletteFade).
      ResetTasks();
      ResetSpriteData();
      ResetPaletteFade();
      // 1:1 decomp ResetVramOamAndBgCntRegs (menu_helpers.c:97) via ResetScreenForMapLoad:
      // reset BLDCNT/BLDY/WIN regs, otherwise the sub-menu effects (option menu BLDCNT_DARKEN)
      // persist → BG0 darkened on return (bug "darkened textbox" session 129).
      const rt = getRuntime();
      rt.SetGpuReg(0x50 /* BLDCNT */, 0);
      rt.SetGpuReg(0x52 /* BLDALPHA */, 0);
      rt.SetGpuReg(0x54 /* BLDY */, 0);
      rt.SetGpuReg(0x40 /* WIN0H */, 0);
      rt.SetGpuReg(0x44 /* WIN0V */, 0);
      rt.SetGpuReg(0x42 /* WIN1H */, 0);
      rt.SetGpuReg(0x46 /* WIN1V */, 0);
      rt.SetGpuReg(0x48 /* WININ */, 0);
      rt.SetGpuReg(0x4A /* WINOUT */, 0);
      // InitFieldMessageBox: resets sWindowId (field-message-box module-level), otherwise the
      // next ShowFieldMessage skips the AddWindow → dialog invisible (session 129).
      InitFieldMessageBox();
      gMain.state++;
      break;
    }
    case 1: {
      // 1:1 decomp case 1 InitViewGraphics. `ReturnToFieldFromBattleOrMenu` (host shim)
      // does BG regs + DISPCNT + ShowBg + InitFieldMessageBox + InitMapView + re-spawn NPCs.
      // Async (fetch tilesets/palettes).
      if (!_isRestoringOverworld) {
        _isRestoringOverworld = true;
        // DIRECT call of the shim (same module) — no more globalThis.
        void ReturnToFieldFromBattleOrMenu().then(() => {
          gMain.state++;
          _isRestoringOverworld = false;
          // ReturnToFieldFromBattleOrMenu does SetMainCallback2(MainCB2_Overworld) at its end →
          // the state machine is no longer ticked → case 2 (RunFieldCallback) does not run via
          // the tick. The decomp runs RunFieldCallback (case 2) BEFORE SetMainCallback2(CB2_Overworld)
          // → we run it HERE (1:1 place of case 2), gFieldCallback2 INCLUDED.
          // 🐛 fix 2026-07-02 (user verdict "violent return to the OW"): gFieldCallback2
          // (= FieldCB_ReturnToFieldOpenStartMenu set by CB2_ReturnToFieldWithOpenMenu)
          // was EXCLUDED → leaving the BAG/OPTIONS never reopened the start menu nor faded.
          // The .c chain spreads over 2 frames (black out → open menu + FadeScreen
          // FROM_BLACK) via "return FALSE = repeat": here the OW CB2 already has control →
          // we run the chain SYNC (no rendering between the two → no flash).
          const g = globalThis as Record<string, unknown>;
          if (g.gPostMenuFieldCallback || g.gFieldCallback || g.gFieldCallback2) {
            let guard = 8;
            while (!RunFieldCallback_Manual() && --guard > 0) { /* gFieldCallback2 chain (2 steps) */ }
          }
        }).catch(e => {
          console.error('[CB2_ReturnToFieldLocal_Manual case 1] restore THREW:', e);
          _isRestoringOverworld = false;
        });
      }
      break;
    }
    case 2: {
      // 1:1 decomp case 2: if (RunFieldCallback()) (*state)++. 1st frame → OpenStartMenu
      // (set gFieldCallback2=StartMenu, FALSE); next frame → StartMenu (open + TRUE).
      if (RunFieldCallback_Manual()) gMain.state++;
      break;
    }
    case 3: {
      return true;
    }
  }
  return false;
}

/** 1:1 decomp `static void CB2_ReturnToFieldLocal(void)` (overworld.c:1638).
 *  Our `CB2_Overworld` = `MainCB2_Overworld` (OverworldScene closure via
 *  the GetMainCB2Fn registry, see engine/overworld-host.ts). */
export function CB2_ReturnToFieldLocal_Manual(): void {
  if (ReturnToFieldLocal_Manual()) {
    const rt = getRuntime();
    const cb2 = GetMainCB2Fn();
    if (typeof cb2 === 'function') {
      rt.SetMainCallback2(cb2);
    } else {
      console.error('[CB2_ReturnToFieldLocal_Manual] MainCB2_Overworld not registered');
    }
  }
}

/** 1:1 decomp `void CleanupOverworldWindowsAndTilemaps(void)` (overworld.c:1416).
 *  Relocated from easy_chat.ts (real home = overworld.c). Each of the 3 decomp lines:
 *   • ClearMirageTowerPulseBlendEffect(): GUARANTEED no-op in our port (sMirageTowerPulseBlend
 *     always NULL → the decomp also early-returns, see field_camera.ts:796).
 *   • FreeAllOverworldWindowBuffers(): WIRED (menu.ts, = FreeAllWindowBuffers). Idempotent.
 *   • TRY_FREE_AND_SET_NULL(gOverworldTilemapBuffer_Bg3/2/1): in our port these buffers are
 *     PERSISTENT (field_camera.ts:389), not heap allocations → structural no-op (freeing
 *     + nulling them would break the next map redraw; the decomp re-allocates them, we do not). */
export function CleanupOverworldWindowsAndTilemaps(): void {
  FreeAllOverworldWindowBuffers();
}

/** 1:1 decomp `void CB2_ReturnToFieldWithOpenMenu(void)` (overworld.c:1670). Resets gMain.state
 *  + sets gFieldCallback2 = FieldCB_ReturnToFieldOpenStartMenu (reopens the start menu). */
export function CB2_ReturnToFieldWithOpenMenu_Manual(): void {
  const rt = getRuntime();
  rt.SetVBlankCallback(null);
  (globalThis as Record<string, unknown>).gFieldCallback2 = FieldCB_ReturnToFieldOpenStartMenu;
  gMain.state = 0;
  rt.SetMainCallback2(CB2_ReturnToFieldLocal_Manual);
}

// 1:1 fly map bridges (read by region_map.CB_ExitFlyMap — a static import
// region_map→overworld would be a TDZ edge in the eager graph):
(globalThis as Record<string, unknown>).__CB2_ReturnToFieldLocal = CB2_ReturnToFieldLocal_Manual;
(globalThis as Record<string, unknown>).__CB2_ReturnToFieldWithOpenMenu = CB2_ReturnToFieldWithOpenMenu_Manual;

/** 1:1 decomp `void CB2_ReturnToField(void)` (overworld.c:1657, non-link branch).
 *  WITHOUT setting gFieldCallback2: the caller (SetUpFieldMove_X party menu) has ALREADY set
 *  gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu (party_menu.c:3757). */
export function CB2_ReturnToField_Manual(): void {
  const rt = getRuntime();
  rt.SetVBlankCallback(null);
  gMain.state = 0;
  rt.SetMainCallback2(CB2_ReturnToFieldLocal_Manual);
}

/** 1:1 decomp `void FieldCB_ContinueScript(void)` (field_screen_effect.c:150). Our blocked
 *  script resumes on its own at the 1st tick of the restored OW → just the FROM_BLACK fade
 *  (the script's `fadescreen FADE_TO_BLACK` had blacked out before the bag was opened). */
function FieldCB_ContinueScript_Manual(): void {
  FillPalBufferBlack();
  FadeScreen(FADE_FROM_BLACK, 0);
}

/** 1:1 decomp `void CB2_ReturnToFieldContinueScript(void)` (overworld.c:1677). gFieldCallback
 *  (NOT gFieldCallback2) → RunFieldCallback takes the `if (cb) cb()` branch (= ContinueScript). */
export function CB2_ReturnToFieldContinueScript_Manual(): void {
  const rt = getRuntime();
  rt.SetVBlankCallback(null);
  (globalThis as Record<string, unknown>).gFieldCallback = FieldCB_ContinueScript_Manual;
  (globalThis as Record<string, unknown>).gFieldCallback2 = null;
  gMain.state = 0;
  rt.SetMainCallback2(CB2_ReturnToFieldLocal_Manual);
}

// ─── Field-init helpers (1:1 decomp overworld.c, called by the CB2 below) ──

/** 1:1 decomp `EWRAM_DATA static struct { u8 direction; u8 transitionFlags; }
 *  sInitialPlayerAvatarState`. Used by (Store|Reset|Get)InitialPlayerAvatarState. */
const sInitialPlayerAvatarState: { direction: number; transitionFlags: number } = {
  direction: DIR_SOUTH, transitionFlags: PLAYER_AVATAR_FLAG_ON_FOOT,
};

/** 1:1 decomp `void ResetInitialPlayerAvatarState(void)` (overworld.c:877-881). */
export function ResetInitialPlayerAvatarState(): void {
  sInitialPlayerAvatarState.direction = DIR_SOUTH;
  sInitialPlayerAvatarState.transitionFlags = PLAYER_AVATAR_FLAG_ON_FOOT;
}

/** 1:1 STRICT decomp `void StoreInitialPlayerAvatarState(void)` (overworld.c:883-896).
 *  Stores the player's state (direction + mounted transitionFlags) BEFORE a warp (dive) →
 *  GetInitialPlayerAvatarState re-applies it on arrival (preserves surf↔underwater dive/surface). */
export function StoreInitialPlayerAvatarState(): void {
  sInitialPlayerAvatarState.direction = GetPlayerFacingDirection();
  if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_MACH_BIKE))
    sInitialPlayerAvatarState.transitionFlags = PLAYER_AVATAR_FLAG_MACH_BIKE;
  else if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_ACRO_BIKE))
    sInitialPlayerAvatarState.transitionFlags = PLAYER_AVATAR_FLAG_ACRO_BIKE;
  else if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_SURFING))
    sInitialPlayerAvatarState.transitionFlags = PLAYER_AVATAR_FLAG_SURFING;
  else if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_UNDERWATER))
    sInitialPlayerAvatarState.transitionFlags = PLAYER_AVATAR_FLAG_UNDERWATER;
  else
    sInitialPlayerAvatarState.transitionFlags = PLAYER_AVATAR_FLAG_ON_FOOT;
}

/** 1:1 STRICT decomp `static u16 GetCenterScreenMetatileBehavior(void)` (overworld.c:951-954):
 *    return MapGridGetMetatileBehaviorAt(gSaveBlock1Ptr->pos.x + MAP_OFFSET, ...y + MAP_OFFSET);
 *  (the port's MapGridGetMetatileBehaviorAt takes INTERNAL coords = LOGICAL + MAP_OFFSET.) */
function GetCenterScreenMetatileBehavior(): number {
  return MapGridGetMetatileBehaviorAt(gSaveBlock1Ptr.pos.x + MAP_OFFSET, gSaveBlock1Ptr.pos.y + MAP_OFFSET);
}

/** 1:1 STRICT decomp `static u8 GetAdjustedInitialTransitionFlags(struct InitialPlayerAvatarState *,
 *  u16 metatileBehavior, u8 mapType)` (overworld.c:910-926). Determines the mounted state on arrival:
 *  UNDERWATER if the map is underwater; SURFING if the tile under the player is surfable water;
 *  bike preserved if allowed; otherwise ON_FOOT. `mapType` = STRING of the port header (gMapHeader.mapType). */
function GetAdjustedInitialTransitionFlags(
  playerStruct: { direction: number; transitionFlags: number },
  metatileBehavior: number, mapType: string | number | undefined,
): number {
  // 1:1 `if (mapType != MAP_TYPE_INDOOR && FlagGet(FLAG_SYS_CRUISE_MODE))` (port mapType = string).
  if ((mapType !== 'MAP_TYPE_INDOOR' && mapType !== MAP_TYPE_INDOOR) && FlagGet('FLAG_SYS_CRUISE_MODE'))
    return PLAYER_AVATAR_FLAG_ON_FOOT;
  else if (mapType === 'MAP_TYPE_UNDERWATER' || mapType === MAP_TYPE_UNDERWATER)
    return PLAYER_AVATAR_FLAG_UNDERWATER;
  else if (MetatileBehavior_IsSurfableWaterOrUnderwater(metatileBehavior) === true)
    return PLAYER_AVATAR_FLAG_SURFING;
  else if (Overworld_IsBikingAllowed() !== true)
    return PLAYER_AVATAR_FLAG_ON_FOOT;
  else if (playerStruct.transitionFlags === PLAYER_AVATAR_FLAG_MACH_BIKE)
    return PLAYER_AVATAR_FLAG_MACH_BIKE;
  else if (playerStruct.transitionFlags !== PLAYER_AVATAR_FLAG_ACRO_BIKE)
    return PLAYER_AVATAR_FLAG_ON_FOOT;
  else
    return PLAYER_AVATAR_FLAG_ACRO_BIKE;
}

/** 1:1 STRICT decomp `static struct InitialPlayerAvatarState *GetInitialPlayerAvatarState(void)`
 *  (overworld.c:899-908):
 *  ```c
 *  u8 transitionFlags = GetAdjustedInitialTransitionFlags(&sInitialPlayerAvatarState, metatileBehavior, mapType);
 *  playerStruct.transitionFlags = transitionFlags;
 *  playerStruct.direction = GetAdjustedInitialDirection(&sInitialPlayerAvatarState, transitionFlags, metatileBehavior, mapType);
 *  sInitialPlayerAvatarState = playerStruct;
 *  ```
 *  ⚠️ 1:1 ORDER: `GetAdjustedInitialDirection` reads `playerStruct->direction` from the OLD
 *  `sInitialPlayerAvatarState` (MB_LADDER branch = preserves the facing from before the warp, set by
 *  `StoreInitialPlayerAvatarState`) — the overwrite (`= playerStruct`, :907) comes AFTER. */
export function GetInitialPlayerAvatarState(): { direction: number; transitionFlags: number } {
  const mapType = gMapHeader?.mapType;  // 1:1 GetCurrentMapType(); the port reads the string of the current header.
  const metatileBehavior = GetCenterScreenMetatileBehavior();
  const transitionFlags = GetAdjustedInitialTransitionFlags(sInitialPlayerAvatarState, metatileBehavior, mapType);
  // 1:1 decomp overworld.c:906 (computed BEFORE the assignment, see the order note above).
  const direction = GetAdjustedInitialDirection(metatileBehavior, sInitialPlayerAvatarState.direction);
  sInitialPlayerAvatarState.transitionFlags = transitionFlags;
  sInitialPlayerAvatarState.direction = direction;
  return sInitialPlayerAvatarState;
}

/** 1:1 decomp `static void ResetSafariZoneFlag_(void)` (overworld.c:1425-1428):
 *    ResetSafariZoneFlag(); (wrapper around the real flag clear in safari_zone.c:84). */
function ResetSafariZoneFlag_(): void {
  fieldInitDeps().safari.ResetSafariZoneFlag();
}

/** 1:1 decomp `void LoadSaveblockObjEventScripts(void)` (overworld.c:480-488):
 *    for (i = 0; i < OBJECT_EVENT_TEMPLATES_COUNT; i++)
 *        savObjTemplates[i].script = mapHeaderObjTemplates[i].script;
 *  (the `if (t)` guards keep the port arrays of variable length, see the pattern
 *  GetBaseTemplateForObjectEvent event_object_movement.ts:6703). */
export function LoadSaveblockObjEventScripts(): void {
  const mapHeaderObjTemplates = gMapHeader?.events?.objectEvents ?? [];
  const savObjTemplates = gSaveBlock1Ptr.objectEventTemplates;
  for (let i = 0; i < OBJECT_EVENT_TEMPLATES_COUNT; i++) {
    if (savObjTemplates[i] && mapHeaderObjTemplates[i])
      savObjTemplates[i].script = mapHeaderObjTemplates[i].script;
  }
}

/** 1:1 decomp `static void UpdateMiscOverworldStates(void)` (overworld.c:416-423).
 *  ChooseAmbientCrySpecies / UpdateLocationHistoryForRoamer / RoamerMoveToOtherLocationSet
 *  NOT ported (ambient cry + roamer subsystems) → left INERT (commented 1:1). */
function UpdateMiscOverworldStates(): void {
  FlagClear('FLAG_SYS_SAFARI_MODE');
  // ChooseAmbientCrySpecies();               // not ported (ambient cry)
  fieldInitDeps().fieldSpecials.ResetCyclingRoadChallengeData();
  // UpdateLocationHistoryForRoamer();         // not ported (roamer)
  // RoamerMoveToOtherLocationSet();           // not ported (roamer)
}

/** 1:1 decomp `static void FieldCB_FadeTryShowMapPopup(void)` (overworld.c:1698-1703):
 *    if (gMapHeader.showMapName == TRUE && SecretBaseMapPopupEnabled() == TRUE)
 *        ShowMapNamePopup();
 *    FieldCB_WarpExitFadeFromBlack();
 *  - SecretBaseMapPopupEnabled(): not ported (Secret Base subsystem) → assumed TRUE
 *    (the popup shows outside a secret base) — condition commented 1:1.
 *  - FieldCB_WarpExitFadeFromBlack(): FROM_BLACK fade-in + warp-exit task DONE
 *    by the harness on resume (FillPalBufferBlack + FadeScreen FADE_FROM_BLACK, see
 *    bootOverworld resume branch) → delegated. */
function FieldCB_FadeTryShowMapPopup(): void {
  if (gMapHeader?.showMapName === true /* && SecretBaseMapPopupEnabled() (not ported → TRUE) */)
    fieldInitDeps().mapPopup.ShowMapNamePopup();
  // FieldCB_WarpExitFadeFromBlack(); — delegated to the harness (resume fade-in).
}

/** 1:1 decomp `LAYOUT_BATTLE_FRONTIER_BATTLE_PYRAMID_FLOOR` (constants/layouts.h). The
 *  port keys layouts by string NAME (see fieldmap.ts:288 `mapLayoutId: string`,
 *  trainer_hill.ts:9) → the constant = the layout name. */
const LAYOUT_BATTLE_FRONTIER_BATTLE_PYRAMID_FLOOR = 'LAYOUT_BATTLE_FRONTIER_BATTLE_PYRAMID_FLOOR';
/** 1:1 decomp `TRAINER_HILL_ENTRANCE` (constants/trainer_hill.h = 6). Not exported by
 *  trainer_hill.ts (local const there) → 1:1 local const here. */
const TRAINER_HILL_ENTRANCE = 6;

// ─── Overworld scene entries (1:1 decomp overworld.c) ─────────────────────
//
// CB2_NewGame (overworld.c:1532) and CB2_ContinueSavedGame (overworld.c:1705) are
// the game's field-init entry points (new game truck cinematic / load of the saved
// map). The scenes (OverworldScene.update, GameScene, BirchRuntimeScene)
// detect `gMain.callback2 === CB2_NewGame | CB2_ContinueSavedGame` by IDENTITY,
// null out the callback BEFORE it runs, then:
//   - GameScene / BirchRuntimeScene (legacy ?no-un): delegate to decideBootMode
//     (the body NEVER runs there — just an identity token).
//   - OverworldScene (unified host by default): CALLS the real 1:1 body
//     below (transitionToOverworld → bootOverworld); the harness only does the
//     async asset loading (ROM→fetch ADAPTATION documented in each body,
//     precedent = executeWarp → loadAndInitMap for door warps).

/** 1:1 decomp `void CB2_NewGame(void)` (overworld.c:1532-1548). Real body up to
 *  `gFieldCallback2 = NULL`. NewGameInitData() chains WarpToTruck() which sets
 *  gSaveBlock1Ptr.location = MAP_INSIDE_OF_TRUCK — the harness THEN loads this map.
 *  ADAPTATIONS:
 *   - FieldClearVBlankHBlankCallbacks(): link/interrupts/VBlank-HBlank hardware
 *     ([[hardware-non-1to1-exemptions]]) — the harness already neutralised VBlank/HBlank
 *     at boot, no web link → documented no-op.
 *   - gFieldCallback = ExecuteTruckSequence: the port's gFieldCallback runner calls
 *     BARE (without rt) whereas ExecuteTruckSequence(rt) requires the runtime → the truck
 *     cinematic is PERFORMED by the harness (ExecuteTruckSequence(rt) after the async load
 *     of the map, see bootOverworld); so we only set gFieldCallback2 = NULL.
 *   - DoMapLoadLoop / SetFieldVBlankCallback / SetMainCallback1(CB1_Overworld) /
 *     SetMainCallback2(CB2_Overworld): DELEGATED to the harness (async loadAndInitMap, which
 *     chains VBlank + CB1/CB2 overworld) → RETURN here. */
export function CB2_NewGame(): void {
  const d = fieldInitDeps();
  // FieldClearVBlankHBlankCallbacks(); — hardware link/interrupts/VBlank (no-op, see header)
  StopMapMusic();
  ResetSafariZoneFlag_();
  d.newGame.NewGameInitData();
  ResetInitialPlayerAvatarState();
  d.playTime.PlayTimeCounter_Start();
  d.script.ScriptContext_Init();
  d.script.UnlockPlayerFieldControls();
  // gFieldCallback = ExecuteTruckSequence; — performed by the harness (see header)
  (globalThis as Record<string, unknown>).gFieldCallback2 = null;
  // DoMapLoadLoop + SetFieldVBlankCallback + SetMainCallback1/2 → delegated to the harness (RETURN).
}

/** 1:1 decomp `void CB2_ContinueSavedGame(void)` (overworld.c:1705-1754). Full real
 *  body. ADAPTATIONS:
 *   - FieldClearVBlankHBlankCallbacks(): hardware (no-op, see CB2_NewGame).
 *   - InitMapFromSavedGame() requires the layout data of the current map to be already
 *     loaded → the harness PRE-LOADS the save's map (loadMapByName) BEFORE calling this body.
 *   - instead of SetMainCallback2(CB2_LoadMap) / SetMainCallback1(CB1_Overworld)+
 *     CB2_ReturnToField(): DISCRIMINANT `'warp' | 'resume'` handed to the harness, which
 *     runs the async tail (CB2_LoadMap = fresh load / CB2_ReturnToField = resume). */
export function CB2_ContinueSavedGame(): 'warp' | 'resume' {
  const d = fieldInitDeps();
  // FieldClearVBlankHBlankCallbacks(); — hardware link/interrupts/VBlank (no-op)
  StopMapMusic();
  ResetSafariZoneFlag_();
  if (d.save.gSaveFileStatus === d.save.SAVE_STATUS_ERROR)
    d.frontier.ResetWinStreaks();

  LoadSaveblockMapHeader();
  ClearDiveAndHoleWarps();
  const trainerHillMapId = d.trainerHill.GetCurrentTrainerHillMapId();
  if (gMapHeader?.mapLayoutId === LAYOUT_BATTLE_FRONTIER_BATTLE_PYRAMID_FLOOR)
    d.battlePyramid.LoadBattlePyramidFloorObjectEventScripts();
  else if (trainerHillMapId !== 0 && trainerHillMapId !== TRAINER_HILL_ENTRANCE)
    d.trainerHill.LoadTrainerHillFloorObjectEventScripts();
  else
    LoadSaveblockObjEventScripts();

  d.eom.UnfreezeObjectEvents();
  d.clock.DoTimeBasedEvents();
  UpdateMiscOverworldStates();
  if (gMapHeader?.mapLayoutId === LAYOUT_BATTLE_FRONTIER_BATTLE_PYRAMID_FLOOR)
    InitBattlePyramidMap(true);
  else if (trainerHillMapId !== 0)
    InitTrainerHillMap();
  else
    InitMapFromSavedGame();

  d.playTime.PlayTimeCounter_Start();
  d.script.ScriptContext_Init();
  d.script.UnlockPlayerFieldControls();
  d.matchCall.InitMatchCallCounters();
  if (d.loadSave.UseContinueGameWarp() === true) {
    d.loadSave.ClearContinueGameWarpStatus();
    SetWarpDestinationToContinueGameWarp();
    WarpIntoMap();
    d.tv.TryPutTodaysRivalTrainerOnAir();
    // SetMainCallback2(CB2_LoadMap) → discriminant (harness = fresh load of the destination).
    return 'warp';
  } else {
    d.tv.TryPutTodaysRivalTrainerOnAir();
    (globalThis as Record<string, unknown>).gFieldCallback = FieldCB_FadeTryShowMapPopup;
    // SetMainCallback1(CB1_Overworld) + CB2_ReturnToField() → discriminant (harness = resume).
    return 'resume';
  }
}
