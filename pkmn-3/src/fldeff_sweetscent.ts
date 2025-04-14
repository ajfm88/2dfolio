/**
 * fldeff_sweetscent.ts — 1:1 STRICT port (MIRROR) of `src/fldeff_sweetscent.c`.
 *
 * Source of truth: refs/pokeemeraude/src/fldeff_sweetscent.c
 *
 * SWEET SCENT (party-menu, outside battle): field move set → the screen flashes RED →
 * after 64 frames, a wild encounter is FORCED (SweetScentWildEncounter).
 * If no encounter is possible (no wild grass/water tile) → palette restored
 * + EventScript_FailSweetScent ("Looks like there's nothing here…").
 *
 * `SetUpFieldMove_SweetScent` + `FieldCallback_SweetScent` are defined in
 * party-screen.ts (ESM cycle guard: the UI module does not import this field graph)
 * and post `FieldEffectStart(FLDEFF_SWEET_SCENT)` → dispatch to FldEff_SweetScent below.
 */

import { BeginNormalPaletteFade } from './palette';
import type { DecompRuntime } from '../harness/runtime/decomp-runtime';
import type { DecompTask } from '../harness/runtime/decomp-runtime';
import { CreateFieldMoveTask } from './field_effect_helpers';
import { FieldEffectActiveListRemove } from './field_effect';
import { SetWeatherScreenFadeOut, SetWeatherPalStateIdle } from './field_weather';
import { SweetScentWildEncounter } from './wild_encounter';
import { GetPlayerAvatarSpriteId } from './field_player_avatar';
import { ScriptContext_SetupScript } from './script';
import { getRuntime, gPaletteDecompressionBuffer, BlendPalettes } from '../harness/runtime/decomp-globals';


/** 1:1 decomp `FLDEFF_SWEET_SCENT = 51` (include/constants/field_effects.h). */
const FLDEFF_SWEET_SCENT = 51;
/** 1:1 decomp `RGB_RED = RGB(31, 0, 0)` = 0x001F (BGR15). */
const RGB_RED = 0x001F;
/** Number of PLTT entries (= PLTT_SIZE/2, PaletteBuffer = 512 u16). */
const PLTT_ENTRIES = 512;

/** Copy gPlttBufferUnfaded -> gPaletteDecompressionBuffer (PaletteBuffer -> Uint16Array).
 *  = 1:1 decomp `CpuFastCopy(gPlttBufferUnfaded, gPaletteDecompressionBuffer, PLTT_SIZE)`.
 *  (The port's CpuFastCopy does not handle the PaletteBuffer wrapper → local .get/.set copy.) */
function _saveUnfadedToDecompBuffer(rt: DecompRuntime): void {
  for (let i = 0; i < PLTT_ENTRIES; i++) gPaletteDecompressionBuffer[i] = rt.gPlttBufferUnfaded.get(i);
}
/** Copy gPlttBufferFaded -> gPlttBufferUnfaded. = `CpuFastCopy(gPlttBufferFaded, gPlttBufferUnfaded, PLTT_SIZE)`. */
function _copyFadedToUnfaded(rt: DecompRuntime): void {
  for (let i = 0; i < PLTT_ENTRIES; i++) rt.gPlttBufferUnfaded.set(i, rt.gPlttBufferFaded.get(i));
}
/** Restore gPaletteDecompressionBuffer -> gPlttBufferUnfaded. = `CpuFastCopy(gPaletteDecompressionBuffer, gPlttBufferUnfaded, PLTT_SIZE)`. */
function _restoreDecompBufferToUnfaded(rt: DecompRuntime): void {
  for (let i = 0; i < PLTT_ENTRIES; i++) rt.gPlttBufferUnfaded.set(i, gPaletteDecompressionBuffer[i]);
}

/** Fade mask = all slots EXCEPT the player's OBJ palette (so that it
 *  stays visible during the red flash). 1:1 `~(1 << (gSprites[GetPlayerAvatarSpriteId()].oam.paletteNum + 16))`. */
function _fadeMaskExcludingPlayer(rt: DecompRuntime): number {
  // decomp: gSprites[spriteId].oam.paletteNum. Port: the OBJ palette lives in
  // the OAM entry (rt.gba.oam[oamIndex].paletteBank), not on DecompSprite.
  const sprite = rt.gSprites[GetPlayerAvatarSpriteId()];
  const palNum = sprite ? (rt.gba.oam[sprite.oamIndex]?.paletteBank ?? 0) : 0;
  return ~(1 << (palNum + 16));
}

