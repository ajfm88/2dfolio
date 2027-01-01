import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameButton } from '../core';
import type { GiveResult } from '../field_give_pokemon';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from '../story/text_handlers';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import * as audio from '../audio';
import { getItemPrice } from '../items';
import { getMapPalette } from '../renderer/palettes';
import { getTextProgramData } from '../text/program_data';
import { getActiveScript } from '../script/script_controller';
import {
  getFirstLockTrashCanIndex, getMapScript, hasFlag, isPikachuMapScriptActive, restoreFirstLockTrashCanIndex,
  setFirstLockTrashCanIndex, setFlag, setMapScript, setPikachuMapScriptActive,
} from '../events';
import { getTextHandler } from '../story/text_handlers';
import {
  VERMILION_CITY, VERMILION_DEFAULT, VERMILION_PLAYER_ALLOWED_TO_PASS, VERMILION_PLAYER_EXIT_SHIP,
  VERMILION_PLAYER_MOVING_UP1, VERMILION_PLAYER_MOVING_UP2, gambler1Text, machopText, officerJennyText, sailor1Text,
} from '../story/vermilion_city';
import { currentOverworldRandom, installOverworldRandom } from './overworld_random';
import { rollFirstLockTrashCanIndex } from './vermilion_city';
import { runMapScript } from './overworld_controller';
import { canUseEscapeRope, escapeRopeDestination } from './escape_rope';

// C1 checkpoint-03: Vermilion City (seven objects, seven signs, nine doors, hidden MAX_ETHER), its Pokecenter and
// Mart, the S.S. Anne ticket check, the trash-can roll and the Officer Jenny gift. Route 6's south connection is
// asserted in route6.test.ts as well.

interface GeneratedMap {
  width: number; height: number; tileset: string; borderBlock: number;
  connections: { direction: string; mapName: string; offset: number }[];
  warps: { x: number; y: number; destMap: string; destWarpId: number }[];
  signs?: { textId: number; x: number; y: number; text: string }[];
  npcs?: { id: string; sprite: string; x: number; y: number; movement: string; dialogue?: string; textId?: number; shopItems?: string[] }[];
  hiddenEvents?: { x: number; y: number; item?: string; flag?: string; facing?: string; program?: string; scriptId?: string }[];
}

const map = (name: string): GeneratedMap => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as GeneratedMap;
const live = host as typeof host & { handleBlackoutWarp(): void; beginEscapeRope(): void };
const pass = (): ReturnType<typeof runMapScript> => runMapScript(host.overworldDeps(), host.ow, true);
const commandsOf = (action: ReturnType<typeof runMapScript>): ScriptCommand[] => (action?.type === 'script' ? action.commands : []);
const printed = (commands: ScriptCommand[]): string[] => commands.flatMap(c => (c.type === 'printText' ? [c.program] : []));
const pulse = (): GameButton[] => (frameNow() % 4 === 0 ? ['a'] : []);

/** Ticks one frame at a time and yields a microtask between frames, so the async warp, transition and escape-rope
 *  code can run (the synchronous until() cannot advance them). */
async function drive(frames: number, pressed: GameButton[] | (() => GameButton[]), stop: () => boolean): Promise<void> {
  for (let i = 0; i < frames && !stop(); i++) { tick(typeof pressed === 'function' ? pressed() : pressed); await Promise.resolve(); }
}

function textCtx(step: { x: number; y: number }, facing: TextHandlerContext['facing'] = 'down'): TextHandlerContext {
  return { hasFlag, bag: host.bag, ownedCount: 0, facing, step, party: [] };
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  restoreFirstLockTrashCanIndex(0);
  for (const id of ['S_S_TICKET', 'MAX_ETHER']) {
    const count = host.bag.getCount(id);
    if (count > 0) host.bag.remove(id, count);
  }
});
afterEach(() => vi.restoreAllMocks());

