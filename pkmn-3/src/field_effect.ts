/**
 * field_effect.ts — 1:1 strict port of a minimal `field_effect.c` (= the FieldEffectStart
 * dispatcher + gFieldEffectArguments + common helpers).
 *
 * Source: refs/pokeemeraude/src/field_effect.c.
 *
 * The decomp has a complete system of ~50 field effects with bytecode script
 * dispatch (= `gFieldEffectScriptPointers[FLDEFF_X]`). Our port:
 *
 *   - `gFieldEffectArguments[8]`: array of global params (= u32 each).
 *     The movement/script actions set these args before `FieldEffectStart(id)`.
 *   - `FieldEffectStart(id)`: dispatcher that invokes the handler registered
 *     for `FLDEFF_X` (= our TS: Map<id, handler>).
 *
 * Effects ported 1:1 strict (= H3.4):
 *   - FLDEFF_EXCLAMATION_MARK_ICON (0)  → FldEff_ExclamationMarkIcon (game/trainer_see.ts)
 *   - FLDEFF_QUESTION_MARK_ICON (33)    → FldEff_QuestionMarkIcon (game/trainer_see.ts)
 *   - FLDEFF_HEART_ICON (46)            → FldEff_HeartIcon (game/trainer_see.ts)
 *
 * Explicit stub effects (= cascade not ported, marked as H3 debt):
 *   - FLDEFF_TREE_DISGUISE (28)         : tree sprite over an NPC.
 *   - FLDEFF_MOUNTAIN_DISGUISE (29)     : mountain sprite over an NPC.
 *   - FLDEFF_BERRY_TREE_GROWTH_SPARKLE (23) : sparkle anim on berry growth.
 *   - ~44 other effects (= shadow, reflection, fishing, sparkle dust, etc.).
 *
 * The emote/disguise movement actions call FieldEffectStart(FLDEFF_X)
 * directly after setting gFieldEffectArguments[0..3]. The port translates this as:
 * args[0..2] = localId/mapNum/mapGroup typically.
 */

import type { DecompRuntime, DecompSprite } from '../harness/runtime/decomp-runtime';
import { MAX_SPRITES } from '../harness/runtime/decomp-runtime';
import { GetSpritePaletteTagByPaletteNum, FreeSpritePaletteByTag, TAG_NONE, DestroySprite } from './sprite';
import { FldEff_ExclamationMarkIcon, FldEff_QuestionMarkIcon, FldEff_HeartIcon } from './trainer_see';
import {
  FldEff_SandPile, FldEff_HotSpringsWater, FldEff_Ripple, FldEff_ShortGrass, FldEff_Bubbles,
  FldEff_Splash, FldEff_FeetInFlowingWater,
  FldEff_JumpTallGrass, FldEff_JumpLongGrass, FldEff_JumpSmallSplash, FldEff_JumpBigSplash,
  FldEff_Ash, FldEff_AshLaunch, FldEff_AshPuff, LoadAshLaunchPuffFieldEffectPalette,
  FldEff_BerryTreeGrowthSparkle, FldEff_Sparkle,
  ShowTreeDisguiseFieldEffect, ShowMountainDisguiseFieldEffect, ShowSandDisguiseFieldEffect,
  FldEff_TallGrass, FldEff_LongGrass, FldEff_Dust,
  FldEff_SandFootprints, FldEff_DeepSandFootprints, FldEff_BikeTireTracks,
  FldEff_SurfBlob, FldEff_UseSurf, FldEff_UseWaterfall, FldEff_UseDive,
  FldEff_UnusedGrass, FldEff_UnusedGrass2, FldEff_UnusedSand, FldEff_WaterSurfacing,
  FldEff_Shadow, FldEff_PokecenterHeal, FldEff_HallOfFameRecord,
  FldEff_FieldMoveShowMon, FldEff_FieldMoveShowMonInit,
  FldEff_UseFly, FldEff_FlyIn, FldEff_NPCFlyOut,
  LoadGeneralFieldEffectPalette, LoadSmallSparkleFieldEffectPalette, LoadPokeballGlowFieldEffectPalette,
  LoadHofMonitorFieldEffectPalette,
} from './field_effect_helpers';
import { FldEff_UseCutOnTree, FldEff_UseCutOnGrass, FldEff_CutGrass, LoadCutGrassFieldEffectPalette } from './fldeff_cut';
import { FldEff_UseRockSmash } from './fldeff_rocksmash';
import { FldEff_UseStrength } from './fldeff_strength';
import { FldEff_SweetScent } from './fldeff_sweetscent';
import { FldEff_UseTeleport } from './fldeff_teleport';
import { FldEff_UseDig } from './fldeff_dig';
// Side effect: loads game/fldeff_flash.ts → exposes __FieldCallback_Flash on
// globalThis (the FLASH move has NO FLDEFF dispatch — FldEff_UseFlash is a
// field-move task callback, not a FieldEffectStart, cf. fldeff_flash.c:87).
import './fldeff_flash';
// (Former side-effect import './engine/field/fly-field-move': the historical FLY
// path REMOVED — FLY goes through party_menu case FIELD_MOVE_FLY → CB2_OpenFlyMap
// → ReturnToFieldFromFlyMapSelect → FieldCallback_UseFly/Task_UseFly 1:1,
// field_effect_helpers.)

