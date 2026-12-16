import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import type { ScriptCommand } from '../script/types';
import { Bag, getAllItemIds } from '../items';
import { clearFlag, getMapScript, setMapScript, getPikachuMapScriptFlags, setPikachuMapScriptActive, hasFlag, setFlag,
  restorePikachuMapScriptFlags } from '../events';
import { isPikachuFollowingDisabled } from '../pikachu/pikachu_following';
import { getPikachuMood, restorePikachuHappiness } from '../pikachu/pikachu_happiness';
import { billPokemonText } from '../story/bills_house';
import { getTextHandler } from '../story/text_handlers';
import { getHiddenEventScript, interactionDisplay } from '../story/hidden_events';
import { canUseEscapeRope } from './escape_rope';
import { getMapPalette } from '../renderer/palettes';
import { host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world, frameNow } from '../test/main_battle_rig';
import { isObjectHidden, TOGGLE, toggleableObjectList, showObject } from './toggleable_objects';
import { getActiveScript } from '../script/script_controller';
import { CONNECTION_SPAWN_STATE, warpSpawnState } from '../pikachu/pikachu_spawn';
import { setNoBattles } from './no_battles';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const names = (commands: ScriptCommand[]) => commands.map(c => c.type === 'printText' ? c.program : c.type);
const pulse = () => frameNow() % 8 < 4 ? ['a' as const] : [];
beforeAll(() => loadMainBattleRig());
beforeEach(() => { resetMainBattleRig(); setMapScript('BillsHouse', 0); restorePikachuMapScriptFlags(0); });
afterEach(() => { host.reset(); for (const f of ['LEFT_BILLS_HOUSE_AFTER_HELPING', 'USED_CELL_SEPARATOR_ON_BILL', 'BILL_SAID_USE_CELL_SEPARATOR']) clearFlag(f); });

