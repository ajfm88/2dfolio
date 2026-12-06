import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from '../story/text_handlers';
import { host, loadMainBattleRig, resetMainBattleRig, mon, tick, until, frameNow, world } from '../test/main_battle_rig';
import { Bag, getAllItemIds } from '../items';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';
import { getTextHandler } from '../story/text_handlers';
import { route24DamianText, route24RocketText, route24RocketWon } from '../story/route24';
import { getMapPalette } from '../renderer/palettes';
import { isObjectHidden, TOGGLE, toggleableObjectList } from './toggleable_objects';
import { TRAINER_MAPS } from './map_trainers';
import { runMapScript } from './overworld_controller';
import * as audio from '../audio';
import { getActiveScript } from '../script/script_controller';
import { pokemonToBoxed } from '../pokemon_storage';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const ctx = (flags: string[] = [], x = 10, y = 15): TextHandlerContext => ({
  hasFlag: flag => flags.includes(flag), bag: new Bag(), ownedCount: 0, facing: 'up', step: { x, y }, party: [],
});
const names = (commands: ScriptCommand[]) => commands.map(c => c.type === 'printText' ? c.program : c.type);
const pulse = () => (frameNow() % 8 < 4 ? ['a' as const] : []);
const flags = ['GOT_NUGGET', 'NUGGET_REWARD_AVAILABLE', 'BEAT_ROUTE24_ROCKET', 'GOT_CHARMANDER_ON_ROUTE_24'];

beforeAll(() => loadMainBattleRig());
beforeEach(() => { resetMainBattleRig(); setFlag('BATTLED_RIVAL_IN_OAKS_LAB'); setMapScript('Route24', 0); });
afterEach(() => { host.reset(); for (const flag of [...flags, 'BATTLED_RIVAL_IN_OAKS_LAB', 'BEAT_CERULEAN_RIVAL']) clearFlag(flag); vi.restoreAllMocks(); });