describe('C1 checkpoint-03 Vermilion City: extracted data', () => {
  it('extracts the city header with its north and east Route 11 connections and border block 67 ($43)', () => {
    const city = map('VermilionCity');
    expect([city.width, city.height, city.tileset, city.borderBlock]).toEqual([20, 18, 'OVERWORLD', 67]);
    expect(city.connections).toEqual([
      { direction: 'north', mapName: 'Route6', offset: 5 }, { direction: 'east', mapName: 'Route11', offset: 4 },
    ]);
  });

  it('keeps Route 6 north to Saffron and south to VermilionCity at offset -5', () => {
    expect(map('Route6').connections).toEqual([
      { direction: 'north', mapName: 'SaffronCity', offset: -5 },
      { direction: 'south', mapName: 'VermilionCity', offset: -5 },
    ]);
  });

  it('keeps nine doors in ROM order, including the extracted S.S. Anne Dock', () => {
    const warps = map('VermilionCity').warps;
    expect(warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
      [11, 3, 'VermilionPokecenter', 0], [9, 13, 'PokemonFanClub', 0], [23, 13, 'VermilionMart', 0],
      [12, 19, 'VermilionGym', 0], [23, 19, 'VermilionPidgeyHouse', 0], [18, 31, 'VermilionDock', 0],
      [19, 31, 'VermilionDock', 0], [15, 13, 'VermilionTradeHouse', 0], [7, 3, 'VermilionOldRodHouse', 0],
    ]);
    expect(warps.filter(w => w.destMap.startsWith('UnknownMap_'))).toHaveLength(0);
  });

  it('has seven signs at the ROM coordinates, text IDs 8 to 14, with the texts pret prints', () => {
    const signs = map('VermilionCity').signs ?? [];
    expect(signs.map(s => [s.textId, s.x, s.y])).toEqual([[8, 27, 3], [9, 37, 13], [10, 24, 13], [11, 12, 3],
      [12, 7, 13], [13, 7, 19], [14, 29, 15]]);
    expect(signs[0].text).toBe('VERMILION CITY\nThe Port of\nExquisite Sunsets');
    expect(signs[6].text).toBe('VERMILION HARBOR');
  });

  it('has seven objects in ROM order; four have no ROM dialogue because their text is an engine handler', () => {
    const npcs = map('VermilionCity').npcs ?? [];
    expect(npcs.map(n => [n.id, n.sprite, n.x, n.y, n.movement])).toEqual([
      ['beauty', 'cooltrainer_f', 19, 7, 'walk'], ['gambler1', 'gambler', 14, 6, 'stay'],
      ['sailor1', 'sailor', 19, 30, 'stay'], ['gambler2', 'gambler', 30, 7, 'stay'],
      ['machop', 'monster', 29, 9, 'walk'], ['sailor2', 'sailor', 25, 27, 'walk'],
      ['officer_jenny', 'officer_jenny', 19, 15, 'stay'],
    ]);
    expect(npcs.filter(n => n.dialogue === '').map(n => n.id)).toEqual(['gambler1', 'sailor1', 'machop', 'officer_jenny']);
    expect(npcs[0].dialogue).toMatch(/^We're careful/);
  });

  it('hides one MAX_ETHER at (14,11) behind its own flag', () => {
    expect(map('VermilionCity').hiddenEvents).toEqual([
      { x: 14, y: 11, item: 'MAX_ETHER', flag: 'HIDDEN_ITEM_VERMILION_CITY_MAX_ETHER' }]);
  });

  it('has the Pokecenter: 7x4, two doors back to the city, five objects, the PC at (13,3) and the bench guy at (0,4)', () => {
    const center = map('VermilionPokecenter');
    expect([center.width, center.height, center.tileset, center.borderBlock]).toEqual([7, 4, 'POKECENTER', 0]);
    expect(center.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([[3, 7, 'VermilionCity', 0], [4, 7, 'VermilionCity', 0]]);
    expect(center.connections).toEqual([]);
    expect(center.npcs?.map(n => [n.id, n.x, n.y])).toEqual([['nurse', 3, 1], ['fishing_guru', 10, 5], ['sailor', 5, 4],
      ['link_receptionist', 11, 2], ['chansey', 4, 1]]);
    // pret's order: OpenPokemonCenterPC at (13,3), then PrintBenchGuyText at (0,4), whose facing is BenchGuyTextPointers' LEFT.
    expect(center.hiddenEvents?.map(e => [e.x, e.y, e.facing])).toEqual([[13, 3, 'up'], [0, 4, 'left']]);
  });

  it('has the Mart: 4x4, two doors back to the city at warp 2, three objects and six stocked items', () => {
    const mart = map('VermilionMart');
    expect([mart.width, mart.height, mart.tileset, mart.borderBlock]).toEqual([4, 4, 'MART', 0]);
    expect(mart.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([[3, 7, 'VermilionCity', 2], [4, 7, 'VermilionCity', 2]]);
    expect(mart.npcs?.map(n => n.id)).toEqual(['clerk', 'cooltrainer_m', 'cooltrainer_f']);
    expect(mart.npcs?.[0].shopItems).toEqual(['POKE_BALL', 'SUPER_POTION', 'ICE_HEAL', 'AWAKENING', 'PARALYZE_HEAL', 'REPEL']);
  });

  it("prices the six Mart items at pret's ItemPrices (data/items/prices.asm), through the port's own price lookup", () => {
    expect(['POKE_BALL', 'SUPER_POTION', 'ICE_HEAL', 'AWAKENING', 'PARALYZE_HEAL', 'REPEL'].map(id => getItemPrice(id)))
      .toEqual([200, 700, 250, 200, 200, 350]);
  });

  it('keeps the TextPointers tables at 14, 5 and 3 entries, and the program keys the handlers print exist', () => {
    const data = getTextProgramData();
    expect(data.textPointers.VermilionCity_TextPointers).toHaveLength(14);
    expect(data.textPointers.VermilionPokecenter_TextPointers).toHaveLength(5);
    expect(data.textPointers.VermilionMart_TextPointers).toHaveLength(3);
    for (const key of ['VermilionCitySailor1Text.DoYouHaveATicketText', 'VermilionCitySailor1Text.YouNeedATicketText',
      'VermilionCitySailor1Text.FlashedTicketText', 'VermilionCitySailor1Text.ShipSetSailText',
      'VermilionCitySailor1Text.WelcomeToSSAnneText', 'VermilionCityGambler1Text.DidYouSeeText',
      'VermilionCityGambler1Text.SSAnneDepartedText', 'VermilionCityMachopText', 'VermilionCityMachopText.StompingTheLandFlatText',
      'OfficerJennyText1', 'OfficerJennyText2', 'OfficerJennyText3', 'OfficerJennyText4', 'OfficerJennyText5',
      'VermilionCityPrintSignText.text', 'VermilionCityPrintHarborSignText.text', 'VermilionPokecenterFishingGuruText',
      'VermilionMartCooltrainerMText']) {
      expect(data.programs, key).toHaveProperty([key]);
    }
    expect(data.programs['VermilionCityPrintSignText.text']).toEqual([{ op: 'far', program: '_VermilionCitySignText' }]);
  });

  it('registers handlers for Gambler1, Sailor1, Machop, Jenny and the Pokecenter Chansey, and no others', () => {
    for (const id of [2, 3, 5, 7]) expect(getTextHandler(VERMILION_CITY, id), `text ${id}`).toBeDefined();
    for (const id of [1, 4, 6]) expect(getTextHandler(VERMILION_CITY, id), `text ${id}`).toBeUndefined();
    expect(getTextHandler('VermilionPokecenter', 5)).toBeDefined();
  });
});

describe('C1 checkpoint-03 Vermilion City: the walk and the edges', () => {
  it('walks Route 6 south into Vermilion with Pikachu following, and back north to Route 6', async () => {
    // Start below the two trainers at (11,30) and (11,31): they face left along rows 30 and 31 with sight 3.
    // The default party leads with Pikachu, so the follower is on the map.
    await world('Route6', 9, 33);
    host.player.direction = 'down';
    await drive(300, ['down'], () => host.gameMap.mapData?.name === 'VermilionCity');
    await drive(300, [], () => host.state === 'overworld');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['VermilionCity', 19, 0]);
    expect(host.pikachuFollower.visible).toBe(true);
    host.player.direction = 'up';
    await drive(300, ['up'], () => host.gameMap.mapData?.name === 'Route6');
    await drive(300, [], () => host.state === 'overworld');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route6', 9, 35]);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it('the east edge is a wall: walking right stops at column 39 and the map does not change', async () => {
    await world('VermilionCity', 36, 5, []);
    host.player.direction = 'right';
    for (let i = 0; i < 200; i++) tick(['right']);
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['VermilionCity', 39, 5]);
  });
});