/** 1:1 decomp `gFieldEffectArguments[8]` (field_effect.c:24). Global params
 *  for FieldEffectStart, set by the caller before FieldEffectStart(id). */
// ⚠️ ONE SINGLE shared global. This buffer is ALSO written by the script opcode
// `setfieldeffectargument` (engine/script/script-opcodes-fieldeffect.ts) BEFORE `dofieldeffect`:
// both modules MUST reference the SAME array, otherwise the HM mon slot set by the script
// (e.g. `setfieldeffectargument 0, VAR_RESULT` in EventScript_UseSurf) does NOT reach FldEff_UseSurf
// → tMonId stays invalid (255) → FldEff_FieldMoveShowMonInit reads gPlayerParty[255]=undefined = freeze.
// Adopt-or-create via globalThis (no static import between game/ and the script engine → no
// ESM cycle; the first of the two modules loaded creates the array, the other adopts it).
const _sharedFieldEffectArgs: number[] =
  ((globalThis as Record<string, unknown>).gFieldEffectArguments as number[] | undefined) ?? new Array(8).fill(0);
(globalThis as Record<string, unknown>).gFieldEffectArguments = _sharedFieldEffectArgs;
export const gFieldEffectArguments: number[] = _sharedFieldEffectArgs;

/** 1:1 decomp `FLDEFF_*` constants (include/constants/field_effects.h). */
export const FLDEFF_EXCLAMATION_MARK_ICON      = 0;
export const FLDEFF_USE_CUT_ON_GRASS           = 1;
export const FLDEFF_USE_CUT_ON_TREE            = 2;
export const FLDEFF_CUT_GRASS                  = 58;
export const FLDEFF_SHADOW                     = 3;
export const FLDEFF_TALL_GRASS                 = 4;
export const FLDEFF_RIPPLE                     = 5;
export const FLDEFF_ASH                        = 7;
export const FLDEFF_SURF_BLOB                  = 8;
export const FLDEFF_USE_SURF                   = 9;
export const FLDEFF_DUST                       = 10;
export const FLDEFF_JUMP_TALL_GRASS            = 12;
export const FLDEFF_SAND_FOOTPRINTS            = 13;
export const FLDEFF_JUMP_BIG_SPLASH            = 14;
export const FLDEFF_SPLASH                     = 15;
export const FLDEFF_JUMP_SMALL_SPLASH          = 16;
export const FLDEFF_LONG_GRASS                 = 17;
export const FLDEFF_JUMP_LONG_GRASS            = 18;
export const FLDEFF_UNUSED_GRASS               = 19;
export const FLDEFF_UNUSED_GRASS_2             = 20;
export const FLDEFF_UNUSED_SAND                = 21;
export const FLDEFF_WATER_SURFACING            = 22;
export const FLDEFF_BERRY_TREE_GROWTH_SPARKLE  = 23;
export const FLDEFF_DEEP_SAND_FOOTPRINTS       = 24;
export const FLDEFF_TREE_DISGUISE              = 28;
export const FLDEFF_MOUNTAIN_DISGUISE          = 29;
export const FLDEFF_SAND_DISGUISE              = 36;
export const FLDEFF_QUESTION_MARK_ICON         = 33;
export const FLDEFF_FEET_IN_FLOWING_WATER      = 34;
export const FLDEFF_BIKE_TIRE_TRACKS           = 35;
export const FLDEFF_SAND_PILE                  = 39;
export const FLDEFF_SHORT_GRASS                = 41;
export const FLDEFF_USE_ROCK_SMASH             = 37;
export const FLDEFF_SWEET_SCENT                = 51;
export const FLDEFF_USE_TELEPORT               = 63;
export const FLDEFF_USE_DIG                    = 38;
export const FLDEFF_HOT_SPRINGS_WATER          = 42;
export const FLDEFF_USE_WATERFALL              = 43;
export const FLDEFF_USE_STRENGTH               = 40;
export const FLDEFF_USE_DIVE                   = 44;
export const FLDEFF_HEART_ICON                 = 46;
export const FLDEFF_BUBBLES                    = 53;
export const FLDEFF_SPARKLE                    = 54;
export const FLDEFF_POKECENTER_HEAL            = 25;
export const FLDEFF_HALL_OF_FAME_RECORD        = 62;
export const FLDEFF_FIELD_MOVE_SHOW_MON        = 6;
export const FLDEFF_FIELD_MOVE_SHOW_MON_INIT   = 59;
export const FLDEFF_NPCFLY_OUT                 = 30;
export const FLDEFF_USE_FLY                    = 31;
export const FLDEFF_FLY_IN                     = 32;
export const FLDEFF_ASH_PUFF                   = 49;
export const FLDEFF_ASH_LAUNCH                 = 50;

