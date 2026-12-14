// C1 checkpoint-04: the three small Vermilion houses (the Pidgey house, the Old Rod house, the trade house), their doors,
// the Pidgey's cry, the fishing guru's four outcomes and the Old Rod gift on wStatusFlags1.
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { frameNow, host, loadMainBattleRig, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import type { MapData } from '../core/types';
import { getAllItemIds, getItemName } from '../items';
import { getActiveScript } from '../script/script_controller';
import type { ScriptCommand } from '../script/types';
import { getMapPalette } from '../renderer/palettes';
import * as audio from '../audio';
import { getStatusFlags1, isStatusFlag1Set, restoreStatusFlags1, setStatusFlag1 } from '../events';
import { getTextHandler } from './text_handlers';
import {
  BIT_GOT_OLD_ROD, VERMILION_OLD_ROD_HOUSE, VERMILION_PIDGEY_HOUSE, vermilionOldRodHouseFishingGuruText,
  vermilionPidgeyHousePidgeyText,
} from './vermilion_small_houses';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const programs = (): Record<string, { op: string; program?: string; sound?: string }[]> =>
  JSON.parse(readFileSync('data/text_programs.json', 'utf8')).programs;
const printed = (flow: ScriptCommand[]) => flow.filter(c => c.type === 'printText').map(c => c.program);

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  restoreStatusFlags1(0);
});

async function stepWarp(from: string, x: number, y: number, direction: 'up' | 'down', expected: string) {
  await world(from, x, y);
  host.player.direction = direction;
  for (let i = 0; i < 120 && host.gameMap.mapData?.name === from; i++) { tick([direction]); await Promise.resolve(); }
  for (let i = 0; i < 80 && host.state === 'transition'; i++) { tick(); await Promise.resolve(); }
  expect(host.gameMap.mapData?.name).toBe(expected);
  expect(host.state).toBe('overworld');
}

