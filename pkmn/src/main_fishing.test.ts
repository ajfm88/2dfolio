import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { host, loadMainBattleRig, resetMainBattleRig, mon, tick, frameNow, world, row, output } from './test/main_battle_rig';
import { pinOverworldRandomSequence, unpinOverworldRandom } from './test/overworld_random_pin';
import { step } from './test/route7_route8_test_helpers';
import { setBattleAndStartSavedMenuItem, setBagSavedMenuItem } from './list_state';
import { speciesInternalId } from './battle/battle_trainer_party';
import { getPikachuEmotionModifier, getPikachuMood, restorePikachuHappiness, setPikachuEmotionModifier } from './pikachu/pikachu_happiness';
import { getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { joyIgnore } from './input/joy_ignore';
import { reachable } from './test/route7_route8_test_helpers';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { getFishingData, isNextTileShoreOrWater } from './overworld/field_fishing';
import { restoreSafariState, setFlag } from './events';
import * as renderer from './renderer';
import * as audio from './audio';
import type { FishingAnimationView } from './overworld/field_fishing';

const live = host as typeof host & {
  bagMenu: { fishingView: FishingAnimationView | null };
  textBox: { active: boolean; isWaitingForInput: boolean; saveScreen(): { buffer: string[] } };
  renderOverworldScene(camX: number, camY: number): void;
};
const at = () => [host.mapName, host.player.mapStepX, host.player.mapStepY];
const text = () => live.textBox.active ? live.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
function reachableSquaresFrom(start: readonly [number, number]): Set<string> {
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const queue: [number, number][] = [[...start]];
  const seen = new Set([key(...start)]);
  const directions = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    for (const [dx, dy] of directions) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      const standing = host.gameMap.getTileAt(2 * x, 2 * y + 1);
      const front = host.gameMap.getTileAt(2 * nx, 2 * ny + 1);
      if (landTilePairCollision(host.gameMap.mapData?.tileset, standing, front)) continue;
      if (host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
      seen.add(next); queue.push([nx, ny]);
    }
  }
  return seen;
}
function reachableFishingFaces(start: readonly [number, number]): string[] {
  const reachable = reachableSquaresFrom(start), out: string[] = [];
  for (let y = 0; y < host.gameMap.height * 2; y++) for (let x = 0; x < host.gameMap.width * 2; x++) {
    if (!reachable.has(`${x},${y}`)) continue;
    for (const [facing, dx, dy] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]] as const) {
      const tile = host.gameMap.getTileAt(2 * x + dx * 2, 2 * y + dy * 2 + 1);
      if (isNextTileShoreOrWater(host.gameMap.mapData?.tileset ?? '', tile)) out.push(`${x},${y},${facing}:$${tile.toString(16)}`);
    }
  }
  return out;
}

function tap(button: 'a' | 'b' | 'right' | 'left' | 'up' | 'down'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]);
  tick(); tick(); tick();
}

async function openRodUse(id: 'OLD_ROD' | 'GOOD_ROD' | 'SUPER_ROD', facing: 'up' | 'down' | 'left' | 'right') {
  host.bag.items = [{ id, count: 1 }];
  setBattleAndStartSavedMenuItem(2);
  setBagSavedMenuItem(0);
  host.player.direction = facing;
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick();
  tap('a');
  for (let frame = 0; frame < 16; frame++) tick();
  tap('a');
  for (let frame = 0; frame < 3; frame++) tick();
  tap('a');
  expect(host.state).toBe('item_menu');
}

function waitForTextPrompt(limit = 1000): void {
  for (let frame = 0; frame < limit; frame++) {
    tick();
    if (live.textBox.isWaitingForInput) {
      tick(); tick(); tick();
      return;
    }
  }
  throw new Error(`fishing text prompt did not appear: ${text()}`);
}

function waitForBattleMenu(limit = 2000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (row(14).includes('FIGHT') && host.session && !host.session.video.textBox.active) return;
    tick(frameNow() % 4 === 0 ? ['a'] : []);
  }
  throw new Error(`battle menu did not appear: ${host.state}; ${row(14)}; ${row(16)}`);
}

