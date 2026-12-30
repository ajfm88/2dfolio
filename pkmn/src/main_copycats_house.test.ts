vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: {
  getItem: () => null, setItem() {}, removeItem() {},
} }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import * as input from './input';
import { getMapMusic } from './main';
import { hasFlag, restoreFlags } from './events';
import { BAG_ITEM_CAPACITY, getAllItemIds } from './items';
import type { Direction, GameButton } from './core';
import { getMapPalette } from './renderer/palettes';
import { getActiveScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { MapDialogue } from './text/map_dialogue';
import { hideObject, initializeToggleableObjectFlags, toggleableObjectIndex } from './overworld/toggleable_objects';
import { updateSprites } from './overworld/sprites';
import { host, loadMainBattleRig, mon, resetMainBattleRig, tick, frameNow, world } from './test/main_battle_rig';
import { joyIgnore, setJoyIgnore } from './input/joy_ignore';

const live = host as typeof host & { textBox: TextBox };
const saveData = new Map<string, string>();
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const sources = (spy: { mock: { calls: unknown[][] } }): string[] => spy.mock.calls.flatMap(([source]) =>
  source && typeof source === 'object' && 'program' in source && typeof source.program === 'string' ? [source.program] : []);
beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  saveData.clear();
  vi.stubGlobal('localStorage', { getItem: (key: string) => saveData.get(key) ?? null,
    setItem: (key: string, value: string) => saveData.set(key, value), removeItem: (key: string) => saveData.delete(key) });
  restoreFlags(['GOT_STARTER', 'GOT_POKEDEX', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB']);
  initializeToggleableObjectFlags(); setJoyIgnore('none');
  host.startScript([]); tick(); host.state = 'overworld';
});
afterEach(() => { host.reset(); vi.restoreAllMocks(); });

function tap(button: GameButton): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick([button]); tick(); tick();
}

function pressA(): void {
  for (let attempt = 0; attempt < 64; attempt++) {
    tick(); tick(['a']); tick(['a']);
    if (live.textBox.active || getActiveScript()) return;
    tick();
  }
  throw new Error(`A did not start at ${at().join(',')} state=${host.state}`);
}

async function waitForMap(mapName: string, direction: Direction): Promise<void> {
  for (let frame = 0; frame < 500 && host.gameMap.mapData?.name !== mapName; frame++) {
    tick([direction]); await Promise.resolve();
  }
  for (let frame = 0; frame < 500 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); frame++) {
    tick(); await Promise.resolve();
  }
  expect(host.gameMap.mapData?.name).toBe(mapName);
  expect(host.state).toBe('overworld');
}

/** Reads to the end; returns the frames from the press that ended the last text to control. */
function finishText(limit = 8000): number {
  let ended = 0;
  for (let frame = 0, waiting = false; frame < limit; frame++) {
    if (host.state === 'overworld' && !getActiveScript() && !live.textBox.active && joyIgnore() === 'none') return frameNow() - ended;
    tick(waiting && frameNow() % 4 === 0 ? ['a'] : []);
    if (waiting && !live.textBox.isWaitingForInput) ended = frameNow();
    waiting = live.textBox.active && live.textBox.isWaitingForInput;
  }
  throw new Error(`text did not close at ${at().join(',')} state=${host.state} joy=${joyIgnore()}`);
}

function place(x: number, y: number, facing: Direction): void {
  host.player.setTilePosition(2 * x, 2 * y); host.player.direction = facing;
  host.ow.doorExitStep = false; host.ow.justWarped = false;
  updateSprites(host.overworldDeps().npcs, host.gameMap, host.player, host.pikachuFollower);
}

function standByNpc(id: string): void {
  const target = host.overworldDeps().npcs.find(npc => npc.data.id === id);
  if (!target) throw new Error(`missing NPC ${host.gameMap.mapData?.name}:${id}`);
  const candidates: [number, number, Direction][] = [
    [target.mapStepX, target.mapStepY - 1, 'down'], [target.mapStepX, target.mapStepY + 1, 'up'],
    [target.mapStepX - 1, target.mapStepY, 'right'], [target.mapStepX + 1, target.mapStepY, 'left'],
  ];
  const others = host.overworldDeps().npcs.filter(npc => npc !== target && !npc.hidden);
  const spot = candidates.find(([x, y]) => host.gameMap.isWalkable(x * 2, y * 2)
    && !host.gameMap.getWarpAt(x * 2, y * 2) && !others.some(npc => npc.mapStepX === x && npc.mapStepY === y));
  if (!spot) throw new Error(`no approach to ${id} at ${target.mapStepX},${target.mapStepY}`);
  place(spot[0], spot[1], spot[2]);
}

