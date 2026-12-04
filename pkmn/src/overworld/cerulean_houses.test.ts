import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MapData } from '../core/types';
import { frameNow, host, loadMainBattleRig, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { getTextProgramData } from '../text/program_data';
import { getActiveScript, getMenuSessionTiles } from '../script/script_controller';
import { getTextHandler } from '../story/text_handlers';
import { mapAutoTextBox } from '../text/auto_text_box';
import { getMapPalette } from '../renderer/palettes';
import { runMapScript } from './overworld_controller';
import { hasFlag } from '../events';
import { warpSpawnState } from '../pikachu/pikachu_spawn';
import { getListScrollOffset } from '../list_state';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;

beforeAll(() => loadMainBattleRig());
beforeEach(resetMainBattleRig);

async function stepWarp(from: string, x: number, y: number, direction: 'up' | 'down', expected: string) {
  await world(from, x, y);
  host.player.direction = direction;
  for (let i = 0; i < 120 && host.gameMap.mapData?.name === from; i++) {
    tick([direction]); await Promise.resolve();
  }
  for (let i = 0; i < 80 && host.state === 'transition'; i++) {
    tick(); await Promise.resolve();
  }
  expect(host.gameMap.mapData?.name).toBe(expected);
  expect(host.state).toBe('overworld');
}

async function walkUntil(done: () => boolean, direction: 'up' | 'down' | 'left' | 'right', limit = 360) {
  for (let i = 0; i < limit && !done(); i++) { tick([direction]); await Promise.resolve(); }
  for (let i = 0; i < 80 && host.state === 'transition'; i++) { tick(); await Promise.resolve(); }
  expect(done(), `${host.gameMap.mapData?.name} (${host.player.mapStepX},${host.player.mapStepY}) ${host.state}`).toBe(true);
  for (let i = 0; i < 30 && host.player.isMoving; i++) { tick(); await Promise.resolve(); }
}

describe('B2 checkpoint-02a Cerulean houses', () => {
  it('names both houses in the city warps and resolves both exit indices to the back yard and candy pocket', () => {
    const city = map('CeruleanCity');
    expect(city.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId]).filter(w => w[2] === 'CeruleanTrashedHouse' || w[2] === 'CeruleanBadgeHouse'))
      .toEqual([[27, 11, 'CeruleanTrashedHouse', 0], [27, 9, 'CeruleanTrashedHouse', 2],
        [9, 11, 'CeruleanBadgeHouse', 1], [9, 9, 'CeruleanBadgeHouse', 0]]);
    expect(map('CeruleanTrashedHouse').warps).toEqual([
      { x: 2, y: 7, destMap: 'CeruleanCity', destWarpId: 0 },
      { x: 3, y: 7, destMap: 'CeruleanCity', destWarpId: 0 },
      { x: 3, y: 0, destMap: 'CeruleanCity', destWarpId: 7 },
    ]);
    expect(map('CeruleanBadgeHouse').warps).toEqual([
      { x: 2, y: 0, destMap: 'CeruleanCity', destWarpId: 9 },
      { x: 2, y: 7, destMap: 'CeruleanCity', destWarpId: 8 },
      { x: 3, y: 7, destMap: 'CeruleanCity', destWarpId: 8 },
    ]);
  });

  it('walks both houses through front and north doors, with their distinct city destinations', async () => {
    await stepWarp('CeruleanCity', 27, 12, 'up', 'CeruleanTrashedHouse');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([2, 7]);
    resetMainBattleRig();
    await stepWarp('CeruleanTrashedHouse', 2, 6, 'down', 'CeruleanCity');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([27, 11]);
    resetMainBattleRig();
    await stepWarp('CeruleanTrashedHouse', 3, 1, 'up', 'CeruleanCity');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([27, 9]);
    resetMainBattleRig();
    await stepWarp('CeruleanCity', 27, 8, 'down', 'CeruleanTrashedHouse');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([3, 0]);
    resetMainBattleRig();
    await stepWarp('CeruleanCity', 9, 12, 'up', 'CeruleanBadgeHouse');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([2, 7]);
    resetMainBattleRig();
    await stepWarp('CeruleanBadgeHouse', 2, 6, 'down', 'CeruleanCity');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([9, 11]);
    resetMainBattleRig();
    await stepWarp('CeruleanBadgeHouse', 2, 1, 'up', 'CeruleanCity');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([9, 9]);
    resetMainBattleRig();
    await stepWarp('CeruleanCity', 9, 8, 'down', 'CeruleanBadgeHouse');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([2, 0]);
  });

  it('reaches the hidden Rare Candy through the Badge House north door and retains it after Continue', async () => {
    await stepWarp('CeruleanCity', 9, 12, 'up', 'CeruleanBadgeHouse');
    await walkUntil(() => host.gameMap.mapData?.name === 'CeruleanCity', 'up');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([9, 9]);
    await walkUntil(() => host.player.mapStepX === 15, 'right');
    expect(host.player.mapStepY).toBe(9);
    host.player.direction = 'up';
    until(() => hasFlag('HIDDEN_ITEM_CERULEAN_CITY_RARE_CANDY'), () => ['a'], 1200);
    expect(host.bag.getCount('RARE_CANDY')).toBe(1);
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try { host.writeSave(); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
    expect(host.bag.getCount('RARE_CANDY')).toBe(1);
    expect(hasFlag('HIDDEN_ITEM_CERULEAN_CITY_RARE_CANDY')).toBe(true);
  });

  it('walks through the Trashed House hole and triggers the Rocket from the yard', async () => {
    await stepWarp('CeruleanCity', 27, 12, 'up', 'CeruleanTrashedHouse');
    await walkUntil(() => host.player.mapStepX === 3, 'right');
    await walkUntil(() => host.player.mapStepY === 5, 'up');
    await walkUntil(() => host.player.mapStepX === 2, 'left');
    await walkUntil(() => host.player.mapStepY === 2, 'up');
    await walkUntil(() => host.player.mapStepX === 3, 'right');
    await walkUntil(() => host.gameMap.mapData?.name === 'CeruleanCity', 'up');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([27, 9]);
    await walkUntil(() => host.player.mapStepX === 30, 'right');
    const rocket = runMapScript(host.overworldDeps(), host.ow, true);
    expect(rocket?.type === 'script' ? rocket.commands : []).toContainEqual(
      { type: 'printText', program: 'CeruleanCityRocketText.Text' });
    resetMainBattleRig();
    await world('CeruleanCity', 33, 9);
    await walkUntil(() => host.player.mapStepY === 16, 'down');
    await walkUntil(() => host.player.mapStepX === 39, 'right');
    for (let i = 0; i < 100; i++) tick(['right']);
    expect(host.gameMap.mapData?.name).toBe('CeruleanCity'); // Route 9 is not extracted yet.
    expect(host.player.mapStepX).toBe(39);
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'guard2')?.hidden).toBe(false);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect(host.session).toBeNull();
  });

  it('extracts headers, objects and the shared hole sign; selects source music and palette', () => {
    const trashed = map('CeruleanTrashedHouse'), badge = map('CeruleanBadgeHouse');
    expect([trashed.width, trashed.height, trashed.tileset, trashed.borderBlock]).toEqual([4, 4, 'HOUSE', 10]);
    expect([badge.width, badge.height, badge.tileset, badge.borderBlock]).toEqual([4, 4, 'SHIP', 12]);
    expect(trashed.signs).toEqual([{ x: 3, y: 0, textId: 3, text: 'TEAM ROCKET left\na way out!' }]);
    expect(trashed.npcs.map(n => [n.id, n.x, n.y, n.movement, n.direction, n.walkDir]))
      .toEqual([['fishing_guru', 2, 1, 'stay', 'down', undefined], ['girl', 5, 6, 'walk', undefined, 'left_right']]);
    expect(badge.npcs.map(n => [n.id, n.x, n.y, n.movement, n.direction]))
      .toEqual([['middle_aged_man', 5, 3, 'stay', 'right']]);
    expect(getMapPalette('CeruleanTrashedHouse')).toBe('CERULEAN');
    expect(getMapPalette('CeruleanBadgeHouse')).toBe('CERULEAN');
    const source = readFileSync('src/main.ts', 'utf8');
    expect(source).toContain("CeruleanTrashedHouse: 'cities2'");
    expect(source).toContain("CeruleanBadgeHouse: 'cities1'");
    for (const [name, tileset] of [['CeruleanTrashedHouse', 'HOUSE'], ['CeruleanBadgeHouse', 'SHIP']] as const) {
      expect(warpSpawnState('CeruleanCity', 'OVERWORLD', name, tileset, 'down')).toBe(3);
      expect(warpSpawnState('CeruleanCity', 'OVERWORLD', name, tileset, 'up')).toBe(1);
    }
  });

  it('uses only the bag for the fishing guru TM28 branch', () => {
    const guru = getTextHandler('CeruleanTrashedHouse', 1)!;
    const ctx = { bag: host.bag } as Parameters<typeof guru>[0];
    expect(guru(ctx)).toContainEqual({ type: 'printText', program: 'CeruleanTrashedHouseFishingGuruText.TheyStoleATMText' });
    host.bag.items.push({ id: 'TM28', count: 1 });
    expect(guru(ctx)).toContainEqual({ type: 'printText', program: 'CeruleanTrashedHouseFishingGuruText.WhatsLostIsLostText' });
    host.bag.items.splice(0);
  });

  it('treats a TM28 stored only in the item PC as absent, through the live game (GetQuantityOfItemInBag)', async () => {
    // Seed the game's real PC storage through a save, so a handler that consulted the PC would see TM28.
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try {
      host.writeSave();
      const data = JSON.parse(saved!) as { pcItems: { id: string; count: number }[]; bag: { id: string; count: number }[] };
      data.pcItems = [{ id: 'TM28', count: 1 }];
      data.bag = data.bag.filter(item => item.id !== 'TM28');
      saved = JSON.stringify(data);
      await host.loadSavedGame();
      host.writeSave();
      expect((JSON.parse(saved!) as { pcItems: { id: string }[] }).pcItems).toContainEqual(expect.objectContaining({ id: 'TM28' }));
    } finally { globalThis.localStorage = previous; }
    expect(host.bag.getCount('TM28')).toBe(0);

    const talk = async () => {
      await world('CeruleanTrashedHouse', 2, 2);
      host.player.direction = 'up';
      until(() => host.state === 'script', () => ['a'], 100);
      return getActiveScript()?.commands ?? [];
    };
    const stole = { type: 'printText', program: 'CeruleanTrashedHouseFishingGuruText.TheyStoleATMText' };
    const lost = { type: 'printText', program: 'CeruleanTrashedHouseFishingGuruText.WhatsLostIsLostText' };
    const pcOnly = await talk();
    expect(pcOnly).toContainEqual(stole);
    expect(pcOnly).not.toContainEqual(lost);

    // Control through the same live path: the bag's TM28 does flip the branch.
    resetMainBattleRig();
    host.bag.items.push({ id: 'TM28', count: 1 });
    expect(await talk()).toContainEqual(lost);
  });

  it('uses generated badge IDs, all eight ROM texts, and disables the map auto box', () => {
    const data = getTextProgramData();
    expect(data.textPointers.CeruleanTrashedHouse_TextPointers).toEqual([
      { call: 'handler' }, { call: 'text', program: 'CeruleanTrashedHouseGirlText' },
      { call: 'text', program: 'CeruleanTrashedHouseWallHoleText' },
    ]);
    expect(data.textPointers.CeruleanBadgeHouse_TextPointers).toEqual([{ call: 'handler' }]);
    expect(data.badgeHouse?.items).toEqual(['BOULDERBADGE', 'CASCADEBADGE', 'THUNDERBADGE', 'RAINBOWBADGE',
      'SOULBADGE', 'MARSHBADGE', 'VOLCANOBADGE', 'EARTHBADGE']);
    expect(data.badgeHouse?.textPrograms).toHaveLength(8);
    for (const name of data.badgeHouse!.textPrograms) expect(data.programs[name]).toBeDefined();
    expect(mapAutoTextBox('CeruleanBadgeHouse')).toBe(false);
  });

  it('starts the live Badge House text and list, with the opening map flag', async () => {
    await world('CeruleanBadgeHouse', 4, 3);
    host.player.direction = 'right';
    until(() => host.state === 'script', () => ['a'], 100);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'badgeList' });
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'CeruleanBadgeHouseMiddleAgedManText.Text' });
    expect(getActiveScript()?.commands[0]).toMatchObject({ type: 'displayOpen', autoBox: false });
  });

  it('loops through the real Badge House text box and special list, then exits on B', async () => {
    await world('CeruleanBadgeHouse', 4, 3);
    host.player.direction = 'right';
    until(() => host.state === 'script', () => ['a'], 100);
    until(() => getMenuSessionTiles()?.at(6, 4) === 'B', () => frameNow() % 4 === 0 ? ['a'] : [], 2400);
    expect(getMenuSessionTiles()?.at(14, 5)).toBe(' ');
    for (let i = 0; i < 35; i++) tick();
    tick(['a']);
    until(() => getActiveScript()?.commands.some(c => c.type === 'printText' && c.program === 'CeruleanBadgeHouseBoulderBadgeText') === true,
      () => [], 100);
    until(() => getMenuSessionTiles()?.at(6, 4) === 'B', () => frameNow() % 4 === 0 ? ['a'] : [], 2400);
    for (let i = 0; i < 35; i++) tick();
    tick(['b']);
    until(() => getActiveScript()?.commands.some(c => c.type === 'printText' && c.program === 'CeruleanBadgeHouseMiddleAgedManText.VisitAnyTimeText') === true,
      () => [], 100);
    expect(getListScrollOffset()).toBe(0);
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 7])('prints badge %i from the real NPC list through its ROM pointer', async index => {
    await world('CeruleanBadgeHouse', 4, 3);
    host.player.direction = 'right';
    until(() => host.state === 'script', () => ['a'], 100);
    until(() => getMenuSessionTiles()?.at(6, 4) === 'B', () => frameNow() % 4 === 0 ? ['a'] : [], 2400);
    for (let i = 0; i < 35; i++) tick();
    for (let i = 0; i < index; i++) { tick(['down']); for (let j = 0; j < 35; j++) tick(); }
    tick(['a']);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText',
      program: getTextProgramData().badgeHouse!.textPrograms[index] });
  });

  it('carries the scrolled EARTHBADGE cursor into the next real list and resets scroll on CANCEL', async () => {
    await world('CeruleanBadgeHouse', 4, 3);
    host.player.direction = 'right';
    until(() => host.state === 'script', () => ['a'], 100);
    until(() => getMenuSessionTiles()?.at(6, 4) === 'B', () => frameNow() % 4 === 0 ? ['a'] : [], 2400);
    for (let i = 0; i < 35; i++) tick();
    for (let i = 0; i < 7; i++) { tick(['down']); for (let j = 0; j < 35; j++) tick(); }
    expect(getListScrollOffset()).toBe(5);
    expect(getMenuSessionTiles()?.at(6, 8)).toBe('E');
    tick(['select']); for (let i = 0; i < 35; i++) tick();
    expect(getListScrollOffset()).toBe(5);
    tick(['a']);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'CeruleanBadgeHouseEarthBadgeText' });
    expect(getActiveScript()?.commands).toContainEqual({ type: 'badgeList', offset: 5, item: 2 });
    until(() => getMenuSessionTiles()?.at(6, 4) === 'M', () => frameNow() % 4 === 0 ? ['a'] : [], 2400);
    expect(getListScrollOffset()).toBe(5);
    for (let i = 0; i < 35; i++) tick();
    tick(['down']); for (let i = 0; i < 35; i++) tick();
    tick(['a']);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'CeruleanBadgeHouseMiddleAgedManText.VisitAnyTimeText' });
    expect(getListScrollOffset()).toBe(0);
  });

  it('starts the Rocket from the yard without making him a sight trainer', async () => {
    await world('CeruleanCity', 30, 9);
    const action = runMapScript(host.overworldDeps(), host.ow, true);
    expect(action?.type).toBe('script');
    if (action?.type === 'script') expect(action.commands).toContainEqual({ type: 'printText', program: 'CeruleanCityRocketText.Text' });
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'rocket')?.data.trainerClass).toBeUndefined();
  });
});