describe('C1 checkpoint-04 Vermilion small houses: extracted data', () => {
  it('the Pidgey house: two doors back to the city at its warp 5, and the youngster, the Pidgey and the letter in ROM order', () => {
    const house = map('VermilionPidgeyHouse');
    expect([house.width, house.height]).toEqual([4, 4]);
    expect(house.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
      [2, 7, 'VermilionCity', 4], [3, 7, 'VermilionCity', 4]]);
    expect(house.npcs.map(n => [n.id, n.sprite, n.x, n.y, n.objectId, n.movement])).toEqual([
      ['youngster', 'youngster', 5, 3, 1, 'stay'], ['pidgey', 'bird', 3, 5, 2, 'walk'], ['letter', 'paper', 4, 3, 3, 'stay']]);
    expect(house.npcs[0].direction).toBe('left');
    expect(house.npcs[1].walkDir).toBe('left_right');
  });

  it('the Old Rod house: two doors back at its warp 9, and the guru at (2,4) facing RIGHT', () => {
    const house = map('VermilionOldRodHouse');
    expect([house.width, house.height]).toEqual([4, 4]);
    expect(house.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([[2, 7, 'VermilionCity', 8], [3, 7, 'VermilionCity', 8]]);
    expect(house.npcs.map(n => [n.id, n.sprite, n.x, n.y, n.direction, n.movement])).toEqual([
      ['fishing_guru', 'fishing_guru', 2, 4, 'right', 'stay']]);
    expect(house.hiddenEvents ?? []).toEqual([]);
  });

  it('the trade house: two doors back at its warp 8, and the gentleman at (3,5) facing UP, who only talks about HMs', () => {
    const house = map('VermilionTradeHouse');
    expect(house.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([[2, 7, 'VermilionCity', 7], [3, 7, 'VermilionCity', 7]]);
    expect(house.npcs.map(n => [n.id, n.sprite, n.x, n.y, n.direction])).toEqual([['gentleman', 'gentleman', 3, 5, 'up']]);
    expect(house.npcs[0].dialogue).toContain('HM');
  });

  it('the city doors name the three houses, Dock and Gym', () => {
    const warps = map('VermilionCity').warps.map(w => ({ x: w.x, y: w.y, dest: w.destMap }));
    const houses = ['VermilionPidgeyHouse', 'VermilionOldRodHouse', 'VermilionTradeHouse'];
    expect(warps.filter(w => houses.includes(w.dest)).map(w => [w.x, w.y, w.dest]))
      .toEqual([[23, 19, 'VermilionPidgeyHouse'], [15, 13, 'VermilionTradeHouse'], [7, 3, 'VermilionOldRodHouse']]);
    expect(warps.filter(w => w.dest === 'VermilionDock').map(w => [w.x, w.y])).toEqual([[18, 31], [19, 31]]);
    expect(warps.filter(w => w.dest === 'VermilionGym').map(w => [w.x, w.y])).toEqual([[12, 19]]);
    expect(warps.filter(w => w.dest.startsWith('UnknownMap_'))).toEqual([]);
  });

  it('the TextPointers resolve to the ASM kinds: text, text with a cry, the guru as a handler, and the shared HM text', () => {
    const tables = JSON.parse(readFileSync('data/text_programs.json', 'utf8')).textPointers;
    expect(tables.VermilionPidgeyHouse_TextPointers).toEqual([
      { call: 'text', program: 'VermilionPidgeyHouseYoungsterText' },
      { call: 'text', program: 'VermilionPidgeyHousePidgeyText' },
      { call: 'text', program: 'VermilionPidgeyHouseLetterText' }]);
    expect(tables.VermilionOldRodHouse_TextPointers).toEqual([{ call: 'handler' }]);
    expect(tables.VermilionTradeHouse_TextPointers).toEqual([{ call: 'text', program: 'VermilionTradeHouseGentlemanText' }]);
    const all = programs();
    expect(all.VermilionPidgeyHousePidgeyText.map(op => op.op)).toEqual(['far', 'asm']);
    expect(all.VermilionTradeHouseGentlemanText).toEqual([{ op: 'far', program: 'TeachingHMsText' }]);
    expect(all.TeachingHMsText[0]).toMatchObject({ op: 'text' });
  });

  it('the TakeThis text is far, sound_get_item_1, far: the sound plays between its two texts', () => {
    expect(programs()['VermilionOldRodHouseFishingGuruText.TakeThisText'].map(op => [op.op, op.program ?? op.sound])).toEqual([
      ['far', '_VermilionOldRodHouseFishingGuruTakeThisText'], ['sound', 'get_item1'],
      ['far', '_VermilionOldRodHouseFishingGuruFishingIsAWayOfLifeText']]);
  });

  it('registers exactly the Pidgey (2) and the guru (1) as handlers, and no others in the three houses', () => {
    expect(getTextHandler(VERMILION_PIDGEY_HOUSE, 2)).toBe(vermilionPidgeyHousePidgeyText);
    expect(getTextHandler(VERMILION_OLD_ROD_HOUSE, 1)).toBe(vermilionOldRodHouseFishingGuruText);
    for (const [name, id] of [[VERMILION_PIDGEY_HOUSE, 1], [VERMILION_PIDGEY_HOUSE, 3], ['VermilionTradeHouse', 1]] as const) {
      expect(getTextHandler(name, id), `${name}:${id}`).toBeUndefined();
    }
  });
});

describe('C1 checkpoint-04 Vermilion small houses: handlers', () => {
  it('the Pidgey: its text, then PIDGEY (internal $24) through PlayCry, which waits for the cry to finish', () => {
    const flow = vermilionPidgeyHousePidgeyText();
    expect(flow.map(c => c.type)).toEqual(['displayOpen', 'printText', 'playCry', 'displayClose']);
    expect(flow[2]).toEqual({ type: 'playCry', species: 0x24 });
    expect(printed(flow)).toEqual(['VermilionPidgeyHousePidgeyText']);
  });

  it('the guru with the bit clear asks; NO prints ThatsSoDisappointing and never touches the bit', () => {
    const flow = vermilionOldRodHouseFishingGuruText();
    expect(printed(flow)).toEqual(['VermilionOldRodHouseFishingGuruText.DoYouLikeToFishText']);
    const choice = flow.find(c => c.type === 'yesNoChoice');
    if (choice?.type !== 'yesNoChoice') throw new Error('the question has no YES/NO choice');
    expect(printed(choice.no)).toEqual(['VermilionOldRodHouseFishingGuruText.ThatsSoDisappointingText']);
    expect(choice.no.some(c => c.type === 'callback' || c.type === 'giveItem')).toBe(false);
    expect(isStatusFlag1Set(BIT_GOT_OLD_ROD)).toBe(false);
  });

  it('YES gives OLD_ROD x1; the bit is the first success command, before TakeThis, which carries the item name', () => {
    const flow = vermilionOldRodHouseFishingGuruText();
    const choice = flow.find(c => c.type === 'yesNoChoice');
    if (choice?.type !== 'yesNoChoice') throw new Error('no choice');
    const gift = choice.yes[0];
    if (gift.type !== 'giveItem') throw new Error('the YES branch does not give an item');
    expect([gift.itemId, gift.count]).toEqual(['OLD_ROD', 1]);
    const [setBit, take] = gift.successCommands ?? [];
    expect(setBit?.type).toBe('callback');
    expect(take).toEqual({ type: 'printText', program: 'VermilionOldRodHouseFishingGuruText.TakeThisText',
      bindings: { stringBuffer: getItemName('OLD_ROD') } });
    expect(gift.successCommands).toHaveLength(2);
    expect(isStatusFlag1Set(BIT_GOT_OLD_ROD)).toBe(false);
    if (setBit?.type === 'callback') setBit.fn();
    expect(isStatusFlag1Set(BIT_GOT_OLD_ROD)).toBe(true);
    expect(getStatusFlags1()).toBe(1 << 3); // BIT_GOT_OLD_ROD is bit 3 (constants/ram_constants.asm), and nothing else moves
  });

  it('a full bag: NoRoom only, and the bit stays clear', () => {
    const choice = vermilionOldRodHouseFishingGuruText().find(c => c.type === 'yesNoChoice');
    if (choice?.type !== 'yesNoChoice') throw new Error('no choice');
    const gift = choice.yes[0];
    if (gift.type !== 'giveItem') throw new Error('no gift');
    expect(printed(gift.failCommands ?? [])).toEqual(['VermilionOldRodHouseFishingGuruText.NoRoomText']);
    expect((gift.failCommands ?? []).some(c => c.type === 'callback')).toBe(false);
    expect(isStatusFlag1Set(BIT_GOT_OLD_ROD)).toBe(false);
  });

  it('with the bit set: HowAreTheFishBiting only, and no question or gift', () => {
    setStatusFlag1(BIT_GOT_OLD_ROD);
    const flow = vermilionOldRodHouseFishingGuruText();
    expect(printed(flow)).toEqual(['VermilionOldRodHouseFishingGuruText.HowAreTheFishBitingText']);
    expect(flow.some(c => c.type === 'yesNoChoice' || c.type === 'giveItem')).toBe(false);
  });

  it('the OLD ROD item name is the cartridge name, so the received text reads "an OLD ROD"', () => {
    expect(getItemName('OLD_ROD')).toBe('OLD ROD');
  });
});

describe('C1 checkpoint-04 Vermilion small houses: live', () => {
  it('the guru gives the rod once, sets the bit, and the bit and the rod survive a save and Continue', async () => {
    await world('VermilionOldRodHouse', 2, 5);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 100);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'VermilionOldRodHouseFishingGuruText.DoYouLikeToFishText' });
    until(() => isStatusFlag1Set(BIT_GOT_OLD_ROD), () => frameNow() % 4 === 0 ? ['a'] : [], 4000);
    expect(host.bag.getCount('OLD_ROD')).toBe(1);
    until(() => host.state === 'overworld', () => frameNow() % 4 === 0 ? ['a'] : [], 4000);
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try { host.writeSave(); restoreStatusFlags1(0); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
    expect(isStatusFlag1Set(BIT_GOT_OLD_ROD)).toBe(true);
    expect(host.bag.getCount('OLD_ROD')).toBe(1);
    await world('VermilionOldRodHouse', 2, 5);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 100);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'VermilionOldRodHouseFishingGuruText.HowAreTheFishBitingText' });
    expect(getActiveScript()?.commands.some(c => c.type === 'yesNoChoice')).toBe(false);
  });

  // The plain text_far NPCs open the map text box (state 'textbox', no script); their lines are checked in the data tests above.
  it.each([
    ['VermilionPidgeyHouse', 5, 4],
    ['VermilionPidgeyHouse', 4, 4],
    ['VermilionTradeHouse', 3, 6],
  ] as const)('talking to the %s NPC at (%i,%i) opens the text box', async (house, x, y) => {
    await world(house, x, y);
    host.player.direction = 'up';
    until(() => host.state === 'textbox', () => ['a'], 100);
    expect(host.state).toBe('textbox');
  });

  it('a full bag at the guru: the no-room text, no rod, and the bit stays clear', async () => {
    for (const id of getAllItemIds()) if (!host.bag.add(id)) break;
    await world('VermilionOldRodHouse', 2, 5);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 100);
    until(() => getActiveScript()?.commands.some(c => c.type === 'printText' && c.program === 'VermilionOldRodHouseFishingGuruText.NoRoomText') === true,
      () => frameNow() % 4 === 0 ? ['a'] : [], 4000);
    until(() => host.state === 'overworld', () => frameNow() % 4 === 0 ? ['a'] : [], 4000);
    expect(host.bag.getCount('OLD_ROD')).toBe(0);
    expect(isStatusFlag1Set(BIT_GOT_OLD_ROD)).toBe(false);
  });

  it.each([
    ['VermilionCity', 23, 20, 'up', 'VermilionPidgeyHouse', [2, 7], 'VermilionPidgeyHouse', 'VermilionCity', 'down', [23, 19]],
    ['VermilionCity', 15, 14, 'up', 'VermilionTradeHouse', [2, 7], 'VermilionTradeHouse', 'VermilionCity', 'down', [15, 13]],
    ['VermilionCity', 7, 4, 'up', 'VermilionOldRodHouse', [2, 7], 'VermilionOldRodHouse', 'VermilionCity', 'down', [7, 3]],
  ] as const)('walks %s (%i,%i) into %s and back out at the city door, with Pikachu following', async (
    city, x, y, direction, house, inside, from, back, backDirection, outside) => {
    await stepWarp(city, x, y, direction, house);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual(inside);
    expect(host.pikachuFollower.visible).toBe(true);
    resetMainBattleRig();
    await stepWarp(from, 2, 6, backDirection, back);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual(outside);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it('plays each house its theme (MUSIC_VERMILION, MUSIC_CITIES2, MUSIC_VERMILION) and the palette is VERMILION', async () => {
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    for (const [name, track] of [['VermilionPidgeyHouse', 'vermilion'], ['VermilionOldRodHouse', 'cities2'], ['VermilionTradeHouse', 'vermilion']] as const) {
      music.mockClear();
      await world(name, 2, 5, []);
      until(() => music.mock.calls.some(c => c[0] === track), () => [], 900);
      expect(music.mock.calls.map(c => c[0])).toContain(track);
      expect(getMapPalette(name)).toBe('VERMILION');
      resetMainBattleRig();
    }
  });

  it('adds the three houses to the debug destinations', () => {
    const debug = readFileSync('src/debug.ts', 'utf8');
    for (const name of ['VermilionPidgeyHouse', 'VermilionOldRodHouse', 'VermilionTradeHouse']) expect(debug).toContain(`map: '${name}', warpId: 0`);
  });
});