function proveControlAndStep(): void {
  expect([host.state, getActiveScript(), live.textBox.active, joyIgnore(), input.joyHeldAtRead()])
    .toEqual(['overworld', null, false, 'none', 0]);
  const x = host.player.mapStepX, y = host.player.mapStepY;
  const people = host.overworldDeps().npcs;
  const move = ([['up', x, y - 1], ['down', x, y + 1], ['left', x - 1, y], ['right', x + 1, y]] as const)
    .find(([, nx, ny]) => host.gameMap.isWalkable(nx * 2, ny * 2) && !host.gameMap.getWarpAt(nx * 2, ny * 2)
      && !people.some(npc => !npc.hidden && npc.mapStepX === nx && npc.mapStepY === ny));
  expect(move, `walkable step from ${at().join(',')}`).toBeDefined();
  if (!move) return;
  for (let frame = 0; frame < 150 && host.player.mapStepX === x && host.player.mapStepY === y; frame++) tick([move[0]]);
  expect(at()).not.toEqual([host.gameMap.mapData?.name, x, y]);
  for (let frame = 0; frame < 4; frame++) tick();
  expect([host.state, getActiveScript(), joyIgnore(), input.joyHeldAtRead()]).toEqual(['overworld', null, 'none', 0]);
}

function proveControlReturned(): void {
  expect([host.state, getActiveScript(), live.textBox.active, joyIgnore(), input.joyHeldAtRead()])
    .toEqual(['overworld', null, false, 'none', 0]);
}

it('walks every Copycat house door and stair with Pikachu, plays the correct sound and keeps Continue on both landings', async () => {
  const sfx = vi.spyOn(audio, 'playSFX');
  const cityDoor = toggleableObjectIndex('SaffronCity', 1);
  expect(cityDoor).not.toBeNull(); hideObject(cityDoor!);
  await world('SaffronCity', 7, 7, [mon()]); host.player.direction = 'up';
  await waitForMap('CopycatsHouse1F', 'up');
  expect([at(), getMapMusic('CopycatsHouse1F'), getMapPalette('CopycatsHouse1F'), host.pikachuFollower.visible])
    .toEqual([['CopycatsHouse1F', 2, 7], 'cities1', 'SAFFRON', true]);
  expect(sfx).toHaveBeenCalledWith('go_inside'); proveControlAndStep();

  const doorPaths = [
    ['CopycatsHouse1F', 7, 2, 'CopycatsHouse2F', 7, 1, 'go_outside'],
    ['CopycatsHouse2F', 7, 2, 'CopycatsHouse1F', 7, 1, 'go_outside'],
    ['CopycatsHouse1F', 2, 6, 'SaffronCity', 7, 6, 'go_outside'],
    ['CopycatsHouse1F', 3, 6, 'SaffronCity', 7, 6, 'go_outside'],
  ] as const;
  for (const [from, x, y, to, destX, destY, sound] of doorPaths) {
    await world(from, x, y, [mon()]); host.player.direction = from === 'CopycatsHouse2F' ? 'up' : from === 'CopycatsHouse1F' && y === 2 ? 'up' : 'down';
    sfx.mockClear();
    await waitForMap(to, host.player.direction);
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual([to, destX, destY]);
    expect([getMapMusic(to), getMapPalette(to), host.pikachuFollower.visible]).toEqual(['cities1', 'SAFFRON', true]);
    expect(sfx).toHaveBeenCalledWith(sound);
    proveControlAndStep();
  }

  for (const [mapName, x, y] of [['CopycatsHouse1F', 2, 7], ['CopycatsHouse2F', 7, 1]] as const) {
    await world(mapName, x, y, [mon()]); host.writeSave(); host.reset();
    await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
    for (let frame = 0; frame < 60; frame++) { tick(); await Promise.resolve(); }
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual([mapName, x, y]);
    proveControlAndStep();
  }
});

