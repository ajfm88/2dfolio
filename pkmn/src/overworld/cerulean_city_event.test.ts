import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { host, loadMainBattleRig, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';
import { getActiveScript } from '../script/script_controller';
import { getAllItemIds } from '../items';
import { getTextHandler } from '../story/text_handlers';
import { frameNow } from '../test/main_battle_rig';
import * as audio from '../audio';
import { runMapScript } from './overworld_controller';
import { TOGGLE, isToggledOff, showObject } from './toggleable_objects';
import { ceruleanClearScripts, ceruleanRivalExit, resetCeruleanEncounter } from '../story/cerulean_city';

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => vi.restoreAllMocks());

const commands = () => {
  const a = runMapScript(host.overworldDeps(), host.ow, true);
  expect(a?.type).toBe('script');
  return a?.type === 'script' ? a.commands : [];
};

describe('CeruleanCity_Script', () => {
  it.each([20, 21])('starts the rival at x %i, walks three steps, then starts his named third party', async x => {
    await world('CeruleanCity', x, 6);
    const entry = commands();
    expect(entry).toContainEqual({ type: 'callback', fn: expect.any(Function) });
    expect(entry).toContainEqual({ type: 'joyIgnore', mask: 'dpad' });
    expect(entry).toContainEqual({ type: 'showObject', toggle: TOGGLE.CERULEAN_RIVAL });
    expect(entry).toContainEqual({ type: 'moveNpc', npcId: 'rival', spriteIndex: 1, path: ['down', 'down', 'down'] });
    if (x === 21) expect(entry.filter(c => c.type === 'callback')).toHaveLength(2);
    until(() => getMapScript('CeruleanCity') === 1, () => [], 100);
    expect(getMapScript('CeruleanCity')).toBe(1);
    expect(joyIgnore()).toBe('dpad');
    const rival = host.overworldDeps().npcs.find(n => n.data.id === 'rival')!;
    expect(rival.x / 16).toBe(x);
    until(() => getActiveScript()?.commands.some(c => c.type === 'startBattle' && c.trainerClass === 'RIVAL1') ?? false,
      () => [], 500);
    const battle = getActiveScript()!.commands;
    expect(battle).toContainEqual({ type: 'printText', program: 'CeruleanCityRivalText.PreBattleText' });
    expect(battle).toContainEqual(expect.objectContaining({ type: 'startBattle', trainerClass: 'RIVAL1', partyIndex: 2, trainerName: 'GARY',
      endBattleLabels: { win: 'CeruleanCityRivalDefeatedText', lose: 'CeruleanCityRivalVictoryText' } }));
    const exit = ceruleanRivalExit(x);
    // DisplayTextID text 1 reads the event when it runs, after the SetEvent just before it.
    const flagAt = exit.findIndex(c => c.type === 'setFlag' && c.flag === 'BEAT_CERULEAN_RIVAL');
    const textAt = exit.findIndex(c => c.type === 'expand');
    expect(flagAt).toBeGreaterThanOrEqual(0);
    expect(textAt).toBe(flagAt + 1);
    expect(exit.find(c => c.type === 'moveNpc')).toMatchObject({ path: [x === 20 ? 'right' : 'left',
      'down', 'down', 'down', 'down', 'down', 'down'] });
  });

  it('uses normal meet-rival music at the trigger, alternate start after victory, and evil trainer music for Rocket', async () => {
    await world('CeruleanCity', 20, 6);
    const play = vi.spyOn(audio, 'playMusic').mockResolvedValue();
    const normal = commands().find(c => c.type === 'callback');
    if (normal?.type !== 'callback') throw new Error('missing normal music');
    normal.fn();
    expect(play).toHaveBeenLastCalledWith('meetrival');
    const alternate = ceruleanRivalExit(20).find(c => c.type === 'callback');
    if (alternate?.type !== 'callback') throw new Error('missing alternate music');
    alternate.fn();
    expect(play).toHaveBeenLastCalledWith('meetrival', 'rivalAlternate');
    const rocket = getTextHandler('CeruleanCity', 2)!({ hasFlag: () => false } as never)
      .find(c => c.type === 'callback');
    if (rocket?.type !== 'callback') throw new Error('missing Rocket music');
    rocket.fn();
    expect(play).toHaveBeenLastCalledWith('meeteviltrainer');
  });

  it.each([20, 21])('runs the won rival exit from x %i, restores city music and persists Continue', async x => {
    await world('CeruleanCity', x, 6);
    const rival = host.overworldDeps().npcs.find(n => n.data.id === 'rival')!;
    rival.x = x * 16; rival.y = 5 * 16; rival.hidden = false;
    showObject(TOGGLE.CERULEAN_RIVAL);
    setMapScript('CeruleanCity', 2);
    const win = commands();
    host.startScript(win);
    const printed = new Set<string>();
    until(() => {
      for (const c of getActiveScript()?.commands ?? []) if (c.type === 'printText') printed.add(c.program);
      return getMapScript('CeruleanCity') === 0 && host.state === 'overworld' && isToggledOff(TOGGLE.CERULEAN_RIVAL);
    }, () => frameNow() % 4 === 0 ? ['a'] : [], 6000);
    expect(printed).toContain('CeruleanCityRivalIWentToBillsText');
    expect(printed).not.toContain('CeruleanCityRivalText.PreBattleText');
    expect(hasFlag('BEAT_CERULEAN_RIVAL')).toBe(true);
    expect(joyIgnore()).toBe('none');
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try { host.writeSave(); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
    expect([hasFlag('BEAT_CERULEAN_RIVAL'), isToggledOff(TOGGLE.CERULEAN_RIVAL), getMapScript('CeruleanCity')])
      .toEqual([true, true, 0]);
  });

  it.each([
    [20, 7, 'up', 20], [21, 7, 'up', 21],
    [19, 6, 'right', 20], [22, 6, 'left', 21],
  ] as const)('keeps Pikachu off the exit path when approaching from (%i,%i) %s', async (x, y, direction, rivalX) => {
    await world('CeruleanCity', x, y);
    until(() => getMapScript('CeruleanCity') === 1,
      () => [direction], 200);
    const follower = host.pikachuFollower;
    const exitColumn = rivalX === 20 ? 21 : 20;
    const exitTiles = [[exitColumn, 5], ...Array.from({ length: 6 }, (_, i) => [exitColumn, 6 + i])];
    expect(exitTiles).not.toContainEqual([follower.mapStepX, follower.mapStepY]);
  });

  it.each([[30, 7, 'down', 'up'], [30, 9, 'up', 'down']] as const)(
    'turns the player and Rocket at (%i,%i), then text 2 starts party 5', async (x, y, playerFacing, rocketFacing) => {
      await world('CeruleanCity', x, y);
      const entry = commands();
      expect(entry.slice(0, 3)).toEqual([
        { type: 'facePlayer', direction: playerFacing },
        { type: 'faceNpc', npcId: 'rocket', direction: rocketFacing, write: 'live' },
        { type: 'wait', frames: 3 },
      ]);
      expect(entry).toContainEqual({ type: 'printText', program: 'CeruleanCityRocketText.Text' });
      expect(entry).toContainEqual(expect.objectContaining({ type: 'startBattle', trainerClass: 'ROCKET', partyIndex: 4,
        endBattleLabels: { win: 'CeruleanCityRocketText.IGiveUpText', lose: 'CeruleanCityRocketText.IGiveUpText' } }));
      expect(host.overworldDeps().npcs.find(n => n.data.id === 'rocket')?.data.trainerClass).toBeUndefined();
    });

  it('starts the rival battle through the live overworld after the three-step walk', async () => {
    await world('CeruleanCity', 20, 6);
    until(() => host.state === 'battle', () => frameNow() % 4 === 0 ? ['a'] : [], 6000);
    expect(getMapScript('CeruleanCity')).toBe(2);
    expect(host.session).not.toBeNull();
  });

  it('starts the Rocket battle by talking from beside him', async () => {
    await world('CeruleanCity', 31, 8);
    host.player.direction = 'left';
    until(() => host.state === 'script', () => ['a'], 200);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'CeruleanCityRocketText.Text' });
    tick();
    until(() => host.state === 'battle', () => frameNow() % 4 === 0 ? ['a'] : [], 6000);
    expect(getMapScript('CeruleanCity')).toBe(4);
    expect(host.session).not.toBeNull();
  });

  it('sets the Rocket event before the gift and keeps the full-bag path visible', async () => {
    await world('CeruleanCity', 30, 9);
    setMapScript('CeruleanCity', 4);
    const win = commands();
    expect(win.slice(0, 2)).toEqual([{ type: 'joyIgnore', mask: 'dpad' },
      { type: 'setFlag', flag: 'BEAT_CERULEAN_ROCKET_THIEF' }]);
    // Text 2 is built when it runs, so it reads the event the command before it set.
    const text = win[2];
    if (text?.type !== 'expand') throw new Error('text 2 must read the event when it runs');
    expect(text.build().some(c => c.type === 'giveItem')).toBe(false);
    setFlag('BEAT_CERULEAN_ROCKET_THIEF');
    const gift = text.build().find(c => c.type === 'giveItem');
    expect(gift).toMatchObject({ itemId: 'TM28', count: 1 });
    if (gift?.type !== 'giveItem') throw new Error('missing gift');
    expect(gift.successCommands).toEqual([
      { type: 'printText', program: 'CeruleanCityRocketText.ReceivedTM28Text' },
      { type: 'gbFade', direction: 'out' },
      { type: 'showObject', toggle: TOGGLE.CERULEAN_GUARD_1 },
      { type: 'hideObject', toggle: TOGGLE.CERULEAN_GUARD_2 },
      { type: 'hideObject', toggle: TOGGLE.CERULEAN_ROCKET },
      { type: 'updateSprites' }, { type: 'gbFade', direction: 'in' }, { type: 'displayClose', outerWait: false },
    ]);
    expect(gift.failCommands).toEqual([{ type: 'printText', program: 'CeruleanCityRocketText.TM28NoRoomText' },
      { type: 'displayClose', outerWait: true }]);
  });

  it('runs the won Rocket script through the live text, item, fade and guard swap, then Continue', async () => {
    await world('CeruleanCity', 30, 9);
    setMapScript('CeruleanCity', 4);
    host.startScript(commands());
    until(() => host.bag.getCount('TM28') === 1 && getMapScript('CeruleanCity') === 0 && host.state === 'overworld',
      () => frameNow() % 4 === 0 ? ['a'] : [], 6000);
    expect(hasFlag('BEAT_CERULEAN_ROCKET_THIEF')).toBe(true);
    expect([TOGGLE.CERULEAN_GUARD_1, TOGGLE.CERULEAN_GUARD_2, TOGGLE.CERULEAN_ROCKET].map(isToggledOff))
      .toEqual([false, true, true]);
    expect(getTextHandler('CeruleanTrashedHouse', 1)!({ bag: host.bag } as never))
      .toContainEqual({ type: 'printText', program: 'CeruleanTrashedHouseFishingGuruText.WhatsLostIsLostText' });
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try { host.writeSave(); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
    expect([host.bag.getCount('TM28'), hasFlag('BEAT_CERULEAN_ROCKET_THIEF'),
      ...[TOGGLE.CERULEAN_GUARD_1, TOGGLE.CERULEAN_GUARD_2, TOGGLE.CERULEAN_ROCKET].map(isToggledOff)])
      .toEqual([1, true, false, true, true]);
  });

  it('leaves the Rocket and guards in place when the bag is full, then a talk can retry', async () => {
    await world('CeruleanCity', 30, 9);
    host.bag.items.push(...getAllItemIds().filter(id => id !== 'TM28').slice(0, 20).map(id => ({ id, count: 1 })));
    setMapScript('CeruleanCity', 4);
    host.startScript(commands());
    until(() => getMapScript('CeruleanCity') === 0 && host.state === 'overworld',
      () => frameNow() % 4 === 0 ? ['a'] : [], 4000);
    expect(host.bag.getCount('TM28')).toBe(0);
    expect(hasFlag('BEAT_CERULEAN_ROCKET_THIEF')).toBe(true);
    expect([TOGGLE.CERULEAN_GUARD_1, TOGGLE.CERULEAN_GUARD_2, TOGGLE.CERULEAN_ROCKET].map(isToggledOff))
      .toEqual([true, false, false]);
    host.bag.items.pop();
    const retry = getTextHandler('CeruleanCity', 2)!({ hasFlag } as never);
    expect(retry).toContainEqual(expect.objectContaining({ type: 'giveItem', itemId: 'TM28' }));
    host.startScript(retry);
    until(() => host.bag.getCount('TM28') === 1 && host.state === 'overworld',
      () => frameNow() % 4 === 0 ? ['a'] : [], 4000);
    expect(isToggledOff(TOGGLE.CERULEAN_ROCKET)).toBe(true);
  });

  it.each([2, 4])('clears state %i on the blackout pass without starting commands', async state => {
    await world('CeruleanCity', 19, 18);
    showObject(TOGGLE.CERULEAN_RIVAL);
    setJoyIgnore('controls');
    setMapScript('CeruleanCity', state);
    expect(runMapScript(host.overworldDeps(), host.ow, true, true)).toBeNull();
    expect(getMapScript('CeruleanCity')).toBe(0);
    expect(joyIgnore()).toBe('none');
    expect(isToggledOff(TOGGLE.CERULEAN_RIVAL)).toBe(true);
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'rival')?.hidden).toBe(true);
    expect(hasFlag(state === 2 ? 'BEAT_CERULEAN_RIVAL' : 'BEAT_CERULEAN_ROCKET_THIEF')).toBe(false);
  });

  it('resets both encounters and all four toggles for replay', async () => {
    await world('CeruleanCity', 19, 18);
    setFlag('BEAT_CERULEAN_RIVAL'); setFlag('BEAT_CERULEAN_ROCKET_THIEF');
    setMapScript('CeruleanCity', 3);
    resetCeruleanEncounter();
    expect([hasFlag('BEAT_CERULEAN_RIVAL'), hasFlag('BEAT_CERULEAN_ROCKET_THIEF'), getMapScript('CeruleanCity')])
      .toEqual([false, false, 0]);
    expect([TOGGLE.CERULEAN_RIVAL, TOGGLE.CERULEAN_ROCKET, TOGGLE.CERULEAN_GUARD_1, TOGGLE.CERULEAN_GUARD_2]
      .map(isToggledOff)).toEqual([true, false, true, false]);
    ceruleanClearScripts();
  });
});