function finishFishingText(): void {
  waitForTextPrompt();
  tap('a');
  waitUntil(() => live.bagMenu.fishingView === null, 100);
}

function waitUntil(predicate: () => boolean, limit = 1000): number {
  const start = frameNow();
  for (let frame = 0; frame < limit && !predicate(); frame++) tick();
  if (!predicate()) throw new Error(`fishing frame bound: ${host.state}; battle=${host.session?.foreground}; row14=${row(14)}; row16=${row(16)}; logs=${JSON.stringify(host.session?.textLog.slice(-5))}; ${text()}; wait=${live.textBox.isWaitingForInput}; joyIgnore=${joyIgnore()}`);
  return frameNow() - start;
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  restorePikachuHappiness(90, 0x80);
  setPikachuEmotionModifier(0);
  setWalkBikeSurfState(0);
});
afterEach(() => { unpinOverworldRandom(); host.reset(); vi.restoreAllMocks(); });

describe('E2 field fishing through main.ts', () => {
  it('checks the §5.6 fishing squares from their map entrances', async () => {
    await world('PalletTown', 5, 13, [mon()]);
    expect([reachable([5, 13], [5, 13]), reachable([5, 13], [3, 14]), reachable([5, 13], [5, 17])])
      .toEqual([true, true, false]);
    expect(reachableFishingFaces([5, 13])).toContain('3,14,right:$32');

    await world('Route12', 9, 0, []);
    expect([reachable([9, 0], [8, 4]), reachable([9, 0], [9, 4])]).toEqual([true, true]);
    expect(reachableFishingFaces([9, 0])).toContain('4,10,up:$14');

    await world('Route24', 10, 35, []);
    expect(reachable([10, 35], [5, 16])).toBe(true);

    await world('CeruleanGym', 5, 12, []);
    expect(reachable([5, 12], [1, 1])).toBe(true);

    await world('Route16', 39, 15, []);
    expect(Array.from({ length: 18 }, (_, y) => y).some(y => reachable([39, y], [15, 15]))).toBe(false);

    await world('VermilionDock', 13, 1, []);
    expect(reachableFishingFaces([14, 1])).toEqual(['14,1,left:$14', '14,1,right:$14']);
    expect(reachable([14, 0], [2, 1])).toBe(false);

    await world('SSAnne1F', 27, 1, []);
    expect(reachable([26, 1], [27, 4])).toBe(true);
  });

  it('closes the start menu and the bag over the map before "used OLD ROD!" (ItemUseReloadOverworldData\'s LoadCurrentMapView)', async () => {
    await world('PalletTown', 5, 13, [mon()]);
    host.player.direction = 'down';
    // Rows 0-11, above the text box, with and without the UI layer: equal when no window is drawn there.
    const top = (): number[] => Array.from(output.pixels.subarray(0, 96 * 160 * 4));
    const uiChanges = (): number => {
      host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
      const map = top();
      host.drawUiLayer();
      const shown = top();
      let count = 0;
      for (let i = 0; i < map.length; i += 4) if (map[i] !== shown[i]) count++;
      return count;
    };
    const sound = vi.spyOn(audio, 'playSFX');
    host.bag.items = [{ id: 'OLD_ROD', count: 1 }];
    setBattleAndStartSavedMenuItem(2);
    setBagSavedMenuItem(0);
    host.openStartMenu();
    for (let frame = 0; frame < 23; frame++) tick();
    tap('a');
    for (let frame = 0; frame < 16; frame++) tick();
    expect(host.state).toBe('item_menu');
    expect(uiChanges()).toBeGreaterThan(1000); // the start menu and the item list
    tap('a'); // USE/TOSS
    for (let frame = 0; frame < 3; frame++) tick();
    tap('a'); // USE: FishingInit
    waitUntil(() => sound.mock.calls.some(([name]) => name === 'heal_ailment'));
    expect(text()).toContain('used OLD ROD!');
    expect(uiChanges()).toBe(0);
    waitUntil(() => live.bagMenu.fishingView !== null);
    expect(uiChanges()).toBe(0); // the cast: Red and his rod on the map, under the same text box
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain('bite');
    expect(uiChanges()).toBe(0);
  });

  it('uses the reachable Pallet Town Old Rod shore, then a fished Run returns at the same square with map music', async () => {
    await world('PalletTown', 5, 13, [mon()]);
    host.player.direction = 'down';
    expect(at()).toEqual(['PalletTown', 5, 13]);
    const sound = vi.spyOn(audio, 'playSFX');
    await openRodUse('OLD_ROD', 'down');
    waitUntil(() => sound.mock.calls.some(([name]) => name === 'heal_ailment'));
    expect(text().toLowerCase()).toContain('old rod');
    expect(sound).toHaveBeenCalledWith('heal_ailment');
    expect([getPikachuEmotionModifier(), getPikachuMood()]).toEqual([2, 0x81]);

    const castFrames = waitUntil(() => live.bagMenu.fishingView !== null);
    expect(castFrames).toBe(90); // FishingInit DelayFrames(80), then FishingAnim DelayFrames(10).
    expect(live.bagMenu.fishingView).toMatchObject({ facing: 'down', rodY: 91, bubble: false });
    expect(host.player.spriteSheet).not.toBe(host.player.walkingSpriteSheet);
    expect(host.player.isFishingAnimationActive).toBe(true);

    const responseFrames = waitUntil(() => live.bagMenu.fishingView?.phase === 'text', 300);
    expect(responseFrames).toBe(100 + 30 + 61);
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain('bite');
    finishFishingText();
    for (let frame = 0; frame < 30 && host.state !== 'battle'; frame++) tick();
    for (let frame = 0; frame < 600 && host.state !== 'battle'; frame++) tick();
    expect(host.state).toBe('battle');
    expect(host.session?.state.wCurOpponent).toBe(0x85); // MAGIKARP internal species.
    expect(host.session?.state.wCurEnemyLevel).toBe(5);
    expect(host.player.isFishingAnimationActive).toBe(false);

    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent').mockImplementation(() => {});
    waitForBattleMenu();
    expect(host.session?.textLog).toContainEqual({ label: 'HookedMonAttackedText', complete: true });
    tap('left'); tap('up'); tap('down'); tap('right'); tap('a'); // RUN in the ordinary wild battle menu.
    for (let frame = 0; frame < 30000 && host.state === 'battle'; frame++)
      tick(frameNow() % 4 === 0 ? ['a'] : []);
    for (let frame = 0; frame < 1000 && host.state !== 'overworld'; frame++) tick();
    expect([host.state, at()]).toEqual(['overworld', ['PalletTown', 5, 13]]);
    expect(music).toHaveBeenCalledWith('pallettown', true);
  });

  it('a fished bite wins as an ordinary wild battle and returns to the fishing square', async () => {
    await world('PalletTown', 5, 13, [mon(25, 100)]);
    host.player.direction = 'down';
    await openRodUse('OLD_ROD', 'down');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    waitUntil(() => live.bagMenu.fishingView?.phase === 'text', 300);
    finishFishingText();
    for (let frame = 0; frame < 700 && host.state !== 'battle'; frame++) tick();
    expect(host.state).toBe('battle');
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent').mockImplementation(() => {});
    waitForBattleMenu();
    tap('a'); tap('a'); // FIGHT, then the only move in the staged party's list.
    for (let frame = 0; frame < 30000 && host.state === 'battle'; frame++)
      tick(frameNow() % 4 === 0 ? ['a'] : []);
    for (let frame = 0; frame < 1000 && host.state !== 'overworld'; frame++) tick();
    expect([host.state, at()]).toEqual(['overworld', ['PalletTown', 5, 13]]);
    expect(music).toHaveBeenCalledWith('pallettown', true);
  });

  it('Good Rod redraws to GOLDEEN on the reachable shore and battle starts after the item menu closes', async () => {
    await world('PalletTown', 3, 14, [mon()]);
    host.player.direction = 'right';
    expect(at()).toEqual(['PalletTown', 3, 14]);
    const random = pinOverworldRandomSequence([4, 0]);
    const sound = vi.spyOn(audio, 'playSFX');
    await openRodUse('GOOD_ROD', 'right');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(text().toLowerCase()).toContain('good rod');
    expect(sound).toHaveBeenCalledWith('heal_ailment');
    expect(getPikachuMood()).toBe(0x81);
    const castFrames = waitUntil(() => live.bagMenu.fishingView !== null);
    expect(castFrames).toBe(90);
    expect(random.draws()).toBe(2);
    expect(live.bagMenu.fishingView).toMatchObject({ facing: 'right', rodY: 80 });
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain('bite');
    finishFishingText();
    for (let frame = 0; frame < 700 && host.state !== 'battle'; frame++) tick();
    expect(host.state).toBe('battle');
    expect(host.session?.state.wCurOpponent).toBe(0x9d); // GOLDEEN internal species.
    expect(host.session?.state.wCurEnemyLevel).toBe(10);
  });

  it('Good Rod selects POLIWAG from the second reachable table entry', async () => {
    await world('PalletTown', 3, 14, [mon()]);
    host.player.direction = 'right';
    const random = pinOverworldRandomSequence([2]);
    await openRodUse('GOOD_ROD', 'right');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    expect(random.draws()).toBe(1);
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain('bite');
    finishFishingText();
    for (let frame = 0; frame < 700 && host.state !== 'battle'; frame++) tick();
    expect(host.session?.state.wCurOpponent).toBe(speciesInternalId('POLIWAG'));
    expect(host.session?.state.wCurEnemyLevel).toBe(10);
  });

  it('Super Rod fishes from the reachable Route 24 $32 shore tile', async () => {
    await world('Route24', 5, 16, [mon()]);
    host.player.direction = 'right';
    const faced = host.player.getFacingTile();
    expect(host.gameMap.getTileAt(faced.tx, faced.ty + 1)).toBe(0x32);
    const random = pinOverworldRandomSequence([0, 1]);
    await openRodUse('SUPER_ROD', 'right');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    expect(random.draws()).toBe(2);
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain('bite');
    finishFishingText();
    for (let frame = 0; frame < 700 && host.state !== 'battle'; frame++) tick();
    expect([host.session?.state.wCurOpponent, host.session?.state.wCurEnemyLevel])
      .toEqual([speciesInternalId('GOLDEEN'), 20]);
  });

  it('Super Rod starts a table-backed Safari battle from East and carries its field balls', async () => {
    await world('SafariZoneEast', 1, 22, [mon()]);
    restoreSafariState(250, 7, 0); setFlag('EVENT_IN_SAFARI_ZONE');
    const reachableFaces = reachableFishingFaces([1, 22]);
    expect(reachableFaces.length, 'Safari East shore reachable from its Center entrance').toBeGreaterThan(0);
    const [position] = reachableFaces[0]!.split(':');
    const [x, y, facingText] = position!.split(',');
    const facing = facingText as 'up' | 'down' | 'left' | 'right';
    await world('SafariZoneEast', Number(x), Number(y), [mon()]); host.player.direction = facing;
    const row = getFishingData().superRod.find(candidate => candidate.mapName === 'SafariZoneEast');
    expect(row, 'Safari East Super Rod row').toBeDefined();
    if (!row) return;
    const random = pinOverworldRandomSequence([0, 1]); // slot 0, then bite
    await openRodUse('SUPER_ROD', facing);
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    waitForTextPrompt(); expect(text().toLowerCase()).toContain('bite');
    finishFishingText();
    for (let frame = 0; frame < 700 && host.state !== 'battle'; frame++) tick();
    expect(random.draws()).toBe(2);
    expect([host.state, host.session?.state.wBattleType, host.session?.state.wNumSafariBalls,
      host.session?.state.wCurOpponent, host.session?.state.wCurEnemyLevel])
      .toEqual(['battle', 2, 7, speciesInternalId(row.slots[0]!.pokemon), row.slots[0]!.level]);
  });

  it('Super Rod draws Route 12 then bites, while the no-row Gym leaves Super Rod idle and Old Rod biting', async () => {
    await world('Route12', 8, 4, [mon()]);
    host.player.direction = 'left';
    const random = pinOverworldRandomSequence([178, 1]); // slot 2: level-25 Seadra, then bite.
    await openRodUse('SUPER_ROD', 'left');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    expect(random.draws()).toBe(2);
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain('bite');
    finishFishingText();
    for (let frame = 0; frame < 700 && host.state !== 'battle'; frame++) tick();
    expect(host.session?.state.wCurOpponent).toBe(0x5d); // SEADRA internal species.
    expect(host.session?.state.wCurEnemyLevel).toBe(25);

    unpinOverworldRandom();
    host.reset();
    resetMainBattleRig();
    restorePikachuHappiness(90, 0x80);
    setPikachuEmotionModifier(0);
    await world('CeruleanGym', 1, 1, [mon()]);
    host.player.direction = 'down';
    const noDraw = pinOverworldRandomSequence([]);
    await openRodUse('SUPER_ROD', 'down');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    expect(noDraw.draws()).toBe(0);
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain('nothing');
    finishFishingText();
    for (let frame = 0; frame < 700 && host.state !== 'overworld'; frame++) tick();
    expect(host.state).toBe('overworld');
    expect(host.player.isFishingAnimationActive).toBe(false);

    unpinOverworldRandom();
    const oldRodNoDraw = pinOverworldRandomSequence([]);
    await openRodUse('OLD_ROD', 'down');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBeGreaterThanOrEqual(90);
    expect(oldRodNoDraw.draws()).toBe(0);
    waitForTextPrompt(); expect(text().toLowerCase()).toContain('bite');
    finishFishingText();
    for (let frame = 0; frame < 700 && host.state !== 'battle'; frame++) tick();
    expect([host.session?.state.wCurOpponent, host.session?.state.wCurEnemyLevel]).toEqual([0x85, 5]);

    unpinOverworldRandom();
    host.reset(); resetMainBattleRig();
    restorePikachuHappiness(90, 0x80); setPikachuEmotionModifier(0); setWalkBikeSurfState(0);
    await world('SSAnne1F', 27, 4, [mon()]); host.player.direction = 'right';
    const shipNoRow = pinOverworldRandomSequence([]);
    await openRodUse('SUPER_ROD', 'right');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    expect(shipNoRow.draws()).toBe(0);
    waitForTextPrompt(); expect(text().toLowerCase()).toContain('nothing');
    finishFishingText();
    for (let frame = 0; frame < 200 && host.state !== 'overworld'; frame++) tick();
    expect(host.state).toBe('overworld');
  });

  it('Super Rod uses all four Route 12 slot pairs in slot-then-bite order and handles a seeded no-nibble', async () => {
    const cases = [
      { byte: 0, species: 'HORSEA', level: 20 },
      { byte: 102, species: 'HORSEA', level: 25 },
      { byte: 178, species: 'SEADRA', level: 25 },
      { byte: 229, species: 'SEADRA', level: 35 },
    ] as const;
    for (const entry of cases) {
      host.reset(); resetMainBattleRig();
      restorePikachuHappiness(90, 0x80); setPikachuEmotionModifier(0); setWalkBikeSurfState(0);
      await world('Route12', 8, 4, [mon(25, 100)]);
      host.player.direction = 'left';
      const random = pinOverworldRandomSequence([entry.byte, 1]);
      await openRodUse('SUPER_ROD', 'left');
      waitUntil(() => getPikachuEmotionModifier() === 2);
      expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
      expect(random.draws()).toBe(2);
      waitForTextPrompt(); expect(text().toLowerCase()).toContain('bite');
      finishFishingText();
      for (let frame = 0; frame < 700 && host.state !== 'battle'; frame++) tick();
      expect([host.session?.state.wCurOpponent, host.session?.state.wCurEnemyLevel])
        .toEqual([speciesInternalId(entry.species), entry.level]);
      unpinOverworldRandom();
    }

    host.reset(); resetMainBattleRig();
    restorePikachuHappiness(90, 0x80); setPikachuEmotionModifier(0); setWalkBikeSurfState(0);
    await world('Route12', 8, 4, [mon()]); host.player.direction = 'left';
    const noNibble = pinOverworldRandomSequence([178, 0]);
    await openRodUse('SUPER_ROD', 'left');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    expect(noNibble.draws()).toBe(2);
    waitForTextPrompt(); expect(text().toLowerCase()).toContain('nibble');
    finishFishingText();
    for (let frame = 0; frame < 200 && host.state !== 'overworld'; frame++) tick();
    expect(host.state).toBe('overworld');
  });

  it('restores bicycle state after the cast and rejects staged surfing without sound or Pikachu writes', async () => {
    await world('PalletTown', 5, 13, [mon()]);
    host.player.direction = 'down';
    setWalkBikeSurfState(1);
    host.player.syncBikeSprite();
    expect(host.player.showsBikeSheet).toBe(true);
    const bikeSheet = host.player.spriteSheet;
    const sound = vi.spyOn(audio, 'playSFX');
    pinOverworldRandomSequence([]);
    await openRodUse('OLD_ROD', 'down');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    expect(host.player.spriteSheet).not.toBe(bikeSheet);
    expect(getWalkBikeSurfState()).toBe(0);
    waitForTextPrompt(); finishFishingText();
    for (let frame = 0; frame < 700 && host.state !== 'battle'; frame++) tick();
    expect(getWalkBikeSurfState()).toBe(1);
    expect(host.player.showsBikeSheet).toBe(true);
    expect(host.player.spriteSheet).toBe(bikeSheet);

    host.reset(); resetMainBattleRig();
    await world('PalletTown', 5, 13, [mon()]); host.player.direction = 'down';
    setWalkBikeSurfState(2); host.player.syncBikeSprite();
    restorePikachuHappiness(77, 0x83);
    setPikachuEmotionModifier(0);
    sound.mockClear();
    await openRodUse('OLD_ROD', 'down');
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain("this isn't the");
    expect([sound.mock.calls.filter(([name]) => name === 'heal_ailment').length,
      getPikachuEmotionModifier(), getPikachuMood(), getWalkBikeSurfState()])
      .toEqual([0, 0, 0x83, 2]);
    expect(host.bag.items).toEqual([{ id: 'OLD_ROD', count: 1 }]);
  });

  it('rejects a non-water square on the water tileset and does not alter the item stack', async () => {
    await world('PalletTown', 5, 12, [mon()]);
    host.player.direction = 'up';
    const sound = vi.spyOn(audio, 'playSFX');
    restorePikachuHappiness(77, 0x83);
    await openRodUse('GOOD_ROD', 'up');
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain("this isn't the");
    expect([sound.mock.calls.filter(([name]) => name === 'heal_ailment').length,
      getPikachuEmotionModifier(), getPikachuMood()]).toEqual([0, 0, 0x83]);
    expect(host.bag.items).toEqual([{ id: 'GOOD_ROD', count: 1 }]);
  });

  it('rejects a non-water tileset in a house without sound or Pikachu writes', async () => {
    await world('RedsHouse1F', 3, 5, [mon()]);
    host.player.direction = 'down';
    const sound = vi.spyOn(audio, 'playSFX');
    restorePikachuHappiness(77, 0x83);
    await openRodUse('OLD_ROD', 'down');
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain("this isn't the");
    expect([sound.mock.calls.filter(([name]) => name === 'heal_ailment').length,
      getPikachuEmotionModifier(), getPikachuMood()]).toEqual([0, 0, 0x83]);
    expect(host.bag.items).toEqual([{ id: 'OLD_ROD', count: 1 }]);
  });

  it('shows NoNibbleText after 100 frames and leaves no fishing lock', async () => {
    await world('PalletTown', 5, 13, [mon()]); host.player.direction = 'down';
    pinOverworldRandomSequence([1]); // Good Rod carry branch: no nibble.
    await openRodUse('GOOD_ROD', 'down');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    const responseFrames = waitUntil(() => live.bagMenu.fishingView?.phase === 'text', 300);
    expect(responseFrames).toBe(100);
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain('not even a nibble');
    finishFishingText();
    for (let frame = 0; frame < 200 && host.state !== 'overworld'; frame++) tick();
    expect(host.state).toBe('overworld');
    expect(host.player.isFishingAnimationActive).toBe(false);
    expect(host.player.isBusy).toBe(false);
    const x = host.player.mapStepX;
    await step('left');
    expect(host.player.mapStepX).toBe(x - 1);
  });

  it('hides the up-facing rod during the player exclamation and restores OAM Y=$44', async () => {
    await world('Route12', 4, 10, [mon()]); host.player.direction = 'up';
    const faced = host.player.getFacingTile();
    expect(host.gameMap.getTileAt(faced.tx, faced.ty + 1)).toBe(0x14);
    await openRodUse('OLD_ROD', 'up');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    const bubbleDraw = vi.spyOn(renderer, 'drawExclamationBubble');
    for (let frame = 0; frame < 100; frame++) tick();
    expect(live.bagMenu.fishingView).toMatchObject({ phase: 'shake', rodY: 0x44 ^ 1 });
    for (let frame = 0; frame < 30; frame++) tick();
    expect(live.bagMenu.fishingView).toMatchObject({ bubble: true, rodY: 160 });
    live.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
    expect(bubbleDraw).toHaveBeenCalled();
    for (let frame = 0; frame < 61; frame++) tick();
    expect(live.bagMenu.fishingView?.rodY).toBe(0x44);
    waitForTextPrompt();
    expect(text().toLowerCase()).toContain("it's a bite");
    finishFishingText();
  });

  it('draws the down rod at OAM (91, 76) behind Red, both 4 px up with the field, and shakes Red by 1 px', async () => {
    await world('PalletTown', 5, 13, [mon()]);
    host.player.direction = 'down';
    await openRodUse('OLD_ROD', 'down');
    waitUntil(() => getPikachuEmotionModifier() === 2);
    expect(waitUntil(() => live.bagMenu.fishingView !== null)).toBe(90);
    const scale = renderer.getScale();
    const draw = vi.spyOn(renderer.getCtx(), 'drawImage');
    const sprite = vi.spyOn(renderer, 'drawSprite');
    const render = () => {
      draw.mockClear(); sprite.mockClear();
      live.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
      const isRodSheet = (image: unknown) => { const c = image as { width?: number; height?: number }; return c.width === 24 && c.height === 8; };
      const rod = draw.mock.calls.findIndex(args => args.length === 9 && isRodSheet(args[0]));
      const player = sprite.mock.calls.findIndex(args => args[0] === host.player.spriteSheet);
      expect(rod, 'rod drawn').toBeGreaterThanOrEqual(0);
      expect(player, 'player drawn').toBeGreaterThanOrEqual(0);
      return {
        rod: [draw.mock.calls[rod]![5], draw.mock.calls[rod]![6]] as [number, number],
        rodOrder: draw.mock.invocationCallOrder[rod]!,
        player: [sprite.mock.calls[player]![3], sprite.mock.calls[player]![4]] as [number, number],
        playerOrder: sprite.mock.invocationCallOrder[player]!,
      };
    };
    const cast = render();
    // OAM Y 91 / X 76 minus the hardware offsets (16, 8), minus the field's 4 px; Red stands at (64, 56).
    expect(cast.rod).toEqual([(76 - 8) * scale, (91 - 16 - 4) * scale]);
    expect(cast.player).toEqual([64, 56]);
    expect(cast.rodOrder).toBeLessThan(cast.playerOrder); // OAM 39 is behind Red's OAM entries.
    for (let frame = 0; frame < 100; frame++) tick();
    expect(live.bagMenu.fishingView).toMatchObject({ phase: 'shake', playerYOffset: 1, rodY: 91 ^ 1 });
    const shaken = render();
    expect(shaken.player).toEqual([64, 57]);
    expect(shaken.rod).toEqual([(76 - 8) * scale, ((91 ^ 1) - 16 - 4) * scale]);
    draw.mockRestore(); sprite.mockRestore();
    for (let frame = 0; frame < 91; frame++) tick();
    waitForTextPrompt();
    finishFishingText();
  });
});
