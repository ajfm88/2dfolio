// FishingAnim pastes RedFishingTiles over Red's walking sheet (engine/overworld/player_animations.asm:383-397).
// Both are OBJ tiles under the same palette, so the pasted lower half must take the current map's colours,
// not the colours of whichever map the first cast happened on.
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { getPaletteColors } from '../renderer/palettes';
import { getMapPalette } from '../renderer';
import { createFishingPlayerSheet } from './fishing_visual';
import { host, loadMainBattleRig, mon, resetMainBattleRig, world } from '../test/main_battle_rig';

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => host.reset());

/** The opaque colours in the pasted rows (tiles $02, $06 and $0a: y 8-15, 24-31 and 40-47). */
function pastedColours(sheet: HTMLCanvasElement): Set<string> {
  const ctx = sheet.getContext('2d')!;
  const colours = new Set<string>();
  for (const top of [8, 24, 40]) {
    const data = ctx.getImageData(0, top, 16, 8).data;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] !== 0) colours.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
  }
  return colours;
}

it('colours the fishing tiles in each map\'s palette, matching the walking sheet they are pasted onto', async () => {
  for (const map of ['VermilionCity', 'FuchsiaCity', 'VermilionCity']) {
    await world(map, 10, 10, [mon()]);
    const palette = new Set((getPaletteColors(getMapPalette(map)) as unknown as number[][]).map(rgb => rgb.join(',')));
    const colours = pastedColours(createFishingPlayerSheet(host.player.walkingSpriteSheet!));
    expect(colours.size, map).toBeGreaterThan(0);
    expect([...colours].filter(colour => !palette.has(colour)), map).toEqual([]);
  }
  expect(getMapPalette('VermilionCity')).not.toBe(getMapPalette('FuchsiaCity'));
});
