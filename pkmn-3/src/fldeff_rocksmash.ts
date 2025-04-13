/**
 * fldeff_rocksmash.ts — 1:1 STRICT port (PARTIAL mirror) of `src/fldeff_rocksmash.c`.
 *
 * Source of truth: refs/pokeemeraude/src/fldeff_rocksmash.c
 *
 * INTERACTION branch (FACING an object event `OBJ_EVENT_GFX_BREAKABLE_ROCK`, script
 * `EventScript_RockSmash`, maps Route111/RusturfTunnel…): badge3 + checkpartymove MOVE_ROCK_SMASH
 * + msgbox + dofieldeffect FLDEFF_USE_ROCK_SMASH + waitstate + goto EventScript_SmashRock (the rock
 * breaks via `rock_smash_break` + removeobject + possibly `special RockSmashWildEncounter`).
 *
 * ⚠️ `CreateFieldMoveTask` (the common field-move task, decomp fldeff_rocksmash.c:48) currently lives
 * in game/field_effect_helpers.ts (with surf/cut) — placement debt (it should come back here).
 * We import it from there. The Cut on party-menu (`SetUpFieldMove_RockSmash`) = separate workstream.
 */

import type { DecompRuntime } from '../harness/runtime/decomp-runtime';
import { CreateFieldMoveTask } from './field_effect_helpers';
import { FieldEffectActiveListRemove } from './field_effect';
import { ScriptContext_Enable, ScriptContext_SetupScript } from './script';
import { PlaySE } from '../harness/runtime/decomp-globals';
import { SE_M_ROCK_THROW } from '../include/constants/songs';
import { GetXYCoordsOneStepInFrontOfPlayer, PlayerGetElevation } from './field_player_avatar';
import { GetObjectEventIdByPosition, gObjectEvents } from './event_object_movement';
import { VarSet } from './event_data';

/** 1:1 decomp `FLDEFF_USE_ROCK_SMASH = 37` (include/constants/field_effects.h). */
const FLDEFF_USE_ROCK_SMASH = 37;

/** 1:1 STRICT decomp `FieldMove_RockSmash` (fldeff_rocksmash.c):
 *    PlaySE(SE_M_ROCK_THROW);
 *    FieldEffectActiveListRemove(FLDEFF_USE_ROCK_SMASH);
 *    ScriptContext_Enable();
 *  `ScriptContext_Enable` resumes `EventScript_RockSmash` after the `waitstate` → `goto EventScript_SmashRock`.
 *  ⚠️ The port's `waitstate` (native-poll) ignores ScriptContext_Enable → we also signal via
 *  `SignalWaitState()` (= the port pattern, cf. fldeff_cut.ts). LAZY import of script-opcodes-special
 *  (heavy) to avoid the ESM/TDZ cycle. */
function FieldMove_RockSmash(): void {
  PlaySE(SE_M_ROCK_THROW);
  FieldEffectActiveListRemove(FLDEFF_USE_ROCK_SMASH);
  ScriptContext_Enable();
  void import('./scrcmd').then(m => m.SignalWaitState());
}

/** 1:1 STRICT decomp `static void FieldCallback_RockSmash(void)` (fldeff_rocksmash.c:144-148):
 *    gFieldEffectArguments[0] = GetCursorSelectionMonId();
 *    ScriptContext_SetupScript(EventScript_UseRockSmash);
 *  Set as `gPostMenuFieldCallback` by SetUpFieldMove_RockSmash (party-menu ROCK SMASH
 *  branch). Exposed as `__FieldCallback_RockSmash` (pattern __FieldCallback_Strength,
 *  ESM party_menu ⇄ fldeff cycle guard). EventScript_UseRockSmash already exists in the
 *  byte-VM (data/scripts/field_move_scripts.inc → scripts/_all.json). */
export function FieldCallback_RockSmash(): void {
  const g = globalThis as Record<string, unknown>;
  const args = (g.gFieldEffectArguments ?? (g.gFieldEffectArguments = [0, 0, 0, 0, 0, 0, 0, 0])) as number[];
  args[0] = ((g.__GetCursorSelectionMonId as (() => number) | undefined)?.() ?? 0);
  ScriptContext_SetupScript('EventScript_UseRockSmash');
}
(globalThis as Record<string, unknown>).__FieldCallback_RockSmash = FieldCallback_RockSmash;

/** 1:1 STRICT decomp `FldEff_UseRockSmash` (fldeff_rocksmash.c:150):
 *    u8 taskId = CreateFieldMoveTask();
 *    gTasks[taskId].data[8/9] = (u32)FieldMove_RockSmash;
 *    IncrementGameStat(GAME_STAT_USED_ROCK_SMASH);
 *    return FALSE;
 *  ⚠️ Minor DEBT: `IncrementGameStat(GAME_STAT_USED_ROCK_SMASH)` not ported (cosmetic stat). */
export function FldEff_UseRockSmash(_rt: DecompRuntime): number {
  CreateFieldMoveTask(FieldMove_RockSmash);
  return 0;  // FALSE
}

/** 1:1 STRICT decomp `bool8 CheckObjectGraphicsInFrontOfPlayer(u8 graphicsId)`
 *  (fldeff_rocksmash.c:30-46): object event on the tile in front of the player with the
 *  requested graphics → sets gSpecialVar_LastTalked (0x800F) + TRUE. `graphicsId`
 *  here = string key ('OBJ_EVENT_GFX_PUSHABLE_BOULDER'). The decomp goes
 *  through the global gPlayerFacingPosition — equivalent locals here (no other
 *  reader depends on the global between two calls). */
export function CheckObjectGraphicsInFrontOfPlayer(graphicsId: string): boolean {
  const { x, y } = GetXYCoordsOneStepInFrontOfPlayer();
  const elevation = PlayerGetElevation();
  const objEventId = GetObjectEventIdByPosition(x, y, elevation);
  const npc = gObjectEvents[objEventId];
  if (!npc || npc.graphicsId !== graphicsId) {
    return false;
  } else {
    VarSet(0x800F /* gSpecialVar_LastTalked */, npc.localId);
    return true;
  }
}

// globalThis bridge (pattern __PartyHasMonWithSurf): party_menu.SetUpFieldMove_Strength
// cannot import this module (ESM cycle party_menu ⇄ field/eom).
(globalThis as Record<string, unknown>).__CheckObjectGraphicsInFrontOfPlayer = CheckObjectGraphicsInFrontOfPlayer;