describe('C1 checkpoint-03 Vermilion City: the map script', () => {
  const pushUp = { type: 'pushPlayer', direction: 'up' } as const;

  it('on the ticket square facing down with no ticket: the sailor refuses, then the player is pushed up to MOVING_UP1', async () => {
    await world('VermilionCity', 18, 30, []);
    host.player.direction = 'down';
    setMapScript(VERMILION_CITY, VERMILION_DEFAULT);
    const commands = commandsOf(pass());
    expect(printed(commands)).toEqual(['VermilionCitySailor1Text.DoYouHaveATicketText', 'VermilionCitySailor1Text.YouNeedATicketText']);
    const expand = commands.find((c): c is Extract<ScriptCommand, { type: 'expand' }> => c.type === 'expand');
    expect(expand?.build()).toEqual([{ type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_PLAYER_MOVING_UP1 }, pushUp]);
  });

  it('with an S.S. TICKET the sailor flashes it and sets ALLOWED_TO_PASS; nothing is pushed', async () => {
    host.bag.add('S_S_TICKET');
    await world('VermilionCity', 18, 30, []);
    host.player.direction = 'down';
    setMapScript(VERMILION_CITY, VERMILION_DEFAULT);
    const commands = commandsOf(pass());
    expect(printed(commands)).toEqual(['VermilionCitySailor1Text.DoYouHaveATicketText', 'VermilionCitySailor1Text.FlashedTicketText']);
    expect(commands).toContainEqual({ type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_PLAYER_ALLOWED_TO_PASS });
    const expand = commands.find((c): c is Extract<ScriptCommand, { type: 'expand' }> => c.type === 'expand');
    expect(expand?.build()).toEqual([]);
  });

  it('does nothing off the ticket square, or when facing another way', async () => {
    await world('VermilionCity', 18, 29, []);
    host.player.direction = 'down';
    expect(commandsOf(pass())).toEqual([]);
    await world('VermilionCity', 18, 30, []);
    host.player.direction = 'left';
    expect(commandsOf(pass())).toEqual([]);
  });

  it('the sailor greets from in front of or behind the guard, or when facing right; from the other squares he checks the ticket', () => {
    const greets = (step: { x: number; y: number }, facing: TextHandlerContext['facing']) => printed(sailor1Text(textCtx(step, facing)));
    expect(greets({ x: 18, y: 30 }, 'right')).toEqual(['VermilionCitySailor1Text.WelcomeToSSAnneText']);
    expect(greets({ x: 19, y: 29 }, 'down')).toEqual(['VermilionCitySailor1Text.WelcomeToSSAnneText']);
    expect(greets({ x: 19, y: 31 }, 'up')).toEqual(['VermilionCitySailor1Text.WelcomeToSSAnneText']);
    expect(greets({ x: 18, y: 30 }, 'down')).toEqual(['VermilionCitySailor1Text.DoYouHaveATicketText', 'VermilionCitySailor1Text.YouNeedATicketText']);
    expect(greets({ x: 20, y: 30 }, 'left')).toEqual(['VermilionCitySailor1Text.DoYouHaveATicketText', 'VermilionCitySailor1Text.YouNeedATicketText']);
  });

  it('MOVING_UP1 waits DelayFrames(10) and then returns to DEFAULT', async () => {
    await world('VermilionCity', 18, 29, []);
    setMapScript(VERMILION_CITY, VERMILION_PLAYER_MOVING_UP1);
    expect(commandsOf(pass())).toEqual([{ type: 'wait', frames: 10 }, { type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_DEFAULT }]);
  });

  it('EXIT_SHIP sets wJoyIgnore to all buttons and pushes two steps up; MOVING_UP2 clears it and returns to DEFAULT', async () => {
    await world('VermilionCity', 18, 29, []);
    setMapScript(VERMILION_CITY, VERMILION_PLAYER_EXIT_SHIP);
    expect(commandsOf(pass())).toEqual([{ type: 'joyIgnore', mask: 'all' },
      { type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_PLAYER_MOVING_UP2 }, pushUp, pushUp]);
    setMapScript(VERMILION_CITY, VERMILION_PLAYER_MOVING_UP2);
    expect(commandsOf(pass())).toEqual([{ type: 'joyIgnore', mask: 'none' }, { type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_DEFAULT }]);
  });

  it('ALLOWED_TO_PASS stays while the player stands on the ticket square, and returns to DEFAULT once they step off', async () => {
    await world('VermilionCity', 18, 30, []);
    setMapScript(VERMILION_CITY, VERMILION_PLAYER_ALLOWED_TO_PASS);
    expect(commandsOf(pass())).toEqual([]);
    expect(getMapScript(VERMILION_CITY)).toBe(VERMILION_PLAYER_ALLOWED_TO_PASS);
    await world('VermilionCity', 18, 29, []);
    setMapScript(VERMILION_CITY, VERMILION_PLAYER_ALLOWED_TO_PASS);
    pass();
    expect(getMapScript(VERMILION_CITY)).toBe(VERMILION_DEFAULT);
  });

  it('clears the Pikachu map-script flag on every pass', async () => {
    await world('VermilionCity', 18, 29, []);
    setPikachuMapScriptActive(true);
    pass();
    expect(isPikachuMapScriptActive()).toBe(false);
  });

  it('the S.S. Anne callback (BIT_CUR_MAP_LOADED_2) walks the player out once the ship has left, in the same pass', async () => {
    await world('VermilionCity', 18, 29, []);
    setFlag('SS_ANNE_LEFT');
    setMapScript(VERMILION_CITY, VERMILION_DEFAULT);
    host.ow.curMapLoaded2 = true;
    expect(commandsOf(pass())).toEqual([{ type: 'joyIgnore', mask: 'all' },
      { type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_PLAYER_MOVING_UP2 }, pushUp, pushUp]);
    expect(host.ow.curMapLoaded2).toBe(false);
    expect(hasFlag('WALKED_PAST_GUARD_AFTER_SS_ANNE_LEFT')).toBe(true);
    setMapScript(VERMILION_CITY, VERMILION_DEFAULT);
    host.ow.curMapLoaded2 = true;
    expect(commandsOf(pass())).toEqual([]);
    expect(getMapScript(VERMILION_CITY)).toBe(VERMILION_DEFAULT);
  });

  it('the S.S. Anne callback is silent before the ship has left', async () => {
    await world('VermilionCity', 18, 29, []);
    setMapScript(VERMILION_CITY, VERMILION_DEFAULT);
    host.ow.curMapLoaded2 = true;
    expect(commandsOf(pass())).toEqual([]);
    expect(hasFlag('WALKED_PAST_GUARD_AFTER_SS_ANNE_LEFT')).toBe(false);
    expect(getMapScript(VERMILION_CITY)).toBe(VERMILION_DEFAULT);
  });

  it('sets the Fan Club leave flag once the bike voucher is in hand (checkpoint-05 reads it)', async () => {
    await world('VermilionCity', 18, 29, []);
    pass();
    expect(hasFlag('LEFT_FANCLUB_AFTER_BIKE_VOUCHER')).toBe(false);
    setFlag('GOT_BIKE_VOUCHER');
    pass();
    expect(hasFlag('LEFT_FANCLUB_AFTER_BIKE_VOUCHER')).toBe(true);
  });
});