/** Runtime captured to pass to the handlers that need rt. Set by the scene at boot. */
let _activeRuntime: DecompRuntime | null = null;

export function SetFieldEffectRuntime(rt: DecompRuntime): void {
  _activeRuntime = rt;
}

/** 1:1 decomp `FieldEffectFreePaletteIfUnused(u8 paletteNum)` (field_effect.c:832):
 *  frees the OBJ palette slot ONLY IF NO in-use sprite carries it any more.
 *
 *  ⚠️ Naturally SAFE for the RESERVED slots [0,12): `FreeSpritePaletteByTag` →
 *  `IndexOfSpritePaletteTag` only scans [gReservedSpritePaletteCount, 16) → a reserved slot
 *  (blob→0, emote→0, heart→2, NPC palettes) is INVISIBLE → free = no-op (1:1 decomp). So it
 *  ONLY actually frees the dynamic slots [12,16) (GENERAL_0/1, small sparkle…) once no sprite
 *  uses them any more → the dynamic zone breathes like the decomp (future-proof). */
export function FieldEffectFreePaletteIfUnused(rt: DecompRuntime, paletteNum: number): void {
  const tag = GetSpritePaletteTagByPaletteNum(paletteNum);
  if (tag === TAG_NONE) return;
  // 1:1 decomp: if another in-use sprite carries this paletteNum → do not free.
  // 1:1 decomp: loop indexed over the MAX_SPRITES fixed slots (gSprites[i]).
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = rt.gSprites[i];
    if (s === undefined || !s.inUse) continue;
    const oam = rt.gba.oam[s.oamIndex];
    if (oam && oam.paletteBank === paletteNum) return;
  }
  FreeSpritePaletteByTag(tag);
}

/** 1:1 decomp `FieldEffectFreeGraphicsResources(struct Sprite *sprite)` (field_effect.c:803):
 *  reads the paletteNum BEFORE DestroySprite, destroys, then frees the palette if unused.
 *
 *  ⚠️ ACCEPTED DEVIATION: we do NOT free the tiles (`FieldEffectFreeTilesIfUnused`) — our sheets
 *  are preloaded RESIDENT (LoadSpriteSheet once, NOT via FieldEffectScript_LoadTiles);
 *  freeing them would orphan the `_xTileStart`. Only the PALETTES saturate [12,16). */
