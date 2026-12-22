import { readFileSync } from 'node:fs';
import { vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }));
import type { MapData } from '../core/types';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { resolveLastMap, EXTRACTABLE_MAPS } from '../rom/extractors/maps';
import { updateOverworld } from './overworld_controller';
import { host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { step } from '../test/route7_route8_test_helpers';
import { pinOverworldRandom } from '../test/overworld_random_pin';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const live = host as typeof host & { textBox: { isWaitingForInput: boolean } };

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());

describe('D4 checkpoint-02 Prize Room map', () => {
  it('loads the extracted lobby, resolves its city warp, and keeps its signs and sprites in ROM order', () => {
    const room = map('GameCornerPrizeRoom');
    expect(EXTRACTABLE_MAPS.GameCornerPrizeRoom).toBe(0x89);
    expect([room.width, room.height, room.tileset]).toEqual([5, 4, 'LOBBY']);
    expect(room.warps).toEqual([
      { x: 4, y: 7, destMap: 'CeladonCity', destWarpId: 9 },
      { x: 5, y: 7, destMap: 'CeladonCity', destWarpId: 9 },
    ]);
    expect(room.signs?.map(({ x, y, text, textId }) => [x, y, text, textId])).toEqual([
      [2, 2, '', 3], [4, 2, '', 4], [6, 2, '', 5],
    ]);
    expect(room.npcs.map(({ id, x, y, textId, movement, walkDir }) => [id, x, y, textId, movement, walkDir])).toEqual([
      ['balding_guy', 1, 4, 1, 'stay', undefined], ['gambler', 7, 3, 2, 'walk', 'left_right'],
    ]);
    expect(resolveLastMap('GameCornerPrizeRoom')).toBe('CeladonCity');
    expect(getMapMusic('GameCornerPrizeRoom')).toBe('celadon');
    expect(getMapMusic('GameCornerPrizeRoom')).toBe(getMapMusic('CeladonCity'));
    expect(getMapPalette('GameCornerPrizeRoom')).toBe('CELADON');
    const townMap = JSON.parse(readFileSync('data/town_map.json', 'utf8')) as { entries: Record<string, unknown> };
    expect(townMap.entries.GameCornerPrizeRoom).toEqual({ x: 7, y: 5, name: 'CELADON CITY' });
    expect(townMap.entries.GameCornerPrizeRoom).toEqual(townMap.entries.CeladonCity);
    // The extraction is additive: the ROM's still-unextracted city destination stays in the JSON.
    expect(map('CeladonCity').warps.find(warp => warp.x === 33 && warp.y === 19)?.destMap).toBe('UnknownMap_137');
  });

  it('walks through the prize door and back through either return mat', async () => {
    await world('CeladonCity', 33, 20, [mon()]);
    expect(host.pikachuFollower.visible).toBe(true);
    host.player.direction = 'up';
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('GameCornerPrizeRoom');
    expect(host.pikachuFollower.visible).toBe(true);

    await world('GameCornerPrizeRoom', 4, 6, []);
    host.player.direction = 'down';
    await step('down');
    expect(host.gameMap.mapData?.name).toBe('CeladonCity');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([33, 20]);
  });

  it('moves the ROM-directed gambler one step right on a 0x40 random byte', async () => {
    pinOverworldRandom(0x40); // LEFT_RIGHT selects right for bytes 0x40–0x7f.
    await world('GameCornerPrizeRoom', 4, 5, []);
    const gambler = host.overworldDeps().npcs.find(npc => npc.data.id === 'gambler')!;
    expect(gambler.mapStepX).toBeGreaterThan(7);
    expect(gambler.data.walkDir).toBe('left_right');
  });

  it('routes each blank counter sign through its ROM text ID to prizeVendor', async () => {
    const input = await import('../input');
    const a = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a');
    for (const [x, textId] of [[2, 3], [4, 4], [6, 5]]) {
      await world('GameCornerPrizeRoom', x, 3, []);
      host.player.direction = 'up';
      const action = updateOverworld(host.overworldDeps(), host.ow);
      expect(action?.type).toBe('script');
      if (action?.type !== 'script') throw new Error('the blank prize counter did not start its text script');
      expect(action.commands[0]).toMatchObject({ type: 'displayOpen', spriteIndex: textId });
      expect(action.commands[1]).toMatchObject({ type: 'printText', program: 'RequireCoinCaseText' });
      host.startScript(action.commands);
      for (let i = 0; i < 80 && !live.textBox.isWaitingForInput; i++) tick();
      expect(live.textBox.isWaitingForInput).toBe(true);
      tick(['a']);
      for (let i = 0; i < 40 && host.state !== 'overworld'; i++) tick();
      expect(host.state).toBe('overworld');
    }
    a.mockRestore();
  });

  it('gives both NPCs their plain ROM text and prints the balding guy\'s line when talked to', async () => {
    // scripts/GameCornerPrizeRoom.asm: both texts are text_far + text_end (text/GameCornerPrizeRoom.asm).
    expect(map('GameCornerPrizeRoom').npcs.map(npc => npc.dialogue)).toEqual([
      "I sure do fancy\nthat PORYGON!\fBut, it's hard to\nwin at slots!",
      'I had a major\nhaul today!',
    ]);
    await world('GameCornerPrizeRoom', 2, 4, [mon()]);
    host.player.direction = 'left';
    for (let i = 0; i < 400 && !live.textBox.isWaitingForInput; i++) { tick(['a']); await Promise.resolve(); }
    expect(live.textBox.isWaitingForInput).toBe(true);
    expect(host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ')).toContain('I sure do fancy');
  });
});