/** 1:1 STRICT decomp `FailSweetScentEncounter` (fldeff_sweetscent.c:91):
 *    if (!gPaletteFade.active) {
 *        CpuFastCopy(gPaletteDecompressionBuffer, gPlttBufferUnfaded, PLTT_SIZE);
 *        SetWeatherPalStateIdle();
 *        ScriptContext_SetupScript(EventScript_FailSweetScent);
 *        DestroyTask(taskId);
 *    } */
function FailSweetScentEncounter(task: DecompTask): void {
  const rt = getRuntime();
  if (rt.gPaletteFade.active) return;
  _restoreDecompBufferToUnfaded(rt);
  SetWeatherPalStateIdle();
  ScriptContext_SetupScript('EventScript_FailSweetScent');
  rt.DestroyTask(task.taskId);
}

/** 1:1 STRICT decomp `TrySweetScentEncounter` (fldeff_sweetscent.c:71):
 *    if (!gPaletteFade.active) {
 *        ClearMirageTowerPulseBlendEffect();                   ← mirage_tower.c not ported (no-op outside Route 111)
 *        BlendPalettes(0x00000040, 8, RGB_RED);
 *        if (data[0] == 64) {
 *            data[0] = 0;
 *            if (SweetScentWildEncounter() == TRUE) DestroyTask(taskId);
 *            else { func = FailSweetScentEncounter; BeginNormalPaletteFade(..., 4, 8, 0, RGB_RED); TryStartMirageTowerPulseBlendEffect(); }
 *        } else data[0]++;
 *    } */
function TrySweetScentEncounter(task: DecompTask): void {
  const rt = getRuntime();
  if (rt.gPaletteFade.active) return;
  // ClearMirageTowerPulseBlendEffect(): mirage_tower.c not ported → no-op everywhere
  // except the MIRAGE TOWER dungeon (Route 111 desert). Documented, not stubbed.
  BlendPalettes(0x00000040, 8, RGB_RED);
  if (task.data[0] === 64) {
    task.data[0] = 0;
    if (SweetScentWildEncounter()) {
      rt.DestroyTask(task.taskId);
    } else {
      task.func = FailSweetScentEncounter;
      BeginNormalPaletteFade(_fadeMaskExcludingPlayer(rt), 4, 8, 0, RGB_RED);
      // TryStartMirageTowerPulseBlendEffect(): no-op (cf. above).
    }
  } else {
    task.data[0]++;
  }
}

/** 1:1 STRICT decomp `StartSweetScentFieldEffect` (fldeff_sweetscent.c:55):
 *    PlaySE(SE_M_SWEET_SCENT);                                  ← audio skip (BGM/SE rule)
 *    CpuFastCopy(gPlttBufferUnfaded, gPaletteDecompressionBuffer, PLTT_SIZE);
 *    CpuFastCopy(gPlttBufferFaded, gPlttBufferUnfaded, PLTT_SIZE);
 *    BeginNormalPaletteFade(~(1 << (playerPalNum + 16)), 4, 0, 8, RGB_RED);
 *    taskId = CreateTask(TrySweetScentEncounter, 0);
 *    gTasks[taskId].data[0] = 0;
 *    FieldEffectActiveListRemove(FLDEFF_SWEET_SCENT);
 *  Called by CreateFieldMoveTask AFTER the field move is set + show-mon. */
function StartSweetScentFieldEffect(): void {
  const rt = getRuntime();
  // PlaySE(SE_M_SWEET_SCENT): skip (audio rule — not requested by the user).
  _saveUnfadedToDecompBuffer(rt);
  _copyFadedToUnfaded(rt);
  BeginNormalPaletteFade(_fadeMaskExcludingPlayer(rt), 4, 0, 8, RGB_RED);
  const taskId = rt.CreateTask(TrySweetScentEncounter, 0);
  const task = rt.gTasks[taskId];
  if (task) task.data[0] = 0;
  FieldEffectActiveListRemove(FLDEFF_SWEET_SCENT);
}

/** 1:1 STRICT decomp `FldEff_SweetScent` (fldeff_sweetscent.c:43):
 *    SetWeatherScreenFadeOut();
 *    taskId = CreateFieldMoveTask();
 *    gTasks[taskId].data[8/9] = (u32)StartSweetScentFieldEffect;   // fn split in halves
 *    return FALSE;
 *  Port: `CreateFieldMoveTask(StartSweetScentFieldEffect)` (fn passed directly). */
export function FldEff_SweetScent(_rt: DecompRuntime): number {
  SetWeatherScreenFadeOut();
  CreateFieldMoveTask(StartSweetScentFieldEffect);
  return 0;  // FALSE
}