describe('C1 checkpoint-03 Vermilion City: the trash-can roll', () => {
  it('rolls (hRandomAdd + hRandomSub + carry) & $0E, with Random entered at carry 0 and the carry it leaves', () => {
    const original = currentOverworldRandom();
    const carryIns: (0 | 1)[] = [];
    try {
      for (const [carry, expected] of [[1, 0x04], [0, 0x02]] as const) {
        installOverworldRandom({ hRandomAdd: 0x01, hRandomSub: 0x02, carry, random(carryIn) { carryIns.push(carryIn); return 0x01; } });
        expect(rollFirstLockTrashCanIndex()).toBe(expected);
      }
      expect(carryIns).toEqual([0, 0]);
    } finally { installOverworldRandom(original); }
  });

  it('every roll is even and in 0 to 14', async () => {
    await world('VermilionCity', 18, 29, []);
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) {
      host.ow.curMapLoaded1 = true;
      pass();
      const index = getFirstLockTrashCanIndex();
      expect(index % 2).toBe(0);
      expect(index).toBeLessThanOrEqual(14);
      seen.add(index);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('rolls on entry: EnterMap sets BIT_CUR_MAP_LOADED_1, and the first pass consumes it', async () => {
    setFirstLockTrashCanIndex(0x7f);
    host.ow.curMapLoaded1 = false; // consumed on the map before, so only EnterMap can set it again
    await world('VermilionCity', 18, 29, []);
    expect(host.ow.curMapLoaded1).toBe(true);
    pass();
    expect(host.ow.curMapLoaded1).toBe(false);
    expect(getFirstLockTrashCanIndex()).not.toBe(0x7f);
    expect(getFirstLockTrashCanIndex() % 2).toBe(0);
  });

  it('rolls after a battle: the battle return sets BIT_CUR_MAP_LOADED_1 and _2, and the next pass rolls', async () => {
    await world('VermilionCity', 18, 29, [mon(25, 45)]);
    pass();
    setFirstLockTrashCanIndex(0x7f);
    host.ow.destinationWarpId = 0x45;
    host.startBattle(mon(16, 2));
    until(() => host.state === 'battle');
    until(() => host.state !== 'battle', pulse);
    until(() => host.state === 'overworld', pulse, 1200);
    expect([host.ow.curMapLoaded1, host.ow.curMapLoaded2, host.ow.destinationWarpId]).toEqual([true, true, 0xff]);
    pass();
    expect(getFirstLockTrashCanIndex()).not.toBe(0x7f);
    expect(getFirstLockTrashCanIndex() % 2).toBe(0);
  });

  it('a connection crossing does not set BIT_CUR_MAP_LOADED_1: walking in from Route 6 does not roll', async () => {
    await world('Route6', 9, 33, []);
    host.ow.curMapLoaded1 = false;
    host.ow.curMapLoaded2 = false;
    host.ow.destinationWarpId = 0x66;
    setFlag('SS_ANNE_LEFT');
    setFirstLockTrashCanIndex(0x7f);
    host.player.direction = 'down';
    await drive(300, ['down'], () => host.gameMap.mapData?.name === 'VermilionCity');
    // connectToMap finishes after performMapConnection's awaits: let it settle before the passes
    // (C2 checkpoint-05a review finding 1: without this the connection's own writes land after the asserts).
    for (let i = 0; i < 20; i++) await new Promise(resolve => setTimeout(resolve, 0));
    await drive(30, [], () => false);
    expect(getMapScript(VERMILION_CITY)).toBe(VERMILION_DEFAULT); // no EXIT_SHIP walk-out from a connection
    expect(getFirstLockTrashCanIndex()).toBe(0x7f);
    expect([host.ow.curMapLoaded1, host.ow.curMapLoaded2, host.ow.destinationWarpId,
      hasFlag('WALKED_PAST_GUARD_AFTER_SS_ANNE_LEFT')]).toEqual([false, false, 0x66, false]);
  });

  it('is saved across Continue, and Continue sets BIT_CUR_MAP_LOADED_1 so the next pass rolls again', async () => {
    await world('VermilionCity', 18, 29, []);
    pass();
    setFirstLockTrashCanIndex(0x0a);
    await saveAndContinue();
    expect(getFirstLockTrashCanIndex()).toBe(0x0a);
    expect(host.ow.curMapLoaded1).toBe(true);
  });

  it('an older save without the field loads the index as 0', async () => {
    await world('VermilionCity', 18, 29, []);
    setFirstLockTrashCanIndex(0x0c);
    await saveAndContinue(value => { delete (value as { firstLockTrashCanIndex?: number }).firstLockTrashCanIndex; });
    expect(getFirstLockTrashCanIndex()).toBe(0);
  });
});

describe('C1 checkpoint-03 Vermilion City: the text handlers', () => {
  it('Gambler1 says what he saw while the ship is in port, and that it has gone once it has left', () => {
    expect(printed(gambler1Text(textCtx({ x: 14, y: 7 })))).toEqual(['VermilionCityGambler1Text.DidYouSeeText']);
    setFlag('SS_ANNE_LEFT');
    expect(printed(gambler1Text(textCtx({ x: 14, y: 7 })))).toEqual(['VermilionCityGambler1Text.SSAnneDepartedText']);
  });

  it('Machop plays its cry between its two texts, the second in the same box', () => {
    const commands = machopText();
    expect(commands).toContainEqual({ type: 'playCry', species: 0x6a });
    expect(printed(commands)).toEqual(['VermilionCityMachopText', 'VermilionCityMachopText.StompingTheLandFlatText']);
    expect(commands).toContainEqual({ type: 'printText', program: 'VermilionCityMachopText.StompingTheLandFlatText', box: 'keep' });
  });

  it('Officer Jenny: Text5 once Squirtle is given; Text1 without BADGE_3; Text2 with the YES/NO choice; NO gives Text4', () => {
    expect(printed(officerJennyText(textCtx({ x: 19, y: 14 })))).toEqual(['OfficerJennyText1']);
    setFlag('BADGE_3');
    const choice = officerJennyText(textCtx({ x: 19, y: 14 })).find(c => c.type === 'yesNoChoice') as Extract<ScriptCommand, { type: 'yesNoChoice' }>;
    expect(printed(officerJennyText(textCtx({ x: 19, y: 14 })))).toEqual(['OfficerJennyText2']);
    expect(printed(choice.no)).toEqual(['OfficerJennyText4']);
    setFlag('GOT_SQUIRTLE_FROM_OFFICER_JENNY');
    expect(printed(officerJennyText(textCtx({ x: 19, y: 14 })))).toEqual(['OfficerJennyText5']);
  });

  it('Officer Jenny gives Squirtle at level 10: a full party and box sets nothing; a box deposit waits for a button; then Text3 sets the flag', () => {
    setFlag('BADGE_3');
    const choice = officerJennyText(textCtx({ x: 19, y: 14 })).find(c => c.type === 'yesNoChoice') as Extract<ScriptCommand, { type: 'yesNoChoice' }>;
    const give = choice.yes[0] as Extract<ScriptCommand, { type: 'givePokemon' }>;
    expect([give.species, give.level]).toEqual([0xb1, 10]);
    expect(give.then({ carry: false, addedToParty: false } as GiveResult)).toEqual([{ type: 'displayClose', outerWait: true }]);
    expect(give.then({ carry: true, addedToParty: true } as GiveResult)).toEqual([
      { type: 'printText', program: 'OfficerJennyText3' }, { type: 'setFlag', flag: 'GOT_SQUIRTLE_FROM_OFFICER_JENNY' },
      { type: 'displayClose', outerWait: false }]);
    expect(give.then({ carry: true, addedToParty: false } as GiveResult)).toEqual([
      { type: 'textButtonWait' }, { type: 'printText', program: 'OfficerJennyText3' },
      { type: 'setFlag', flag: 'GOT_SQUIRTLE_FROM_OFFICER_JENNY' }, { type: 'displayClose', outerWait: false }]);
  });

  it('the Gambler1, the west-side sailor and Jenny talk live; Jenny offers the choice only after BADGE_3', async () => {
    await world('VermilionCity', 14, 7, []);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 150);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'VermilionCityGambler1Text.DidYouSeeText' });
    resetMainBattleRig();
    await world('VermilionCity', 18, 30, []);
    host.player.direction = 'right';
    until(() => host.state === 'script', () => ['a'], 150);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'VermilionCitySailor1Text.WelcomeToSSAnneText' });
    resetMainBattleRig();
    await world('VermilionCity', 19, 16, []);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 150);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'OfficerJennyText1' });
    resetMainBattleRig();
    setFlag('BADGE_3');
    await world('VermilionCity', 19, 16, []);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 150);
    expect(getActiveScript()?.commands.some(c => c.type === 'yesNoChoice')).toBe(true);
  });
});