export function FieldEffectFreeGraphicsResources(rt: DecompRuntime, sprite: DecompSprite): void {
  const oam = rt.gba.oam[sprite.oamIndex];
  const paletteNum = oam ? oam.paletteBank : 0xFF;
  DestroySprite(sprite.spriteId);
  FieldEffectFreePaletteIfUnused(rt, paletteNum);
}

/** 1:1 decomp `FieldEffectStop(sprite, fieldEffectId)` (field_effect.c:380):
 *    FieldEffectFreeGraphicsResources(sprite);   // free palette if no user remains
 *    FieldEffectActiveListRemove(fieldEffectId);
 *  Called by the UpdateXFieldEffect functions of field_effect_helpers.ts when the effect ends. */
export function FieldEffectStop(rt: DecompRuntime, sprite: DecompSprite, fieldEffectId: number): void {
  FieldEffectFreeGraphicsResources(rt, sprite);
  FieldEffectActiveListRemove(fieldEffectId);
}

/** 1:1 decomp `FieldEffectStart(id)` (field_effect.c:172):
 *    return gFieldEffectScriptPointers[id](&gFieldEffectArguments[0]);
 *
 *  Our TS: dispatcher Map<id, handler>. Returns sprite ID (= MAX_SPRITES
 *  if no sprite was spawned, otherwise the numeric spriteId).
 *
 *  Used by MovementAction_Emote* / Disguise / BerryTreeGrowth sparkle / etc. */
// Exposes `FieldEffectStart` to the script runtime: the `dofieldeffect` opcode (1:1 decomp
// `ScrCmd_dofieldeffect`, scrcmd.c:1973 → `FieldEffectStart(id)`) reads it via `globalThis.FieldEffectStart`.
// Without this exposure, the scripted field moves (Surf/Cut/Fly/Strength/Rock Smash…) were SKIPPED
// (the opcode warns "FieldEffectStart not exposed"). The dispatcher gracefully handles the unported FLDEFFs.
(globalThis as Record<string, unknown>).FieldEffectStart = FieldEffectStart;

// ════════════════════════════════════════════════════════════════════════════
//  1:1 decomp `FieldEffectScript` bytecode (field_effect.c:166-805 + data/field_effect_scripts.s)
//  Decomp: `FieldEffectStart(id)` = `while (gFieldEffectScriptFuncs[*script](&script, &val))`,
//  where `gFieldEffectScriptPointers[id]` is a bytecode (opcodes loadtiles/loadfadedpal/loadpal/
//  callnative/end/loadgfx_callnative/loadtiles_callnative/loadfadedpal_callnative).
//  Our port: the scripts are arrays of commands (the sheet/pal/native ptrs become JS thunks).
//  FieldEffectStart runs the script if it exists (MIGRATED effects), otherwise it falls back
//  to the if-chain dispatcher (effects not yet migrated — incremental migration, dual-path).
//  `loadtiles` is NOT ported: our sheets are preloaded RESIDENT (LoadSpriteSheet, ≠
//  FieldEffectScript_LoadTiles) — documented deviation, the tiles do not saturate.
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 commands of `gFieldEffectScriptFuncs[]` (field_effect.c:274). `loadfadedpal`/`loadpal`
 *  carry a thunk that loads the palette (LoadSpritePalette[+weather], deduplicated); `callnative`
 *  carries the native function FldEff_X. The FldEff then reads the slot via IndexOfSpritePaletteTag
 *  (= 1:1 resolution of `template.paletteTag`). */
type FieldEffectScriptCmd =
  | { op: 'loadfadedpal'; loadPal: () => number }   // 1:1 FieldEffectScript_LoadFadedPalette (field_effect.c:781)
  | { op: 'loadpal'; loadPal: () => number }        // 1:1 FieldEffectScript_LoadPalette (field_effect.c:789, without weather)
  | { op: 'callnative'; native: (rt: DecompRuntime) => number }  // 1:1 FieldEffectScript_CallNative (field_effect.c:795)
  | { op: 'end' };                                  // 1:1 FieldEffectCmd_end (field_effect.c:734)

