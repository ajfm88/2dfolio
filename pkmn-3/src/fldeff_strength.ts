/**
 * fldeff_strength.ts — 1:1 mirror of `refs/pokeemeraude/src/fldeff_strength.c`.
 *
 * STRENGTH chain (HM04): party menu STRENGTH → SetUpFieldMove_Strength (party_menu.ts,
 * local Surf/Flash pattern) → gPostMenuFieldCallback = FieldCallback_Strength →
 * ScriptContext_SetupScript(EventScript_UseStrength) → `dofieldeffect
 * FLDEFF_USE_STRENGTH` → FldEff_UseStrength → task → waitstate signaled →
 * EventScript_ActivateStrength (setflag FLAG_SYS_USE_STRENGTH + "{STR_VAR_1}
 * used STRENGTH!"). The boulder PUSH is already ported (TryPushBoulder,
 * field_player_avatar.ts:1091).
 */

import { CreateFieldMoveTask } from './field_effect_helpers';
import { FieldEffectActiveListRemove } from './field_effect';
import { ScriptContext_Enable, ScriptContext_SetupScript } from './script';
import { GetMonData, gPlayerParty } from './pokemon';
import { MON_DATA_NICKNAME } from '../include/pokemon';
import { StringCopy, gStringVar1 } from './string_util';
import { encodeOwText } from './text';
import { setStringVar } from '../include/text';

/** 1:1 decomp `FLDEFF_USE_STRENGTH = 40` (include/constants/field_effects.h:44). */
const FLDEFF_USE_STRENGTH = 40;

/** 1:1 decomp `static void FieldCallback_Strength(void)` (fldeff_strength.c:30-34).
 *  gFieldEffectArguments[0] = the mon's slot (set on globalThis, read by
 *  FldEff_UseStrength). Exposed as `__FieldCallback_Strength` (Flash pattern,
 *  ESM party_menu ⇄ fldeff cycle guard). */
export function FieldCallback_Strength(): void {
  const g = globalThis as Record<string, unknown>;
  const args = (g.gFieldEffectArguments ?? (g.gFieldEffectArguments = [0, 0, 0, 0, 0, 0, 0, 0])) as number[];
  args[0] = ((g.__GetCursorSelectionMonId as (() => number) | undefined)?.() ?? 0);
  ScriptContext_SetupScript('EventScript_UseStrength');
}

/** 1:1 decomp `static void StartStrengthFieldEffect(void)` (fldeff_strength.c:45-49).
 *  "Just passes control back to EventScript_UseStrength". SignalWaitState =
 *  port pattern (waitstate native-poll, cf. fldeff_rocksmash.ts). */
function StartStrengthFieldEffect(): void {
  FieldEffectActiveListRemove(FLDEFF_USE_STRENGTH);
  ScriptContext_Enable();
  void import('./scrcmd').then(m => m.SignalWaitState());
}

/** 1:1 decomp `bool8 FldEff_UseStrength(void)` (fldeff_strength.c:36-43):
 *    taskId = CreateFieldMoveTask(); gTasks[taskId].data[8/9] = StartStrengthFieldEffect;
 *    GetMonNickname(&gPlayerParty[gFieldEffectArguments[0]], gStringVar1);
 *  GetMonNickname = GetMonData(NICKNAME)+StringGet_Nickname — charmap boundary. */
export function FldEff_UseStrength(): number {
  CreateFieldMoveTask(StartStrengthFieldEffect);
  const args = (globalThis as Record<string, unknown>).gFieldEffectArguments as number[] | undefined;
  const mon = gPlayerParty[args?.[0] ?? 0];
  if (mon) {
    const nick = GetMonData(mon, MON_DATA_NICKNAME) as string;
    StringCopy(gStringVar1, encodeOwText(nick));
    // byte-VM channel: the script's msgbox resolves {STR_VAR_1} via setStringVar
    // (two string-var systems — the decomp only has gStringVar1).
    setStringVar(1, nick);
  }
  return 0; // FALSE
}

// globalThis bridge (pattern __FieldCallback_Flash) for party_menu.SetUpFieldMove_Strength.
(globalThis as Record<string, unknown>).__FieldCallback_Strength = FieldCallback_Strength;