describe('C1 checkpoint-03 Vermilion City: the Pokecenter, the Mart and the blackout', () => {
  it('runs the live Chansey dispatch as the other centers do', async () => {
    await world('VermilionPokecenter', 4, 2);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 150);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'playCry', species: 0x28 });
  });

  it('heals, then blacks out to Vermilion at its FlyWarp spot (11,4)', async () => {
    await world('VermilionPokecenter', 3, 2, []);
    host.overworldDeps().onPokecenterHeal?.();
    expect(escapeRopeDestination({ destMap: 'VermilionCity', destWarpId: 0 })).toEqual({ destMap: 'VermilionCity', stepPos: { x: 11, y: 4 } });
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.handleBlackoutWarp();
    await host.finishFade();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['VermilionCity', 11, 4]);
    expect(host.ow.destinationWarpId).toBe(0xff);
  });

  it('Escape Rope from a cave goes to Vermilion (11,4) after the Pokecenter heal; the city itself is not a rope location', async () => {
    expect(canUseEscapeRope({ mapName: 'DiglettsCave', tileset: map('DiglettsCave').tileset } as never)).toBe(true);
    expect(canUseEscapeRope({ mapName: 'VermilionCity', tileset: 'OVERWORLD' })).toBe(false);
    await world('VermilionPokecenter', 3, 2, []);
    host.overworldDeps().onPokecenterHeal?.();
    await world('DiglettsCave', 5, 6, []);
    live.beginEscapeRope();
    await drive(750, [], () => host.state === 'overworld');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['VermilionCity', 11, 4]);
    expect(host.ow.destinationWarpId).toBe(0xff);
  });

  it('the Mart clerk opens the six-item list', async () => {
    await world('VermilionMart', 1, 5);
    host.player.direction = 'left';
    until(() => host.state === 'script', () => ['a'], 150);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'pokemart', items: map('VermilionMart').npcs?.[0].shopItems });
  });
});

