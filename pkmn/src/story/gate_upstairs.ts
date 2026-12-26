// scripts/Route12Gate2F.asm:68-80, shared GateUpstairsScript_PrintIfFacingUp.
// Facing up it calls PrintText, which opens its own MESSAGE_BOX (home/window.asm:281-289) even on these maps,
// where DisableAutoTextBoxDrawing has DisplayTextIDInit skip the first border.
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler, type TextHandlerContext } from './text_handlers';

const print = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'new' });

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
