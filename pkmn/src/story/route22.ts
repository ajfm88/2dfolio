// scripts/Route22.asm and Route22_2.asm: direct rival talk shares the scene's text IDs.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';

export type Route22RivalNumber = 1 | 2;

function beatEvent(rival: Route22RivalNumber): string {
  return `BEAT_ROUTE22_RIVAL_${rival === 1 ? '1ST' : '2ND'}_BATTLE`;
}

/** DisplayTextID for direct talk and the matching before/after line in the scripted battle. */
export function route22RivalText(rival: Route22RivalNumber, beaten: boolean, playerFacing?: 'down' | 'left'): ScriptCommand[] {
  const suffix = beaten ? 'AfterBattle' : 'BeforeBattle';
  return displayTextID([{ type: 'printText', program: `Route22Rival${suffix}Text${rival}` }], { textId: rival, playerFacing });
}

function rivalTalk(ctx: TextHandlerContext, rival: Route22RivalNumber): ScriptCommand[] {
  return route22RivalText(rival, ctx.hasFlag(beatEvent(rival)));
}

registerTextHandler('Route22', 1, ctx => rivalTalk(ctx, 1));
registerTextHandler('Route22', 2, ctx => rivalTalk(ctx, 2));