describe('Route 24 map and script', () => {
  it('connects only south, opens Cerulean north, and keeps both toggles on', () => {
    const route = map('Route24');
    expect([route.width, route.height, route.tileset, route.borderBlock]).toEqual([10, 18, 'OVERWORLD', 44]);
    expect(route.connections).toEqual([{ direction: 'south', mapName: 'CeruleanCity', offset: -5 },
      { direction: 'east', mapName: 'Route25', offset: 0 }]);
    expect(map('CeruleanCity').connections[0]).toEqual({ direction: 'north', mapName: 'Route24', offset: 5 });
    expect(route.warps).toEqual([]); expect(route.signs).toEqual([]); expect(route.hiddenEvents ?? []).toEqual([]);
    expect(route.npcs.map(n => n.id)).toEqual(['cooltrainer_m1', 'cooltrainer_m2', 'cooltrainer_m3',
      'cooltrainer_f1', 'youngster1', 'cooltrainer_f2', 'youngster2', 'tm_thunder_wave', 'cooltrainer_m4']);
    expect(route.npcs[0].trainerClass).toBeUndefined(); expect(route.npcs[8].trainerClass).toBeUndefined();
    expect(route.npcs[7]).toMatchObject({ item: 'TM45', object: true });
    expect(toggleableObjectList('Route24')).toEqual([{ object: 1, index: TOGGLE.NUGGET_BRIDGE_GUY },
      { object: 8, index: TOGGLE.ROUTE_24_ITEM }]);
    expect(isObjectHidden('Route24', 1)).toBe(false); expect(isObjectHidden('Route24', 8)).toBe(false);
    expect(TRAINER_MAPS.has('Route24')).toBe(true); expect(getMapPalette('Route24')).toBe('ROUTE');
    expect(readFileSync('src/main.ts', 'utf8')).toContain("Route24: 'routes2'");
    expect(readFileSync('src/debug.ts', 'utf8')).toContain("map: 'Route24', warpId: 0, stepPos: { x: 10, y: 34 }");
    expect(JSON.parse(readFileSync('data/wild/Route24.json', 'utf8')).grassRate).toBe(25);
  });

  it('pins six header classes, parties and sight ranges', () => {
    expect(map('Route24').npcs.slice(1, 7).map(n => [n.trainerClass, n.trainerParty, n.sightRange]))
      .toEqual([['JR_TRAINER_M', 1, 4], ['JR_TRAINER_M', 2, 1], ['LASS', 6, 1],
        ['YOUNGSTER', 3, 1], ['LASS', 7, 1], ['BUG_CATCHER', 8, 1]]);
    for (const n of map('Route24').npcs.slice(1, 7)) {
      expect(n.dialogue).toBeTruthy(); expect(n.endBattleText).toBeTruthy(); expect(n.afterBattleText).toBeTruthy();
    }
  });

  it('walks the Cerulean north connection and back with Pikachu following', async () => {
    setFlag('BEAT_CERULEAN_RIVAL');
    await world('CeruleanCity', 20, 1);
    expect(host.gameMap.isWalkable(40, 0)).toBe(true);
    host.player.direction = 'up';
    for (let i = 0; i < 80 && host.gameMap.mapData?.name === 'CeruleanCity'; i++) { tick(['up']); await Promise.resolve(); }
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('Route24');
    expect(host.pikachuFollower.visible).toBe(true);
    host.player.direction = 'down';
    for (let i = 0; i < 80 && host.gameMap.mapData?.name === 'Route24'; i++) { tick(['down']); await Promise.resolve(); }
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('CeruleanCity');
    expect(host.pikachuFollower.visible).toBe(true);
    clearFlag('BEAT_CERULEAN_RIVAL');
  });

  it('orders the Rocket reward, evil meet music, state 3 and party 5 battle', () => {
    const flow = route24RocketText(ctx());
    expect(names(flow)).toEqual(['displayOpen', 'clearFlag', 'Route24CooltrainerM1Text.YouBeatOurContestText', 'giveItem']);
    const give = flow[3]; if (give.type !== 'giveItem') throw new Error('GiveItem missing');
    expect(give.itemId).toBe('NUGGET');
    expect(names(give.successCommands ?? [])).toEqual(['setFlag', 'Route24CooltrainerM1Text.ReceivedNuggetText',
      'Route24CooltrainerM1Text.JoinTeamRocketText', 'callback', 'setMapScript', 'displayClose', 'startBattle']);
    expect(give.successCommands?.[give.successCommands.length - 1]).toEqual({ type: 'startBattle', trainerClass: 'ROCKET', partyIndex: 5,
      endBattleLabels: { win: 'Route24CooltrainerM1Text.DefeatedText', lose: 'Route24CooltrainerM1Text.DefeatedText' } });
    expect(names(give.failCommands ?? [])).toEqual(['Route24CooltrainerM1Text.NoRoomText', 'setFlag',
      'displayClose', 'clearFlag', 'setMapScript', 'pushPlayer', 'wait', 'setMapScript']);
    expect(give.failCommands?.slice(-4)).toEqual([{ type: 'setMapScript', map: 'Route24', state: 4 },
      { type: 'pushPlayer', direction: 'down' }, { type: 'wait', frames: 3 },
      { type: 'setMapScript', map: 'Route24', state: 0 }]);
    expect(names(route24RocketText(ctx(['GOT_NUGGET'])))).toContain('Route24CooltrainerM1Text.YouCouldBecomeATopLeaderText');
  });

  it('resets a lost Rocket battle synchronously and keeps the Nugget', async () => {
    await world('Route24', 10, 16);
    setFlag('GOT_NUGGET'); setMapScript('Route24', 3); setJoyIgnore('dpad');
    expect(runMapScript(host.overworldDeps(), host.ow, true, true)).toBeNull();
    expect([getMapScript('Route24'), joyIgnore(), hasFlag('GOT_NUGGET'), hasFlag('BEAT_ROUTE24_ROCKET')])
      .toEqual([0, 'none', true, false]);
    expect(runMapScript(host.overworldDeps(), host.ow, true, false)).toBeNull();
  });

  it('fires the (10,15) trigger only while GOT_NUGGET is clear, and the trainers still engage', async () => {
    const programs = (result: ReturnType<typeof runMapScript>): string[] =>
      result && result.type === 'script' ? names(result.commands) : [];
    await world('Route24', 10, 15);
    expect(programs(runMapScript(host.overworldDeps(), host.ow, true, false)))
      .toContain('Route24CooltrainerM1Text.YouBeatOurContestText');
    setFlag('GOT_NUGGET');
    expect(runMapScript(host.overworldDeps(), host.ow, true, false)).toBeNull();
    // Route24DefaultScript falls through to CheckFightingMapTrainers: No. 5 at (11,19) faces left, sight 1.
    await world('Route24', 10, 19);
    const spotted = runMapScript(host.overworldDeps(), host.ow, true, false);
    expect(spotted).not.toBeNull();
    expect(programs(spotted)).not.toContain('Route24CooltrainerM1Text.YouBeatOurContestText');
  });

  it('wins with the top-leader text after setting the event', () => {
    const flow = route24RocketWon(ctx(['GOT_NUGGET']));
    expect(names(flow)).toEqual(['updateSprites', 'joyIgnore', 'setFlag', 'expand', 'joyIgnore', 'setMapScript', 'overworldLoop']);
    const expand = flow[3]; if (expand.type !== 'expand') throw new Error('text 1 missing');
    expect(names(expand.build())).toContain('Route24CooltrainerM1Text.YouCouldBecomeATopLeaderText');
  });

  it('Damian keeps the outer wait for NO, full box and already given', () => {
    const flow = route24DamianText(ctx());
    expect(names(flow)).toEqual(['displayOpen', 'Route24DamianText1', 'yesNoChoice']);
    const choice = flow[2]; if (choice.type !== 'yesNoChoice') throw new Error('choice missing');
    expect(choice.no).toEqual([{ type: 'printText', program: 'Route24DamianText3' },
      { type: 'displayClose', outerWait: true }]);
    const gift = choice.yes[0]; if (gift.type !== 'givePokemon') throw new Error('gift missing');
    expect([gift.species, gift.level]).toEqual([0xb0, 10]);
    expect(gift.then({ carry: false, addedToParty: false })).toEqual([{ type: 'displayClose', outerWait: true }]);
    expect(names(gift.then({ carry: true, addedToParty: true }))).toEqual(['Route24DamianText2', 'setFlag', 'displayClose']);
    expect(names(gift.then({ carry: true, addedToParty: false }))).toEqual(['textButtonWait', 'Route24DamianText2', 'setFlag', 'displayClose']);
    const given = gift.then({ carry: true, addedToParty: true });
    expect(given[given.length - 1]).toEqual({ type: 'displayClose', outerWait: false });
    const already = route24DamianText(ctx(['GOT_CHARMANDER_ON_ROUTE_24']));
    expect(already[already.length - 1]).toEqual({ type: 'displayClose', outerWait: true });
    expect(getTextHandler('Route24', 9)).toBe(route24DamianText);
  });

  it('the live coordinate trigger gives the Nugget before starting Rocket party 5', async () => {
    const music = vi.spyOn(audio, 'playMusic');
    await world('Route24', 10, 15, [mon(25, 100)]);
    until(() => host.state === 'battle', pulse, 5000);
    expect(host.bag.getCount('NUGGET')).toBe(1);
    expect(hasFlag('GOT_NUGGET')).toBe(true);
    expect(music.mock.calls.map(c => c[0])).toContain('meeteviltrainer');
    expect(getMapScript('Route24')).toBe(3);
    expect(host.session?.state.wCurOpponent).toBeTruthy();
  });

  it('a full bag prints NoRoom and pushes down once without taking the Nugget', async () => {
    for (const id of getAllItemIds().slice(0, 20)) host.bag.add(id);
    await world('Route24', 10, 15);
    until(() => host.state === 'overworld' && host.player.mapStepY === 16 && !getActiveScript(), pulse, 5000);
    expect([hasFlag('GOT_NUGGET'), hasFlag('NUGGET_REWARD_AVAILABLE'), getMapScript('Route24')])
      .toEqual([false, false, 0]);
    expect(host.bag.getCount('NUGGET')).toBe(0);
  });

  it('the grass trainer spots from four tiles but not five, and a bridge trainer from one but not two', async () => {
    await world('Route24', 5, 15);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    await world('Route24', 5, 16);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toMatchObject({ type: 'trainerEngage', npc: { data: { id: 'cooltrainer_m2' } } });
    resetMainBattleRig(); setFlag('BATTLED_RIVAL_IN_OAKS_LAB'); setMapScript('Route24', 0);
    await world('Route24', 9, 19);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    await world('Route24', 10, 19);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toMatchObject({ type: 'trainerEngage', npc: { data: { id: 'cooltrainer_m3' } } });
  });

  it('the Jr. Trainer uses male meet music and the bridge Lass uses female meet music', async () => {
    const music = vi.spyOn(audio, 'playMusic');
    await world('Route24', 5, 16);
    until(() => getMapScript('Route24') === 1, () => [], 60);
    expect(host.ow.engagedNpc?.data.id).toBe('cooltrainer_m2');
    expect(music.mock.calls.map(c => c[0])).toContain('meetmaletrainer');
    resetMainBattleRig(); setFlag('BATTLED_RIVAL_IN_OAKS_LAB'); setMapScript('Route24', 0);
    await world('Route24', 11, 22);
    until(() => getMapScript('Route24') === 1, () => [], 60);
    expect(host.ow.engagedNpc?.data.id).toBe('cooltrainer_f1');
    expect(music.mock.calls.map(c => c[0])).toContain('meetfemaletrainer');
  });

  it('the live Rocket win sets its flag and prints the top-leader line', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
    await world('Route24', 10, 15, [mon(25, 100)]);
    until(() => host.state === 'battle', pulse, 5000);
    until(() => host.state !== 'battle', pulse, 16000);
    until(() => host.state === 'overworld' && !getActiveScript() && getMapScript('Route24') === 0, pulse, 6000);
    expect([hasFlag('GOT_NUGGET'), hasFlag('BEAT_ROUTE24_ROCKET'), host.bag.getCount('NUGGET')])
      .toEqual([true, true, 1]);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect([hasFlag('GOT_NUGGET'), hasFlag('BEAT_ROUTE24_ROCKET'), host.bag.getCount('NUGGET')])
      .toEqual([true, true, 1]);
  });

  it('TM45 pickup hides the ball and Continue retains it', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
    await world('Route24', 10, 6);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 100);
    until(() => host.state === 'overworld' && !getActiveScript(), pulse, 5000);
    expect(host.bag.getCount('TM45')).toBe(1);
    expect(isObjectHidden('Route24', 8)).toBe(true);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect([host.gameMap.mapData?.name, host.bag.getCount('TM45'), isObjectHidden('Route24', 8)])
      .toEqual(['Route24', 1, true]);
  });

  it('Damian gives a level-10 Charmander through the live YES and nickname path', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
    await world('Route24', 6, 6);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 100);
    until(() => host.state === 'overworld' && !getActiveScript(), pulse, 7000);
    expect(hasFlag('GOT_CHARMANDER_ON_ROUTE_24')).toBe(true);
    expect(host.playerParty.some(m => m.species.name === 'Charmander' && m.level === 10)).toBe(true);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect(hasFlag('GOT_CHARMANDER_ON_ROUTE_24')).toBe(true);
    expect(host.playerParty.some(m => m.species.name === 'Charmander' && m.level === 10)).toBe(true);
  });

  it.each([false, true])('Damian with a full party and box full = %s', async fullBox => {
    await world('Route24', 6, 6, Array.from({ length: 6 }, () => mon(19)));
    if (fullBox) for (let i = 0; i < 20; i++) host.boxes[0].push(pokemonToBoxed(mon(19)));
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 100);
    until(() => host.state === 'overworld' && !getActiveScript(), pulse, 8000);
    expect(hasFlag('GOT_CHARMANDER_ON_ROUTE_24')).toBe(!fullBox);
    expect(host.boxes[0].some(m => m.speciesName === 'Charmander')).toBe(!fullBox);
    expect(host.playerParty).toHaveLength(6);
  });
});