describe('C1 checkpoint-03 Vermilion City: the hidden item, the saves and the doors', () => {
  it('the hidden MAX_ETHER is picked up from the step in front of it, once, and the flag and item survive Continue', async () => {
    // The item's tile (14,11) and its four neighbours are blocked in the ROM collision, so the rig places the player
    // facing it. The pickup itself is the real hidden-event path. See note 231 section 12 for the gate question.
    await world('VermilionCity', 14, 12, []);
    host.player.direction = 'up';
    until(() => hasFlag('HIDDEN_ITEM_VERMILION_CITY_MAX_ETHER'), () => ['a'], 1200);
    expect(host.bag.getCount('MAX_ETHER')).toBe(1);
    await saveAndContinue();
    expect(hasFlag('HIDDEN_ITEM_VERMILION_CITY_MAX_ETHER')).toBe(true);
    expect(host.bag.getCount('MAX_ETHER')).toBe(1);
  });

  it('the Gym door enters Vermilion Gym', async () => {
    await world('VermilionCity', 9, 14, []);
    host.player.direction = 'up';
    await host.handleWarpLoad('VermilionGym', 0);
    expect(host.gameMap.mapData?.name).toBe('VermilionGym');
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction]).toEqual([4, 17, 'up']);
    expect(host.state).toBe('overworld');
  });

  it('with an S.S. TICKET the sailor lets the player pass and the dock door at (18,31) enters the Dock', async () => {
    host.bag.add('S_S_TICKET');
    await world('VermilionCity', 18, 29, []);
    host.player.direction = 'down';
    await drive(60, ['down'], () => host.player.mapStepY >= 30);
    await drive(1500, pulse, () => getMapScript(VERMILION_CITY) === VERMILION_PLAYER_ALLOWED_TO_PASS && host.state === 'overworld');
    expect(getMapScript(VERMILION_CITY)).toBe(VERMILION_PLAYER_ALLOWED_TO_PASS);
    await drive(60, ['down'], () => false);
    await drive(120, [], () => host.state === 'overworld');
    expect([host.gameMap.mapData?.name, host.state]).toEqual(['VermilionDock', 'overworld']);
    // The Dock's ship warp is a collision warp; CheckWarpsCollision does not call ExtraWarpCheck.
    await drive(300, ['down'], () => host.gameMap.mapData?.name === 'SSAnne1F');
    await drive(120, [], () => host.state === 'overworld');
    expect([host.gameMap.mapData?.name, host.state]).toEqual(['SSAnne1F', 'overworld']);
  });
});