/** 1:1 `gFieldEffectScriptPointers[]` (data/field_effect_scripts.s) — entries MIGRATED to the bytecode.
 *  GENERAL family (`field_eff_loadfadedpal_callnative GENERAL_N, FldEff_X`). The G0/G1 are 1:1
 *  the decomp scripts. Effects absent from this table go through the if-chain dispatcher. */
const gFieldEffectScriptPointers: Partial<Record<number, FieldEffectScriptCmd[]>> = {
  [FLDEFF_TALL_GRASS]:           [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(1) }, { op: 'callnative', native: FldEff_TallGrass }, { op: 'end' }],
  [FLDEFF_LONG_GRASS]:           [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(1) }, { op: 'callnative', native: FldEff_LongGrass }, { op: 'end' }],
  [FLDEFF_SHORT_GRASS]:          [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(1) }, { op: 'callnative', native: FldEff_ShortGrass }, { op: 'end' }],
  [FLDEFF_RIPPLE]:               [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(1) }, { op: 'callnative', native: FldEff_Ripple }, { op: 'end' }],
  [FLDEFF_ASH]:                  [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(1) }, { op: 'callnative', native: FldEff_Ash }, { op: 'end' }],
  // 1:1 data/field_effect_scripts.s:274/278 `field_eff_loadfadedpal_callnative gSpritePalette_Ash, FldEff_Ash{Puff,Launch}`.
  //   (geyser/ash puff of the Lavaridge Gym; OWN palette FLDEFF_PAL_TAG_ASH).
  [FLDEFF_ASH_PUFF]:             [{ op: 'loadfadedpal', loadPal: LoadAshLaunchPuffFieldEffectPalette }, { op: 'callnative', native: FldEff_AshPuff }, { op: 'end' }],
  [FLDEFF_ASH_LAUNCH]:           [{ op: 'loadfadedpal', loadPal: LoadAshLaunchPuffFieldEffectPalette }, { op: 'callnative', native: FldEff_AshLaunch }, { op: 'end' }],
  [FLDEFF_HOT_SPRINGS_WATER]:    [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(1) }, { op: 'callnative', native: FldEff_HotSpringsWater }, { op: 'end' }],
  [FLDEFF_DUST]:                 [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_Dust }, { op: 'end' }],
  [FLDEFF_SAND_FOOTPRINTS]:      [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_SandFootprints }, { op: 'end' }],
  [FLDEFF_DEEP_SAND_FOOTPRINTS]: [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_DeepSandFootprints }, { op: 'end' }],
  [FLDEFF_BIKE_TIRE_TRACKS]:     [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_BikeTireTracks }, { op: 'end' }],
  [FLDEFF_JUMP_TALL_GRASS]:      [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(1) }, { op: 'callnative', native: FldEff_JumpTallGrass }, { op: 'end' }],
  [FLDEFF_JUMP_LONG_GRASS]:      [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(1) }, { op: 'callnative', native: FldEff_JumpLongGrass }, { op: 'end' }],
  [FLDEFF_JUMP_BIG_SPLASH]:      [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_JumpBigSplash }, { op: 'end' }],
  [FLDEFF_JUMP_SMALL_SPLASH]:    [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_JumpSmallSplash }, { op: 'end' }],
  [FLDEFF_SPLASH]:               [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_Splash }, { op: 'end' }],
  [FLDEFF_FEET_IN_FLOWING_WATER]:[{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_FeetInFlowingWater }, { op: 'end' }],
  [FLDEFF_SAND_PILE]:            [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_SandPile }, { op: 'end' }],
  [FLDEFF_BUBBLES]:              [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_Bubbles }, { op: 'end' }],

  // ── Emotes (trainer_see.c): !/? = `callnative` (TAG_NONE→slot 0); heart = `loadfadedpal_callnative
  //    GENERAL_0` then FldEff_HeartIcon forces paletteNum=2 (1:1 — the GENERAL_0 palette is loaded
  //    as a side effect, the heart uses slot 2). ──
  [FLDEFF_EXCLAMATION_MARK_ICON]: [{ op: 'callnative', native: FldEff_ExclamationMarkIcon }, { op: 'end' }],
  [FLDEFF_QUESTION_MARK_ICON]:    [{ op: 'callnative', native: FldEff_QuestionMarkIcon }, { op: 'end' }],
  [FLDEFF_HEART_ICON]:            [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_HeartIcon }, { op: 'end' }],

  // ── Effects with their OWN palette/fixed slot (`callnative` alone in the decomp): the FldEff manages its palette
  //    (blob→slot 0; berry sparkle/disguise→on-demand own palette, accepted deviation). ──
  [FLDEFF_TREE_DISGUISE]:         [{ op: 'callnative', native: ShowTreeDisguiseFieldEffect }, { op: 'end' }],
  [FLDEFF_MOUNTAIN_DISGUISE]:     [{ op: 'callnative', native: ShowMountainDisguiseFieldEffect }, { op: 'end' }],
  [FLDEFF_SAND_DISGUISE]:         [{ op: 'callnative', native: ShowSandDisguiseFieldEffect }, { op: 'end' }],
  [FLDEFF_BERRY_TREE_GROWTH_SPARKLE]: [{ op: 'callnative', native: FldEff_BerryTreeGrowthSparkle }, { op: 'end' }],
  // Generic sparkle : 1:1 `loadfadedpal_callnative gSpritePalette_SmallSparkle, FldEff_Sparkle`.
  [FLDEFF_SPARKLE]:               [{ op: 'loadfadedpal', loadPal: LoadSmallSparkleFieldEffectPalette }, { op: 'callnative', native: FldEff_Sparkle }, { op: 'end' }],
  [FLDEFF_SURF_BLOB]:             [{ op: 'callnative', native: FldEff_SurfBlob }, { op: 'end' }],

  // ── Field moves (`callnative` alone): create a task (surf mount / cut / etc.). ──
  [FLDEFF_USE_SURF]:              [{ op: 'callnative', native: FldEff_UseSurf }, { op: 'end' }],
  [FLDEFF_USE_WATERFALL]:         [{ op: 'callnative', native: FldEff_UseWaterfall }, { op: 'end' }],
  [FLDEFF_USE_DIVE]:              [{ op: 'callnative', native: FldEff_UseDive }, { op: 'end' }],
  // 1:1 data/field_effect_scripts.s:80 `field_eff_callnative FldEff_UseCutOnGrass` (Cut party-menu on grass).
  [FLDEFF_USE_CUT_ON_GRASS]:      [{ op: 'callnative', native: FldEff_UseCutOnGrass }, { op: 'end' }],
  [FLDEFF_USE_CUT_ON_TREE]:       [{ op: 'callnative', native: FldEff_UseCutOnTree }, { op: 'end' }],
  // 1:1 data/field_effect_scripts.s:310 `field_eff_loadfadedpal_callnative gSpritePalette_CutGrass, FldEff_CutGrass`.
  [FLDEFF_CUT_GRASS]:             [{ op: 'loadfadedpal', loadPal: LoadCutGrassFieldEffectPalette }, { op: 'callnative', native: FldEff_CutGrass }, { op: 'end' }],
  [FLDEFF_USE_ROCK_SMASH]:        [{ op: 'callnative', native: FldEff_UseRockSmash }, { op: 'end' }],
  [FLDEFF_USE_STRENGTH]:          [{ op: 'callnative', native: FldEff_UseStrength }, { op: 'end' }],
  [FLDEFF_SWEET_SCENT]:           [{ op: 'callnative', native: FldEff_SweetScent }, { op: 'end' }],
  [FLDEFF_USE_TELEPORT]:          [{ op: 'callnative', native: FldEff_UseTeleport }, { op: 'end' }],
  [FLDEFF_USE_DIG]:               [{ op: 'callnative', native: FldEff_UseDig }, { op: 'end' }],
  [FLDEFF_SHADOW]:                [{ op: 'callnative', native: FldEff_Shadow }, { op: 'end' }],

  // ── Field Move Show Mon (field_effect.c:2570/2584): SHARED anim of the HMs (the mon appears +
  //    cry). 1:1 `gFieldEffectScript_FieldMoveShowMon` / `…Init` (field_effect_scripts.s:100/314)
  //    = `field_eff_callnative` alone. INIT reads the party then launches SHOW_MON. Unblocks the mon-show
  //    of Surf/Cut/Fly/Strength/Waterfall/Dive (which were waiting for this effect in the active list). ──
  [FLDEFF_FIELD_MOVE_SHOW_MON]:      [{ op: 'callnative', native: FldEff_FieldMoveShowMon }, { op: 'end' }],
  [FLDEFF_FIELD_MOVE_SHOW_MON_INIT]: [{ op: 'callnative', native: FldEff_FieldMoveShowMonInit }, { op: 'end' }],

  // ── FLY (field_effect.c:3118/3163/3454): the bird carries (USE_FLY) / drops (FLY_IN) the player,
  //    or carries an NPC (NPCFLY_OUT). `callnative` alone → creates the animation task. ──
  [FLDEFF_USE_FLY]:    [{ op: 'callnative', native: FldEff_UseFly }, { op: 'end' }],
  [FLDEFF_FLY_IN]:     [{ op: 'callnative', native: FldEff_FlyIn }, { op: 'end' }],
  [FLDEFF_NPCFLY_OUT]: [{ op: 'callnative', native: FldEff_NPCFlyOut }, { op: 'end' }],

  // ── « Dead » effects (0 callers in Emerald) + WaterSurfacing (dive): `loadfadedpal_callnative GENERAL_N`. ──
  [FLDEFF_UNUSED_GRASS]:          [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(1) }, { op: 'callnative', native: FldEff_UnusedGrass }, { op: 'end' }],
  [FLDEFF_UNUSED_GRASS_2]:        [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(1) }, { op: 'callnative', native: FldEff_UnusedGrass2 }, { op: 'end' }],
  [FLDEFF_UNUSED_SAND]:           [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_UnusedSand }, { op: 'end' }],
  [FLDEFF_WATER_SURFACING]:       [{ op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_WaterSurfacing }, { op: 'end' }],

  // ── PokéCenter heal (field_effect.c:1010): 1:1 `gFieldEffectScript_PokeCenterHeal`
  //    (field_effect_scripts.s:176) = loadfadedpal pokeball_glow + loadfadedpal general_0 + callnative.
  //    The 1st loadfadedpal loads the pulsing palette (FLDEFF_PAL_TAG_POKEBALL_GLOW), the 2nd loads
  //    GENERAL_0 (the monitor's palette). Unblocks the nurse heal (waitfieldeffect no longer freezes). ──
  [FLDEFF_POKECENTER_HEAL]:       [{ op: 'loadfadedpal', loadPal: LoadPokeballGlowFieldEffectPalette }, { op: 'loadfadedpal', loadPal: () => LoadGeneralFieldEffectPalette(0) }, { op: 'callnative', native: FldEff_PokecenterHeal }, { op: 'end' }],

  // ── Hall of Fame record (field_effect.c:1066): 1:1 `gFieldEffectScript_HallOfFameRecord`
  //    (field_effect_scripts.s:326) = loadfadedpal pokeball_glow (pulsing palette SHARED with PokéCenter)
  //    + loadfadedpal_callnative hof_monitor. Unblocks the Hall of Fame: WITHOUT it, `waitfieldeffect 62`
  //    froze forever BEFORE GameClear (id 62 stayed in the active list, never removed). ──
  [FLDEFF_HALL_OF_FAME_RECORD]:   [{ op: 'loadfadedpal', loadPal: LoadPokeballGlowFieldEffectPalette }, { op: 'loadfadedpal', loadPal: LoadHofMonitorFieldEffectPalette }, { op: 'callnative', native: FldEff_HallOfFameRecord }, { op: 'end' }],
};