describe("Bill's house", () => {
  it('pins the interior, both return doors, toggles, PC coordinate and music', () => {
    const house = map('BillsHouse');
    expect([house.width, house.height, house.tileset, house.borderBlock, house.connections])
      .toEqual([4, 4, 'INTERIOR', 13, []]);
    expect(house.warps).toEqual([{ x: 2, y: 7, destMap: 'Route25', destWarpId: 0 },
      { x: 3, y: 7, destMap: 'Route25', destWarpId: 0 }]);
    expect(house.hiddenEvents).toEqual([{ x: 1, y: 4, scriptId: 'BILLS_HOUSE_PC', facing: 'up' }]);
    expect(house.npcs.map(n => [n.id, n.x, n.y, n.trainerClass])).toEqual([
      ['bill_pokemon', 6, 5, undefined], ['bill1', 4, 4, undefined], ['bill2', 6, 5, undefined],
    ]);
    expect(toggleableObjectList('BillsHouse')).toEqual([{ object: 1, index: TOGGLE.BILL_POKEMON },
      { object: 2, index: TOGGLE.BILL_1 }, { object: 3, index: TOGGLE.BILL_2 }]);
    expect([1, 2, 3].map(n => isObjectHidden('BillsHouse', n))).toEqual([false, true, true]);
    expect(readFileSync('src/main.ts', 'utf8')).toContain("BillsHouse: 'cities2'");
    expect(getMapPalette('BillsHouse')).toBe('ROUTE');
    expect(canUseEscapeRope({ mapName: 'BillsHouse', tileset: 'INTERIOR' })).toBe(false);
    expect(CONNECTION_SPAWN_STATE).toBe(2);
    expect(warpSpawnState('Route25', 'OVERWORLD', 'BillsHouse', 'INTERIOR', 'up')).toBe(1);
    expect(warpSpawnState('BillsHouse', 'INTERIOR', 'Route25', 'OVERWORLD', 'down')).toBe(3);
    expect(readFileSync('src/debug.ts', 'utf8')).toContain("map: 'Route25', warpId: 0, stepPos: { x: 4, y: 4 }");
    expect(readFileSync('src/debug.ts', 'utf8')).toContain("map: 'BillsHouse', warpId: 0, stepPos: { x: 2, y: 6 }");
  });

  it('Bill YES and NO both write state 2 after the last text and keep the outer wait', () => {
    expect(getTextHandler('BillsHouse', 1)).toBe(billPokemonText);
    const commands = billPokemonText();
    expect(names(commands)).toEqual(['displayOpen', 'BillsHousePrintBillPokemonText.ImNotAPokemonText', 'yesNoChoice']);
    const choice = commands[2];
    if (choice.type !== 'yesNoChoice') throw new Error('missing YesNoChoice');
    expect(names(choice.yes)).toEqual(['BillsHousePrintBillPokemonText.UseSeparationSystemText', 'setMapScript', 'displayClose']);
    expect(names(choice.no)).toEqual(['BillsHousePrintBillPokemonText.NoYouGottaHelpText',
      'BillsHousePrintBillPokemonText.UseSeparationSystemText', 'setMapScript', 'displayClose']);
    for (const path of [choice.yes, choice.no]) expect(path.slice(-2)).toEqual([
      { type: 'setMapScript', map: 'BillsHouse', state: 2 }, { type: 'displayClose', outerWait: true },
    ]);
  });

  it('PC follows the ASM branch order, including the live separator and its close', () => {
    const display = (flags: string[], facing = 'up') => interactionDisplay({ scriptId: 'BILLS_HOUSE_PC' },
      { hasFlag: flag => flags.includes(flag), facing: facing as 'up', step: { x: 1, y: 5 },
        bag: new Bag(), ownedCount: 0, party: [] }, { tileset: 'INTERIOR', tileTwoAbove: 0 });
    const monitor = [{ type: 'displayOpen', autoBox: true }, { type: 'printText', program: 'BillsHouseMonitorText' },
      { type: 'displayClose', outerWait: true }];
    expect(display([])).toEqual(monitor);
    expect(getHiddenEventScript('BILLS_HOUSE_PC', { hasFlag: () => false, facing: 'up',
      step: { x: 1, y: 5 }, bag: new Bag(), ownedCount: 0, party: [] })).toEqual(monitor);
    expect(display([], 'left')).toBeNull();
    expect(display(['USED_CELL_SEPARATOR_ON_BILL'])).toEqual(monitor);
    expect(display(['USED_CELL_SEPARATOR_ON_BILL', 'BILL_SAID_USE_CELL_SEPARATOR'])).toEqual(monitor);
    const separator = display(['BILL_SAID_USE_CELL_SEPARATOR']);
    expect(separator?.map(c => c.type === 'sound' ? c.name : c.type === 'wait' ? c.frames : c.type))
      .toEqual(['displayOpen', 'printText', 'stopAllMusic', 16, 'switch', 60, 32,
        'tink', 80, 'shrink', 48, 'tink', 32, 'get_item1', 'restoreMapMusic', 'setFlag', 'displayClose']);
    expect(separator?.slice(-2)[0]).toEqual({ type: 'setFlag', flag: 'USED_CELL_SEPARATOR_ON_BILL' });
    expect(separator?.slice(-1)[0]).toEqual({ type: 'displayClose', outerWait: false });
    for (const flags of [['LEFT_BILLS_HOUSE_AFTER_HELPING'],
      ['LEFT_BILLS_HOUSE_AFTER_HELPING', 'USED_CELL_SEPARATOR_ON_BILL']]) {
      const list = display(flags);
      expect(list?.[1]).toEqual({ type: 'printText', program: 'BillsHousePokemonListText1' });
      expect(list?.[list.length - 1]).toEqual({ type: 'displayClose', outerWait: false });
    }
  });

  it('draws Bill-Pokémon during Pikachu’s confused entry (player gate 2026-12-04)', async () => {
    // No world() sprite refresh: the entry script's own UpdateSprites must draw him.
    host.playerParty.push(mon());
    await host.handleWarpLoad('BillsHouse', 0, { x: 3, y: 6 }); await host.finishFade(); host.state = 'overworld';
    host.ow.doorExitStep = false; host.ow.justWarped = false;
    until(() => host.state === 'pikachu_emotion', () => [], 3000);
    expect(getMapScript('BillsHouse')).toBe(0);
    const bill = host.overworldDeps().npcs.find(n => n.data.id === 'bill_pokemon');
    expect(bill?.collisionSprite(host.player.x, host.player.y, 1).available).toBe(true);
  });

  it('talking to Bill live reaches state 2 while the Pokémon stays visible', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
    await world('BillsHouse', 6, 6);
    until(() => getMapScript('BillsHouse') === 1 && host.state === 'overworld', pulse, 6000);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 100);
    until(() => host.state === 'overworld' && !getActiveScript(), pulse, 6000);
    expect(getMapScript('BillsHouse')).toBe(2);
    expect(isObjectHidden('BillsHouse', 1)).toBe(false);
    expect(getPikachuMapScriptFlags() & 0x80).toBe(0x80);
    expect(isPikachuFollowingDisabled()).toBe(true);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, getMapScript('BillsHouse')])
      .toEqual(['BillsHouse', 6, 6, 2]);
    expect(getPikachuMapScriptFlags() & 0x80).toBe(0x80);
    expect(isPikachuFollowingDisabled()).toBe(false);
  });

  it('the live first half moves Bill into the machine and shows Pikachu’s separator face', async () => {
    await world('BillsHouse', 6, 6);
    until(() => getMapScript('BillsHouse') === 1 && host.state === 'overworld', pulse, 6000);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 100);
    until(() => getMapScript('BillsHouse') === 2 && host.state === 'overworld', pulse, 6000);
    expect(isPikachuFollowingDisabled()).toBe(true);
    until(() => getMapScript('BillsHouse') === 4 && host.state === 'overworld', pulse, 12000);
    expect([hasFlag('BILL_SAID_USE_CELL_SEPARATOR'), isObjectHidden('BillsHouse', 1)])
      .toEqual([true, true]);
    expect(hasFlag('USED_CELL_SEPARATOR_ON_BILL')).toBe(false);
    // Position the synthetic player at the PC as if they walked there from Bill.
    host.player.x = 16;
    host.player.y = 80;
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 200);
    until(() => getMapScript('BillsHouse') === 9 && host.state === 'overworld', pulse, 20000);
    expect([hasFlag('USED_CELL_SEPARATOR_ON_BILL'), hasFlag('MET_BILL_2'),
      hasFlag('GOT_SS_TICKET'), host.player.mapStepX, host.player.mapStepY])
      .toEqual([true, true, true, 4, 5]);
  });

  it('places the house debug warp on a walkable step inside the door', async () => {
    await world('BillsHouse', 2, 6);
    expect(host.gameMap.isWalkable(4, 12)).toBe(true);
  });

  it('the saved map-script bit suppresses both the poison stage and walking mood update', async () => {
    const { handleStepComplete } = await import('./overworld_controller');
    await world('Route25', 4, 4);
    host.playerParty[0].status = 'PSN';
    restorePikachuHappiness(90, 100);
    host.ow.stepCounter = 1;
    setPikachuMapScriptActive(true);
    setNoBattles(true); // This test covers the map-script gates, not a Route 25 grass roll.
    expect(handleStepComplete(host.overworldDeps(), host.ow, false)).toBeNull();
    expect(getPikachuMood()).toBe(100);
    setNoBattles(false);
    setPikachuMapScriptActive(false);
    host.ow.stepCounter = 1;
    expect(handleStepComplete(host.overworldDeps(), host.ow, false)?.type).toBe('walkingPoison');
    expect(getPikachuMood()).toBe(101);
  });

  it('Route 25 consumes its load latch once and still clears the map bit on later script runs', async () => {
    await world('Route25', 4, 4);
    expect(host.ow.curMapLoaded2).toBe(true);
    setPikachuMapScriptActive(true);
    until(() => !host.ow.curMapLoaded2, () => [], 200);
    expect(host.ow.curMapLoaded2).toBe(false);
    expect(getPikachuMapScriptFlags() & 0x80).toBe(0);
    setPikachuMapScriptActive(true);
    until(() => (getPikachuMapScriptFlags() & 0x80) === 0, () => [], 200);
    expect(getPikachuMapScriptFlags() & 0x80).toBe(0);
  });

  it('Pewter Pokécenter sets the same bit and Pewter City clears it', async () => {
    await world('PewterPokecenter', 3, 5);
    until(() => (getPikachuMapScriptFlags() & 0x80) !== 0, () => [], 200);
    await world('PewterCity', 10, 10);
    until(() => (getPikachuMapScriptFlags() & 0x80) === 0, () => [], 200);
  });

  it('the live PC separator sets USED only after its initiated text and sounds', async () => {
    await world('BillsHouse', 1, 5);
    setPikachuMapScriptActive(true);
    setMapScript('BillsHouse', 4);
    setFlag('BILL_SAID_USE_CELL_SEPARATOR');
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 200);
    expect(hasFlag('USED_CELL_SEPARATOR_ON_BILL')).toBe(false);
    until(() => hasFlag('USED_CELL_SEPARATOR_ON_BILL'), pulse, 12000);
    expect(getMapScript('BillsHouse')).toBe(4);
    until(() => getMapScript('BillsHouse') === 9 && host.state === 'overworld', pulse, 20000);
    expect([hasFlag('MET_BILL_2'), hasFlag('MET_BILL'), hasFlag('GOT_SS_TICKET'),
      host.bag.getCount('S_S_TICKET'), host.player.mapStepX, host.player.mapStepY])
      .toEqual([true, true, true, 1, 4, 5]);
  });

  it('a full bag defers the ticket and talking to Bill 1 retries the gift', async () => {
    await world('BillsHouse', 4, 5);
    showObject(TOGGLE.BILL_1);
    host.overworldDeps().npcs.find(n => n.data.id === 'bill1')!.hidden = false;
    setPikachuMapScriptActive(true);
    setMapScript('BillsHouse', 8);
    for (const id of getAllItemIds().slice(0, 20)) host.bag.add(id);
    until(() => getMapScript('BillsHouse') === 9 && host.state === 'overworld', pulse, 12000);
    expect([hasFlag('GOT_SS_TICKET'), host.bag.getCount('S_S_TICKET')]).toEqual([false, 0]);
    host.bag.remove(host.bag.items[0].id);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 200);
    until(() => host.state === 'overworld' && hasFlag('GOT_SS_TICKET'), pulse, 8000);
    expect(host.bag.getCount('S_S_TICKET')).toBe(1);
  });

  it('enters from the Route 25 door and leaves at the same door with Pikachu', async () => {
    await world('Route25', 45, 4);
    host.player.direction = 'up';
    for (let i = 0; i < 80 && host.gameMap.mapData?.name === 'Route25'; i++) { tick(['up']); await Promise.resolve(); }
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('BillsHouse');
    expect(host.pikachuFollower.visible).toBe(true);
    until(() => getMapScript('BillsHouse') === 1 && host.state === 'overworld', pulse, 6000);
    until(() => host.player.mapStepY === 5 && !host.player.isBusy, () => ['up'], 500);
    host.player.direction = 'down';
    for (let i = 0; i < 500 && host.gameMap.mapData?.name === 'BillsHouse'; i++) { tick(['down']); await Promise.resolve(); }
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route25', 45, 3]);
    expect(host.pikachuFollower.visible).toBe(true);
  });
});
