// DisplayMonFrontSpriteInBox reads the picture's size from its header (LoadMonFrontSprite). The port hardcodes it
// per caller, and the renderer strides the sheet by that width: a wrong size scrambles the picture (note 368 §32).
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { ScriptCommand } from '../script/types';
import { getHiddenEventScript } from './hidden_events';

const ctx = { hasFlag: () => false, bag: {} as never, ownedCount: 0, facing: 'up' as const, step: { x: 1, y: 1 }, party: [], textId: 1 };

function pngTiles(url: string): { columns: number; rows: number } {
  const png = readFileSync(`static${url}`);
  return { columns: png.readUInt32BE(16) / 8, rows: png.readUInt32BE(20) / 8 };
}

it.each(['ROUTE15_GATE_LEFT_BINOCULARS', 'AERODACTYL_FOSSIL', 'KABUTOPS_FOSSIL', 'FAN_CLUB_PICTURE_1', 'FAN_CLUB_PICTURE_2'])(
  '%s gives the pop-up its picture\'s own size', scriptId => {
    const popups = (getHiddenEventScript(scriptId, ctx) ?? [])
      .filter((c): c is Extract<ScriptCommand, { type: 'monSpritePopup' }> => c.type === 'monSpritePopup');
    expect(popups).toHaveLength(1);
    const { url, dimensions } = popups[0]!.picture;
    expect({ columns: dimensions & 15, rows: dimensions >>> 4 }).toEqual(pngTiles(url));
  });