it('runs Copycat without a doll, refuses two full-bag attempts, then trades one of two dolls for TM31', async () => {
  await world('CopycatsHouse2F', 3, 3, [mon()]);
  const print = vi.spyOn(TextBox.prototype, 'print');
  const interactCopycat = (): void => { standByNpc('copycat'); print.mockClear(); pressA(); };

  interactCopycat(); expect(finishText()).toBe(16);
  expect(sources(print)).toEqual(['CopycatsHouse2FCopycatText.DoYouLikePokemonText']);
  expect([host.bag.getCount('POKE_DOLL'), host.bag.getCount('TM31'), hasFlag('GOT_TM31')]).toEqual([0, 0, false]);
  proveControlAndStep();

  const ids = getAllItemIds().filter(id => id !== 'POKE_DOLL' && id !== 'TM31').slice(0, BAG_ITEM_CAPACITY - 1);
  host.bag.items = ids.map(id => ({ id, count: 1 })); host.bag.add('POKE_DOLL', 2);
  expect(host.bag.items).toHaveLength(BAG_ITEM_CAPACITY);
  for (let attempt = 0; attempt < 2; attempt++) {
    interactCopycat(); expect(finishText()).toBe(16);
    expect(sources(print)).toEqual(['CopycatsHouse2FCopycatText.DoYouLikePokemonText',
      'CopycatsHouse2FCopycatText.TM31PreReceiveText', 'CopycatsHouse2FCopycatText.TM31NoRoomText']);
    expect([host.bag.getCount('POKE_DOLL'), host.bag.getCount('TM31'), hasFlag('GOT_TM31')]).toEqual([2, 0, false]);
    proveControlAndStep();
  }

  host.bag.remove(ids[0]!);
  interactCopycat(); expect(finishText()).toBe(16);
  expect(sources(print)).toEqual(['CopycatsHouse2FCopycatText.DoYouLikePokemonText',
    'CopycatsHouse2FCopycatText.TM31PreReceiveText', 'CopycatsHouse2FCopycatText.ReceivedTM31Text']);
  expect([host.bag.getCount('POKE_DOLL'), host.bag.getCount('TM31'), hasFlag('GOT_TM31')]).toEqual([1, 1, true]);
  proveControlAndStep();
  interactCopycat(); expect(finishText()).toBe(16);
  expect(sources(print)).toEqual(['CopycatsHouse2FCopycatText.TM31Explanation2Text']);
  proveControlAndStep();
});

it('reads the Copycat house people and reachable objects, uses both SNES sides, the PC, and the Nugget once', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  const shown = vi.spyOn(MapDialogue.prototype, 'show');
  await world('CopycatsHouse1F', 1, 1, [mon()]);
  for (const [id, expected] of [
    ['middle_aged_woman', 'My daughter is so'], ['middle_aged_man', 'mimic people.'],
  ] as const) {
    standByNpc(id); shown.mockClear(); pressA(); finishText();
    expect(shown.mock.calls.map(([text]) => text)).toEqual([expect.stringContaining(expected)]); proveControlReturned();
  }
  const cry = vi.spyOn(audio, 'playCry');
  standByNpc('chansey'); print.mockClear(); pressA(); finishText();
  expect(sources(print)).toEqual(['_CopycatsHouse1FChanseyText']); expect(cry).toHaveBeenCalledWith(0x28); proveControlReturned();

  await world('CopycatsHouse2F', 3, 6, [mon()]);
  standByNpc('doduo'); shown.mockClear(); pressA(); finishText();
  expect(shown.mock.calls.map(([text]) => text)).toEqual([expect.stringContaining('DODUO:')]); proveControlReturned();
  for (const id of ['monster_doll', 'fairy_doll']) {
    standByNpc(id); shown.mockClear(); pressA(); finishText();
    expect(shown.mock.calls.map(([text]) => text)).toEqual([expect.stringContaining('This is a rare')]); proveControlReturned();
  }
  for (const [x, y, facing] of [[3, 6, 'up'], [4, 5, 'left']] as const) {
    place(x, y, facing); shown.mockClear(); pressA(); finishText();
    expect(shown.mock.calls.map(([text]) => text)).toEqual([expect.stringContaining('MARIO')]); proveControlReturned();
  }
  place(0, 2, 'up'); print.mockClear(); pressA(); finishText();
  expect(sources(print)).toEqual(['CopycatsHouse2FPCText.MySecretsText']); proveControlReturned();

  place(1, 2, 'up'); print.mockClear(); pressA(); finishText();
  expect(sources(print)).toEqual(['FoundHiddenItemText']);
  expect([host.bag.getCount('NUGGET'), hasFlag('HIDDEN_ITEM_COPYCATS_HOUSE_2F_NUGGET')]).toEqual([1, true]);
  proveControlAndStep();
  place(1, 2, 'up'); print.mockClear();
  for (let press = 0; press < 4; press++) tap('a');
  expect([host.bag.getCount('NUGGET'), sources(print), live.textBox.active]).toEqual([1, [], false]); proveControlAndStep();
});
