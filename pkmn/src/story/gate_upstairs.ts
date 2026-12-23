// scripts/Route12Gate2F.asm:68-80, shared GateUpstairsScript_PrintIfFacingUp.
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler, type TextHandlerContext } from './text_handlers';

const print = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'keep' });

/** TextScriptEnd waits only when the player faces UP; the other facings return silently. */
export function gateUpstairsScriptPrintIfFacingUp(ctx: TextHandlerContext, program: string): ScriptCommand[] {
  if (ctx.facing !== 'up') return [];
  return displayTextID([print(program)], { autoBox: false, textId: ctx.textId });
}

/** Register the shared binocular helper for each upstairs gate's two background events. */
export function registerGateUpstairsBinoculars(
  map: string,
  entries: readonly { textId: number; program: string }[],
): void {
  for (const entry of entries)
    registerTextHandler(map, entry.textId, ctx => gateUpstairsScriptPrintIfFacingUp(ctx, entry.program));
}