/** 1:1 decomp interpretation loop of `FieldEffectStart` (field_effect.c:166):
 *  `while (gFieldEffectScriptFuncs[*script](&script, &val)); return val;`. */
function _runFieldEffectScript(rt: DecompRuntime, script: FieldEffectScriptCmd[]): number {
  let val = 0;
  for (const cmd of script) {
    if (cmd.op === 'end') break;                       // FieldEffectCmd_end → FALSE (exits the loop)
    else if (cmd.op === 'loadfadedpal') cmd.loadPal(); // FieldEffectScript_LoadFadedPalette
    else if (cmd.op === 'loadpal') cmd.loadPal();      // FieldEffectScript_LoadPalette
    else if (cmd.op === 'callnative') val = cmd.native(rt); // FieldEffectScript_CallNative
  }
  return val;
}

export function FieldEffectStart(id: number): number {
  const rt = _activeRuntime;
  if (!rt) {
    console.warn(`[FieldEffectStart] no active runtime — effect id=${id} skipped`);
    return 64;  // MAX_SPRITES sentinel
  }

  // 1:1 STRICT decomp `FieldEffectStart` (field_effect.c:697): the FIRST thing is
  // `FieldEffectActiveListAdd(id)` — the effect enters the active list. This is what makes
  // `FieldEffectActiveListContains(id)` hold for the duration of the anim, and the HM sequences wait
  // (e.g. SurfFieldEffect_JumpOnSurfBlob waits for `!Contains(SHOW_MON)` BEFORE jumping onto the blob).
  // Each effect REMOVES itself (FieldEffectStop/…Remove in its sprite callback / its task End).
  // ⚠️ BEFORE: only the `dofieldeffect` opcode added → a DIRECT FieldEffectStart (show-mon from
  // surf/cut/…) never added → the gate did not hold → the character chained the HM during the anim.
  FieldEffectActiveListAdd(id);

  // 1:1 decomp `FieldEffectStart`: runs the bytecode `gFieldEffectScriptPointers[id]`.
  // ALL the ported FLDEFFs are in the table (the old if-chain dispatcher has been removed).
  const script = gFieldEffectScriptPointers[id];
  if (script) return _runFieldEffectScript(rt, script);

  // FLDEFF absent from the table = effect not yet ported (debt: RayquazaSpotlight, etc.).
  // The warn helps spot a trigger that was reached (fires rarely, specific maps).
  console.warn(`[FieldEffectStart] FLDEFF id=${id} not yet ported — debt R3`);
  return 64;
}