describe('C1 checkpoint-03 Vermilion City: wiring', () => {
  it('plays the city its own theme, and the Pokecenter and Mart the pokecenter theme; the palette is VERMILION', async () => {
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    for (const [name, track] of [['VermilionCity', 'vermilion'], ['VermilionPokecenter', 'pokecenter'], ['VermilionMart', 'pokecenter']] as const) {
      music.mockClear();
      await world(name, 3, 5, []);
      // A warp's music waits for WaitForSoundToFinish in the overworld pass (tickPendingMapMusic), so drive until it is requested;
      // a sound still busy from an earlier test defers it, and the rig's reset does not clear sound state.
      until(() => music.mock.calls.some(c => c[0] === track), () => [], 900);
      expect(music.mock.calls.map(c => c[0])).toContain(track);
      expect(getMapPalette(name)).toBe('VERMILION');
      resetMainBattleRig();
    }
  });

  it('adds the city at its FlyWarp spot and the ticket square (18,29), and the Pokecenter and Mart, to the debug destinations', () => {
    const debug = readFileSync('src/debug.ts', 'utf8');
    expect(debug).toContain("map: 'VermilionCity', warpId: 0, stepPos: { x: 11, y: 4 }");
    expect(debug).toContain("map: 'VermilionCity', warpId: 0, stepPos: { x: 18, y: 29 }");
    for (const name of ['VermilionPokecenter', 'VermilionMart']) expect(debug).toContain(`map: '${name}', warpId: 0`);
  });
});

/** Save through the real writer, then Continue through the real loader, with a localStorage stub. The optional edit
 *  changes the saved object first (to model an older save). */
async function saveAndContinue(edit?: (value: object) => void): Promise<void> {
  const previousStorage = globalThis.localStorage;
  let saved: string | null = null;
  globalThis.localStorage = {
    getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
    removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0,
  } as Storage;
  try {
    host.writeSave();
    if (edit && saved !== null) {
      const value = JSON.parse(saved) as object;
      edit(value);
      saved = JSON.stringify(value);
    }
    await host.loadSavedGame();
  } finally { globalThis.localStorage = previousStorage; }
}