/** Reset the arguments to 0 — called by some post-exec handlers. */
export function ClearFieldEffectArguments(): void {
  for (let i = 0; i < 8; i++) gFieldEffectArguments[i] = 0;
}

// ─── Active list 1:1 decomp (field_effect.c:236 + 846-886) ──────────────────
// Moved here from `engine/field/field-effect-active-list.ts` (mirror unification):
// in the decomp, sActiveList lives IN field_effect.c. The ESM cycle
// field_effect ↔ field_effect_helpers is harmless here: the `function`
// declarations are hoisted and sActiveList is only read at runtime.

/** 1:1 decomp `static u8 sActiveList[32]` (field_effect.c:236). 0xFF = empty slot. */
const FIELD_EFFECT_COUNT = 32;
const sActiveList = new Uint8Array(FIELD_EFFECT_COUNT).fill(0xFF);

/** 1:1 decomp `FieldEffectActiveListClear` (field_effect.c:846-851). */
export function FieldEffectActiveListClear(): void {
  for (let i = 0; i < sActiveList.length; i++) {
    sActiveList[i] = 0xFF;
  }
}

/** 1:1 decomp `FieldEffectActiveListAdd` (field_effect.c:853-864): inserts into
 *  the first 0xFF slot found. If the list is full (32 active effects), silently
 *  dropped (= decomp behavior). */
export function FieldEffectActiveListAdd(id: number): void {
  for (let i = 0; i < sActiveList.length; i++) {
    if (sActiveList[i] === 0xFF) {
      sActiveList[i] = id;
      return;
    }
  }
}

/** 1:1 decomp `FieldEffectActiveListRemove` (field_effect.c:866-877): removes the
 *  FIRST occurrence of id (= decomp behavior, no compact array). */
export function FieldEffectActiveListRemove(id: number): void {
  for (let i = 0; i < sActiveList.length; i++) {
    if (sActiveList[i] === id) {
      sActiveList[i] = 0xFF;
      return;
    }
  }
}

/** 1:1 decomp `FieldEffectActiveListContains` (field_effect.c:879-886). */
export function FieldEffectActiveListContains(id: number): boolean {
  for (let i = 0; i < sActiveList.length; i++) {
    if (sActiveList[i] === id) return true;
  }
  return false;
}
