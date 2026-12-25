import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } });
});
import * as audio from './audio';
import { clearFlag, getMapScript, getStatusFlags1, hasFlag, restoreStatusFlags1, setFlag, setMapScript } from './events';
import { getAllItemIds } from './items';
import * as input from './input';
import { joyIgnore } from './input/joy_ignore';
import { setBattleAndStartSavedMenuItem, setBagSavedMenuItem } from './list_state';
import * as sprites from './overworld/sprites';
import { hideObject, isObjectHidden, showObject, TOGGLE } from './overworld/toggleable_objects';
import { applyStoryNpcState } from './overworld/story_state';
import { runMapScript } from './overworld/overworld_controller';
import { getLastBattleResult, wasLastBattleWon } from './script';
import { getActiveScript, setLastBattleResult } from './script/script_controller';
import { getCutData, getCutTileInFront, loadCutData } from './overworld/cut';
import { loadFieldMoveData } from './menus/field_move_data';
import { getMapMusic } from './main';
import { host, loadMainBattleRig, mon, resetMainBattleRig, row, frameNow, tick, until, world } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';

const ROUTE12_FIGHT = 'EVENT_FIGHT_ROUTE12_SNORLAX';
const ROUTE12_BEAT = 'EVENT_BEAT_ROUTE12_SNORLAX';
const pulse = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;

function route12Reachable(blockSnorlax: boolean): Set<string> {
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const northGate = new Set(['10,14', '11,14']);
  const northDoors = new Set(['10,15', '11,15']);
  const southDoor = '10,21', southLanding = '10,22';
  const blocked = new Set(blockSnorlax ? ['10,62'] : []);
  const start: [number, number] = [9, 0];
  const queue: [number, number][] = [start], seen = new Set([key(...start)]);
  const add = (x: number, y: number): void => {
    const next = key(x, y);
    if (x < 0 || x >= width || y < 0 || y >= height || blocked.has(next) || seen.has(next)) return;
    if (x !== 10 || ![15, 21].includes(y)) {
      if (!host.gameMap.isWalkable(2 * x, 2 * y)) return;
    }
    seen.add(next); queue.push([x, y]);
  };
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) add(x + dx, y + dy);
    if (northGate.has(key(x, y))) {
      add(x, 15); // enter the actual 1F warp square
    }
    if (northDoors.has(key(x, y))) add(10, 22); // cross 1F and leave at the south door
    if (key(x, y) === southLanding) add(10, 21); // return through the south door
    if (key(x, y) === southDoor) { add(10, 14); add(11, 14); } // leave 1F at either north door
  }
  return seen;
}

function compactReachability(cells: ReadonlySet<string>): string[] {
  const rows = new Map<number, number[]>();
  for (const cell of cells) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    rows.set(y, [...(rows.get(y) ?? []), x]);
  }
  return [...rows].sort(([a], [b]) => a - b).map(([y, xs]) => {
    const sorted = xs.sort((a, b) => a - b), ranges: string[] = [];
    for (let i = 0; i < sorted.length;) {
      const first = sorted[i]!;
      while (i + 1 < sorted.length && sorted[i + 1] === sorted[i]! + 1) i++;
      const end = sorted[i]!; ranges.push(first === end ? `${first}` : `${first}-${end}`); i++;
    }
    return `${y}:${ranges.join(',')}`;
  });
}

function route12CutFaces(cells: ReadonlySet<string>, blockId: number): string[] {
  const directions = [
    ['up', 0, -2], ['down', 0, 2], ['left', -2, 0], ['right', 2, 0],
  ] as const;
  const faces: string[] = [];
  for (const cell of cells) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    for (const [direction, dx, dy] of directions) {
      const tx = 2 * x + dx, ty = 2 * y + dy;
      const bx = Math.floor(tx / 4), by = Math.floor(ty / 4);
      if (host.gameMap.getBlock(bx, by) === blockId && [0x3d, 0x52].includes(host.gameMap.getTileAt(tx, ty + 1))) {
        faces.push(`${x},${y},${direction},${bx},${by}`);
      }
    }
  }
  return faces.sort();
}

function route12BlockCoordinates(cells: ReadonlySet<string>, blockId: number): string[] {
  return [...new Set(route12CutFaces(cells, blockId).map(face => face.split(',').slice(3).join(',')))].sort();
}

function route12Cutter() {
  const cutter = mon(150, 100);
  cutter.moves = [{ id: 'EARTHQUAKE', pp: 10, maxPp: 10 }, { id: 'CUT', pp: 15, maxPp: 30 }];
  return cutter;
}

async function loadAfterBeatRoute12(x = 6, y = 90): Promise<void> {
  await world('Route12', x, y, [route12Cutter()]);
  setFlag(ROUTE12_BEAT);
  hideObject(TOGGLE.ROUTE_12_SNORLAX);
}

const saveValues = new Map<string, string>();
beforeAll(async () => { await loadMainBattleRig(); await loadCutData(); await loadFieldMoveData(); });
beforeEach(() => {
  resetMainBattleRig();
  showObject(TOGGLE.ROUTE_12_SNORLAX);
  restoreStatusFlags1(0);
  saveValues.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saveValues.get(key) ?? null,
    setItem: (key: string, value: string) => { saveValues.set(key, value); },
    removeItem: (key: string) => { saveValues.delete(key); },
  });
});
afterEach(() => { unpinOverworldRandom(); host.reset(); vi.restoreAllMocks(); });

function tap(button: 'a' | 'b' | 'right' | 'left' | 'up' | 'down'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]);
  tick(); tick(); tick();
}

function pressA(): void {
  for (let attempt = 0; attempt < 16; attempt++) {
    tick();
    tick(['a']);
    const read = input.isPassPressed('a');
    tick();
    if (read) return;
  }
  throw new Error('A did not reach an overworld joypad read');
}

function waitForText(contains: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (!host.textBox.active) { tick(); continue; }
    if (host.textBox.isWaitingForInput) {
      tick(); tick(); tick();
      if (text().toLowerCase().includes(contains.toLowerCase())) return;
      tap('a');
    } else tick();
  }
  throw new Error(`text did not show ${contains}; state=${host.state}; active=${host.textBox.active}; text=${text()}`);
}

function finishTextAndMenu(): void {
  for (let frame = 0; frame < 5000 && (host.state !== 'overworld' || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      tick(); tick(); tick(); tap('a');
    } else tick();
  }
  expect(host.state).toBe('overworld');
  expect(host.textBox.active).toBe(false);
}

async function continueSavedGame(): Promise<void> {
  host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
}

async function openSnorlaxBattle(party: ReturnType<typeof mon>[], items: { id: string; count: number }[] = []) {
  await world('Route12', 10, 61, party);
  host.bag.items = items;
  setBattleAndStartSavedMenuItem(0);
  setBagSavedMenuItem(0);
  setFlag(ROUTE12_FIGHT);
  until(() => host.state === 'battle', pulse, 12000);
  const session = host.session;
  if (!session) throw new Error('Route 12 Snorlax battle did not start');
  return session;
}

function useFieldFluteFromStart(): void {
  host.bag.items = [{ id: 'POKE_FLUTE', count: 1 }];
  setBattleAndStartSavedMenuItem(2);
  host.openStartMenu();
  for (let i = 0; i < 23; i++) tick();
  tap('a');
  for (let i = 0; i < 16; i++) tick();
  tap('a');
  for (let i = 0; i < 3; i++) tick();
  tap('a');
  expect(host.state).toBe('item_menu');
}

async function walk(direction: 'up' | 'down' | 'left' | 'right', count: number): Promise<void> {
  for (let i = 0; i < count; i++) await step(direction);
}

async function useCutFrom(direction: 'up' | 'down' | 'left' | 'right'): Promise<void> {
  host.player.direction = direction;
  setFlag('BADGE_2');
  setBattleAndStartSavedMenuItem(1);
  host.openStartMenu();
  for (let i = 0; i < 23; i++) tick();
  tick(['a']);
  for (let i = 0; i < 24; i++) tick();
  expect(host.state).toBe('party_menu');
  tick(['a']);
  for (let i = 0; i < 5; i++) tick();
  tick(['a']);
  expect(host.state).toBe('cut');
  let cutSoundActive = false;
  for (let i = 0; i < 1000 && host.state !== 'overworld'; i++) {
    cutSoundActive ||= audio.isSfxPlaying('cut');
    tick(pulse());
  }
  expect(host.state).toBe('overworld');
  expect(cutSoundActive).toBe(true);
}

async function cutRoute12Block(x: number, y: number, direction: 'up' | 'down' | 'left' | 'right', from: number, to: number): Promise<void> {
  expect(at()).toEqual(['Route12', x, y]);
  host.player.direction = direction;
  const facing = host.player.getFacingTile();
  const tile = getCutTileInFront(host.gameMap, facing);
  expect([0x3d, 0x52]).toContain(tile);
  const bx = Math.floor(facing.tx / 4), by = Math.floor(facing.ty / 4);
  expect(host.gameMap.getBlock(bx, by)).toBe(from);
  expect(getCutData().swaps).toContainEqual({ from, to });
  await useCutFrom(direction);
  expect(host.gameMap.getBlock(bx, by)).toBe(to);
}

async function winCurrentBattle(): Promise<void> {
  until(() => host.state !== 'battle', pulse, 30000);
  finishTextAndMenu();
}

function waitForSuperRodChoice(): void {
  for (let frame = 0; frame < 5000; frame++) {
    const script = getActiveScript();
    if (script?.commands[script.index]?.type === 'yesNoChoice') return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a');
    else tick();
    if (frame === 4999) throw new Error(`Super Rod prompt did not reach YES/NO: ${JSON.stringify(script?.commands[script.index])}`);
  }
}

async function answerSuperRodQuestion(answer: 'yes' | 'no'): Promise<void> {
  await world('Route12SuperRodHouse', 2, 5, [mon(25, 35)]);
  host.player.direction = 'up';
  pressA();
  waitForSuperRodChoice();
  for (let i = 0; i < 5; i++) tick();
  if (answer === 'no') tap('down');
  tap('a');
}

it('walks from Lavender through Route 12 Gate 1F both ways on the road', async () => {
  await world('LavenderTown', 9, 16, []);
  await step('down'); await step('down');
  expect(at()[0]).toBe('Route12');
  await step('up');
  expect(at()[0]).toBe('LavenderTown');

  await world('Route12', 10, 14, []);
  await step('down');
  for (let i = 0; i < 8 && host.gameMap.mapData?.name === 'Route12Gate1F'; i++) await step('down');
  expect(at()[0]).toBe('Route12');
  const southLanding = at();
  expect(southLanding[2]).toBeGreaterThan(20);
  await step('up');
  if (host.gameMap.mapData?.name === 'Route12') await step('up');
  expect(at()[0]).toBe('Route12Gate1F');
  for (let i = 0; i < 8 && host.gameMap.mapData?.name === 'Route12Gate1F'; i++) await step('up');
  expect(at()[0]).toBe('Route12');
});

it('walks both gate stairs and reads the Route 12 gate guard text', async () => {
  await world('Route12Gate1F', 7, 6, []);
  await step('right');
  expect(at()[0]).toBe('Route12Gate2F');
  await step('left');
  await step('right');
  expect(at()[0]).toBe('Route12Gate1F');

  await world('Route12Gate1F', 1, 4, []);
  host.player.direction = 'up';
  pressA();
  waitForText('there\'s a lookout');
  expect(text()).toContain('spot upstairs');
  finishTextAndMenu();
});

it('gives TM39 once, explains it again, and retries cleanly with a full bag', async () => {
  await world('Route12Gate2F', 3, 5, []);
  host.player.direction = 'up';
  host.player.direction = 'up';
  const printed: string[] = [];
  const print = host.textBox.print.bind(host.textBox);
  vi.spyOn(host.textBox, 'print').mockImplementation((source, options) => {
    if ('program' in source) printed.push(source.program);
    return print(source, options);
  });
  const sfx = vi.spyOn(audio, 'playSFX');
  pressA();
  waitForText('you can have this');
  expect(hasFlag('GOT_TM39')).toBe(false);
  tap('a');
  waitForText('received tm39');
  until(() => sfx.mock.calls.some(([name]) => name === 'get_item1'), () => [], 600); // sound_get_item_1 (Grok low 5)
  expect(host.bag.getCount('TM39')).toBe(1);
  expect(hasFlag('GOT_TM39')).toBe(true); // The script runner resumes at SetEvent once PrintText has rendered.
  tap('a');
  until(() => hasFlag('GOT_TM39') && !host.textBox.active, pulse, 2000);
  expect(printed).toContain('Route12Gate2FBrunetteGirlText.ReceivedTM39Text');

  await world('Route12Gate2F', 3, 5, []);
  setFlag('GOT_TM39');
  host.player.direction = 'up';
  pressA();
  waitForText('tm39 is a move');
  expect(host.bag.getCount('TM39')).toBe(1);
  finishTextAndMenu();

  await world('Route12Gate2F', 3, 5, []);
  clearFlag('GOT_TM39');
  host.bag.items = Array.from({ length: 20 }, (_, index) => ({ id: `POTION_${index}`, count: 1 }));
  host.player.direction = 'up';
  pressA();
  waitForText('you can have this');
  tap('a');
  waitForText('you don\'t have room');
  expect([host.bag.getCount('TM39'), hasFlag('GOT_TM39')]).toEqual([0, false]);
  finishTextAndMenu();
});

it('reads both upstairs binoculars facing up and returns silently when facing another way', async () => {
  for (const [x, expected] of [[1, 'a man fishing'], [6, 'pokémon tower']] as const) {
    await world('Route12Gate2F', x, 3, []);
    host.player.direction = 'up';
    pressA();
    waitForText(expected);
    expect(text().toLowerCase()).toContain(expected);
    finishTextAndMenu();
  }
  await world('Route12Gate2F', 1, 1, []);
  host.player.direction = 'down';
  for (let frame = 0; frame < 80; frame++) tick(frame < 4 ? ['a'] : []);
  expect([host.textBox.active, host.state]).toEqual([false, 'overworld']);
});

it('walks from the beaten Snorlax square to the Super Rod house, using the safe side of the Super Nerd sight line', async () => {
  const strong = mon(150, 100); strong.moves = [{ id: 'EARTHQUAKE', pp: 10, maxPp: 10 }];
  await world('Route12', 10, 61, [strong]);
  setFlag(ROUTE12_BEAT); hideObject(TOGGLE.ROUTE_12_SNORLAX);
  applyStoryNpcState('Route12', host.overworldDeps().npcs);
  await step('down');
  expect(at()).toEqual(['Route12', 10, 62]);
  await walk('down', 11);
  await walk('right', 4);
  expect(at()).toEqual(['Route12', 14, 73]);
  until(() => host.state === 'battle', pulse, 12000);
  expect(host.ow.engagedNpc?.data.id).toBe('super_nerd');
  await winCurrentBattle();
  await step('right'); await walk('down', 5); await walk('left', 4);
  expect(at()).toEqual(['Route12', 11, 78]);
  await step('up');
  expect(host.gameMap.mapData?.name).toBe('Route12SuperRodHouse');
});

it('walks the Route 12 house door both ways and uses its CELADON map music', async () => {
  await world('Route12', 11, 78, [mon(25, 35)]);
  setFlag(ROUTE12_BEAT); hideObject(TOGGLE.ROUTE_12_SNORLAX);
  const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
  expect(getMapMusic('Route12SuperRodHouse')).toBe('celadon');
  await step('up');
  // Route 12 warp 4 lands on the house's first warp, (2,7), not (3,7) (Grok low, §19).
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route12SuperRodHouse', 2, 7]);
  expect(host.pikachuFollower.visible).toBe(true);
  expect(music.mock.calls.map(([song]) => song)).toContain('celadon');
  await step('down');
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route12', 11, 78]);
  expect(host.pikachuFollower.visible).toBe(true);
});

it('gives the Super Rod on YES, saves and continues inside the house, then gives the fishing advice', async () => {
  const printed: string[] = [];
  let statusAtReceived: number | undefined;
  const print = host.textBox.print.bind(host.textBox);
  vi.spyOn(host.textBox, 'print').mockImplementation((source, options) => {
    if ('program' in source) {
      printed.push(source.program);
      if (source.program === 'Route12SuperRodHouseFishingGuruText.ReceivedSuperRodText') statusAtReceived = getStatusFlags1();
    }
    return print(source, options);
  });
  const sfx = vi.spyOn(audio, 'playSFX');
  await answerSuperRodQuestion('yes');
  waitForText('received a super rod');
  until(() => sfx.mock.calls.some(([name]) => name === 'get_item1'), () => [], 600);
  expect([host.bag.getCount('SUPER_ROD'), getStatusFlags1(), statusAtReceived]).toEqual([1, 0x20, 0x20]);
  expect(text().toLowerCase()).toContain('a super rod');
  expect(printed).toContain('Route12SuperRodHouseFishingGuruText.ReceivedSuperRodText');
  finishTextAndMenu();

  await continueSavedGame();
  expect([host.gameMap.mapData?.name, host.bag.getCount('SUPER_ROD'), getStatusFlags1()]).toEqual([
    'Route12SuperRodHouse', 1, 0x20,
  ]);
  host.player.direction = 'up';
  pressA();
  waitForText('use the super rod');
  expect(getActiveScript()?.commands).toContainEqual({ type: 'printText',
    program: 'Route12SuperRodHouseFishingGuruText.TryFishingText' });
  finishTextAndMenu();
});

it('the Fishing Guru brother leaves the status bit and bag clear on NO and on a full bag', async () => {
  await answerSuperRodQuestion('no');
  waitForText("that's so disappointing");
  expect([host.bag.getCount('SUPER_ROD'), getStatusFlags1()]).toEqual([0, 0]);
  finishTextAndMenu();

  await world('Route12SuperRodHouse', 2, 5, [mon(25, 35)]);
  host.bag.items = [];
  for (const id of getAllItemIds().filter(item => item !== 'SUPER_ROD')) if (!host.bag.add(id)) break;
  expect(host.bag.items).toHaveLength(20);
  host.player.direction = 'up';
  pressA();
  waitForSuperRodChoice();
  for (let i = 0; i < 5; i++) tick();
  tap('a');
  waitForText('no room for it');
  expect([host.bag.getCount('SUPER_ROD'), getStatusFlags1()]).toEqual([0, 0]);
  finishTextAndMenu();
});

it('reaches Route 12 Snorlax from the north, plays the flute, and uses one hide update before battle', async () => {
  await world('Route12', 10, 61, [mon(150, 100)]);
  expect(host.gameMap.isWalkable(20, 122)).toBe(true);
  expect(isObjectHidden('Route12', 1)).toBe(false);
  host.player.direction = 'down';
  for (let i = 0; i < 100; i++) tick(['down']);
  expect(at()).toEqual(['Route12', 10, 61]);

  let fluteActive = false;
  const update = vi.spyOn(sprites, 'updateSprites');
  const stop = vi.spyOn(audio, 'stopAllMusic');
  const flute = vi.spyOn(audio, 'playMusicSfx').mockImplementation(() => { fluteActive = true; return Promise.resolve(); });
  vi.spyOn(audio, 'isAudioChannelActive').mockImplementation(channel => channel === 3 && fluteActive);
  const defaultMusic = vi.spyOn(audio, 'playDefaultMusic');
  useFieldFluteFromStart();
  waitForText('played the');
  expect(hasFlag(ROUTE12_FIGHT)).toBe(false);
  tick(['a']);
  expect(stop).toHaveBeenCalledOnce();
  expect(flute).toHaveBeenCalledExactlyOnceWith('pokeflute');
  expect(hasFlag(ROUTE12_FIGHT)).toBe(false);
  fluteActive = false;
  finishTextAndMenu();
  expect(defaultMusic).toHaveBeenCalledOnce();
  expect(hasFlag(ROUTE12_FIGHT)).toBe(true);
  until(() => host.state === 'battle', pulse, 12000);
  expect(host.session?.state.wEnemyMonLevel).toBe(30);
  expect(isObjectHidden('Route12', 1)).toBe(true);
  expect(update.mock.calls.some(([npcs]) => npcs.some(npc => npc.data.id === 'snorlax' && npc.hidden))).toBe(true);
  expect(getMapScript('Route12')).toBe(3);
});

it('wins against Route 12 Snorlax, prints its calmed text once, and saves the cleared road', async () => {
  const strong = mon(150, 100);
  strong.moves = [{ id: 'EARTHQUAKE', pp: 10, maxPp: 10 }];
  await openSnorlaxBattle([strong]);
  const print = vi.spyOn(host.textBox, 'print');
  until(() => host.state !== 'battle', pulse, 30000);
  expect(getLastBattleResult()).toBe(0);
  waitForText('returned to the mountains');
  finishTextAndMenu();
  expect(print.mock.calls.filter(([request]) => 'program' in request && request.program === 'Route12SnorlaxCalmedDownText')).toHaveLength(1);
  expect([hasFlag(ROUTE12_BEAT), hasFlag(ROUTE12_FIGHT), isObjectHidden('Route12', 1), getMapScript('Route12')])
    .toEqual([true, false, true, 0]);
  await continueSavedGame();
  expect([host.gameMap.mapData?.name, hasFlag(ROUTE12_BEAT), isObjectHidden('Route12', 1)])
    .toEqual(['Route12', true, true]);
});

it('catches Route 12 Snorlax without the returned text and sets BEAT', async () => {
  const session = await openSnorlaxBattle([mon(25, 30)], [{ id: 'MASTER_BALL', count: 1 }]);
  const print = vi.spyOn(host.textBox, 'print');
  until(() => host.state !== 'battle', () => {
    if (frameNow() % 4) return [];
    if (session.foreground === 'pokedex' || row(8).includes('YES')) return ['b'];
    if (row(14).includes('FIGHT') && !session.video.textBox.active)
      return row(16).includes('▶') ? ['a'] : ['down'];
    return ['a'];
  }, 20000);
  expect([session.state.wBattleResult, getLastBattleResult()]).toEqual([2, 2]);
  finishTextAndMenu();
  expect(print.mock.calls.some(([request]) => 'program' in request && request.program === 'Route12SnorlaxCalmedDownText')).toBe(false);
  expect(hasFlag(ROUTE12_BEAT)).toBe(true);
  expect(host.playerParty.some(pokemon => pokemon.species.id === 143)
    || host.boxes.some(box => box.some(pokemon => pokemon.speciesName === 'SNORLAX'))).toBe(true);
});

it('runs from Route 12 Snorlax silently, and sets BEAT with the cartridge result byte 2', async () => {
  const session = await openSnorlaxBattle([mon(25, 100)]);
  until(() => row(14).includes('FIGHT') && !session.video.textBox.active, pulse, 10000);
  tap('left'); tap('up'); tap('down'); tap('right'); tap('a');
  until(() => host.state !== 'battle', pulse, 30000);
  expect([session.state.wBattleResult, getLastBattleResult(), wasLastBattleWon()]).toEqual([2, 2, false]);
  finishTextAndMenu();
  expect([host.textBox.active, hasFlag(ROUTE12_BEAT), isObjectHidden('Route12', 1), getMapScript('Route12')])
    .toEqual([false, true, true, 0]);
});

it('a loss hides the Snorlax without BEAT, clears FIGHT, and lets the flute start another battle', async () => {
  const blackoutHost = host as typeof host & { lastBlackoutWarp: { destMap: string; destWarpId: number } };
  blackoutHost.lastBlackoutWarp = { destMap: 'LavenderTown', destWarpId: 1 };
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  const weak = mon(25, 1); weak.currentHp = 1;
  const session = await openSnorlaxBattle([weak]);
  until(() => row(14).includes('FIGHT') && !session.video.textBox.active, pulse, 10000);
  tap('a'); tap('a');
  until(() => host.state !== 'battle', pulse, 30000);
  for (let frame = 0; frame < 3000 && host.state !== 'overworld'; frame++) { tick(pulse()); await Promise.resolve(); }
  expect([hasFlag(ROUTE12_BEAT), hasFlag(ROUTE12_FIGHT), isObjectHidden('Route12', 1), getMapScript('Route12'), joyIgnore()])
    .toEqual([false, false, true, 0, 'none']);

  await world('Route12', 10, 61, []);
  useFieldFluteFromStart();
  waitForText('played the');
  finishTextAndMenu();
  until(() => host.state === 'battle', pulse, 12000);
  expect([host.session?.state.wEnemyMonLevel, hasFlag(ROUTE12_BEAT), isObjectHidden('Route12', 1)])
    .toEqual([30, false, true]);
});

it.each([
  ['Fisher 1', 'fisher1', 10, 31],
  ['Fisher 2', 'fisher2', 5, 35],
  ['Fisher 3', 'fisher3', 8, 40],
  ['Fisher 4', 'fisher4', 13, 52],
] as const)('%s sees the player from its four-step land approach', async (_label, id, x, y) => {
  await world('Route12', x, y, [mon(25, 35)]);
  expect(host.gameMap.isWalkable(2 * x, 2 * y), `${id} approach ${x},${y} is land`).toBe(true);
  until(() => host.state === 'battle', pulse, 12000);
  expect(host.ow.engagedNpc?.data.id).toBe(id);
});

it('picks up Route 12 TM PAY DAY from the live map object (on its SURF island)', async () => {
  // (14,35) sits on an 8-square island (x 14-15, y 34-37): neither on-foot reachable set holds it.
  // This pins the pickup itself; the player reaches it only once SURF exists (Grok low 2).
  await world('Route12', 15, 35, []);
  host.bag.items = [];
  host.player.direction = 'left';
  const printed: string[] = [];
  const print = host.textBox.print.bind(host.textBox);
  vi.spyOn(host.textBox, 'print').mockImplementation((source, options) => {
    if ('program' in source) printed.push(source.program);
    return print(source, options);
  });
  pressA();
  until(() => host.bag.getCount('TM16') === 1 && isObjectHidden('Route12', 9), () => [], 1000);
  expect(printed).toContain('FoundItemText');
  finishTextAndMenu();
  expect(host.bag.getCount('TM16')).toBe(1);
  expect(isObjectHidden('Route12', 9)).toBe(true);
});

it('reads Route 12 signs 11 and 12 from their standable squares', async () => {
  // Sign 11 at (13,13) is read from (13,12) facing down, a reachable square (Grok low 1).
  for (const [x, y, facing, expected] of [[13, 12, 'down', 'north to lavender'], [11, 64, 'up', 'sport fishing area']] as const) {
    await world('Route12', x, y, []);
    expect(host.gameMap.isWalkable(2 * x, 2 * y)).toBe(true);
    host.player.direction = facing;
  pressA();
    waitForText(expected);
    expect(text().toLowerCase()).toContain(expected);
    finishTextAndMenu();
  }
});

it('cuts Route 12 live through Fisher 5 and Cooltrainer M, then records the full reachable set', async () => {
  await loadAfterBeatRoute12();
  pinOverworldRandom(15);
  const uncut = route12Reachable(false);
  expect(uncut.size).toBe(495);
  expect(uncut.has('6,90')).toBe(true);
  expect(route12CutFaces(uncut, 0x35)).toEqual(['7,89,up,3,44', '8,88,left,3,44']);
  expect(route12CutFaces(uncut, 0x33)).toEqual(['10,99,left,4,49']);
  expect(route12BlockCoordinates(uncut, 0x0b)).toEqual([]);

  // Fisher 5's range is 1: (6,90) is two steps below him and does not start a battle.
  for (let frame = 0; frame < 80; frame++) tick();
  expect([host.state, host.ow.engagedNpc]).toEqual(['overworld', null]);

  // Reach the first cut from the after-BEAT set without stepping onto Fisher 5's (6,88) sight square.
  await step('right'); await step('up'); await step('right'); await step('up');
  expect(at()).toEqual(['Route12', 8, 88]);
  const cutSfx = vi.spyOn(audio, 'playSFX');
  await cutRoute12Block(8, 88, 'left', 0x35, 0x4c);
  expect([host.state, at(), route12Reachable(false).has('6,88')]).toEqual(['overworld', ['Route12', 8, 88], true]);

  await walk('left', 2);
  expect(at()).toEqual(['Route12', 6, 88]);
  until(() => host.state === 'battle', pulse, 12000);
  expect(host.ow.engagedNpc?.data.id).toBe('fisher5');
  await winCurrentBattle();

  // EnterMap reloads the ROM blocks after a battle: the tree grows back under the player.
  expect([host.gameMap.getBlock(3, 44), host.gameMap.isWalkable(14, 176), at()])
    .toEqual([0x35, false, ['Route12', 6, 88]]);
  await step('left');
  expect(at()).toEqual(['Route12', 5, 88]);
  await step('right');
  expect(at()).toEqual(['Route12', 6, 88]);
  await cutRoute12Block(6, 88, 'right', 0x35, 0x4c);

  // The first cut opens the route to the IRON, picked up from its live stand square.
  host.bag.items = [];
  await step('left');
  expect(at()).toEqual(['Route12', 5, 88]);
  host.player.direction = 'down';
  host.bag.items = [];
  const itemPrograms: string[] = [];
  const printItem = host.textBox.print.bind(host.textBox);
  vi.spyOn(host.textBox, 'print').mockImplementation((source, options) => {
    if ('program' in source) itemPrograms.push(source.program);
    return printItem(source, options);
  });
  pressA();
  until(() => host.bag.getCount('IRON') === 1 && isObjectHidden('Route12', 10), () => [], 1000);
  expect(itemPrograms).toContain('FoundItemText');
  finishTextAndMenu();
  expect([host.bag.getCount('IRON'), isObjectHidden('Route12', 10)]).toEqual([1, true]);

  // The Cooltrainer M faces left from (11,92), so the live south walk enters his sight at (10,92).
  await walk('right', 5); await walk('down', 4);
  expect(at()).toEqual(['Route12', 10, 92]);
  until(() => host.state === 'battle', pulse, 12000);
  expect(host.ow.engagedNpc?.data.id).toBe('cooltrainer_m');
  await winCurrentBattle();
  expect([host.gameMap.getBlock(3, 44), host.gameMap.getBlock(4, 49), at()])
    .toEqual([0x35, 0x33, ['Route12', 10, 92]]);

  // Cooltrainer M's battle grew every tree back; return north and cut the first tree again.
  await walk('up', 4); await walk('left', 2);
  expect(at()).toEqual(['Route12', 8, 88]);
  await cutRoute12Block(8, 88, 'left', 0x35, 0x4c);
  await walk('right', 2);
  await walk('down', 7); await walk('right', 4); await walk('down', 4); await walk('left', 4);
  expect(at()).toEqual(['Route12', 10, 99]);
  await cutRoute12Block(10, 99, 'left', 0x33, 0x6c);

  // The two road swaps make the grass patch reachable. It is tested before its blocks are cut.
  const afterRoadCuts = route12Reachable(false);
  expect(afterRoadCuts.has('4,100')).toBe(true);
  expect(afterRoadCuts.has('8,100')).toBe(true);
  await walk('left', 2); await step('down'); await walk('left', 4);
  expect(at()).toEqual(['Route12', 4, 100]);
  expect([host.gameMap.isWalkable(8, 200), host.gameMap.isGrassTile(8, 200)]).toEqual([true, true]);

  // All eight tall-grass blocks are individually CUTtable from the connected post-road set.
  expect(route12BlockCoordinates(afterRoadCuts, 0x0b)).toEqual([
    '2,50', '2,51', '2,52', '2,53', '3,50', '3,51', '3,52', '3,53',
  ]);
  await walk('right', 8 - host.player.mapStepX);
  await cutRoute12Block(8, 100, 'left', 0x0b, 0x0a);
  await walk('down', 2); await cutRoute12Block(8, 102, 'left', 0x0b, 0x0a);
  await walk('up', 2); await walk('left', 2); await cutRoute12Block(6, 100, 'left', 0x0b, 0x0a);
  await walk('right', 2); await walk('down', 4); await cutRoute12Block(8, 104, 'left', 0x0b, 0x0a);
  await walk('up', 2); await walk('left', 2); await cutRoute12Block(6, 102, 'left', 0x0b, 0x0a);
  await walk('right', 2); await walk('down', 4); await cutRoute12Block(8, 106, 'left', 0x0b, 0x0a);
  await walk('up', 2); await walk('left', 2); await cutRoute12Block(6, 104, 'left', 0x0b, 0x0a);
  await walk('right', 2); await walk('down', 2); await walk('left', 2); await cutRoute12Block(6, 106, 'left', 0x0b, 0x0a);
  expect(cutSfx.mock.calls.filter(([sound]) => sound === 'cut')).toHaveLength(12);

  const afterCuts = route12Reachable(false);
  const afterCutRows = `
    0:8-9 1:8-9 2:8-9 3:8-9 4:8-9 5:8-9 6:8-9 7:8-9 8:8-9 9:8-9
    10:4-11 11:4-11 12:4-5,10-17 13:4-5,10-12,14-17 14:4-5,10-11 15:4-5,10-11
    16:4-5 17:4-5 21:10 22:10-11 23:10-11 24:10-11 25:10-11 26:4-15 27:4-15
    28:14-15 29:14-15 30:4-5,10-15 31:4-5,10-15 32:4-5,10-11 33:4-5,10-11
    34:4-11 35:4-11 36:4-5 37:4-5 38:4-5 39:4-5 40:4-15 41:4-15
    42:4-5,8-9 43:4-5,8-9 44:8-13 45:8-13 46:12-15 47:12-15
    48:4-9,12-13 49:4-9,12-13 50:4-5,8-9,12-15 51:4-5,8-9,12-15
    52:4-5,8-15 53:4-5,8-15 54:4-5 55:4-5 56:4-15 57:4-15
    58:10-11 59:10-11 60:10-11 61:0,2,10-11 62:0-11 63:1,3,10
    64:10-11 65:10-11 66:10-11 67:10-11 68:10-11 69:10-11 70:10-11 71:10-11
    72:10-15 73:10-15 74:14-15 75:14-15 76:4-9,14-15 77:4-9,11,14-15
    78:4-15 79:4-5 80:4-5 81:4-5 82:4-13 83:4-13 84:10-11 85:10-11 86:10-11
    87:4-6,10-11 88:4-11 89:4-5,7-11 90:6-7,10-15 91:4-7,10-15
    92:4-11 93:4-11 94:10-15 95:10-15 96:14-15 97:14-15 98:10-15 99:4-15
    100:4-8,12-13 101:4-8,12-13 102:4-8,12-13 103:4-8,12-13
    104:4-8,10-13 105:4-8,10-13 106:4-8,10-11 107:4-8,10-11`;
  expect(afterCuts.size).toBe(550);
  expect(compactReachability(afterCuts)).toEqual(afterCutRows.trim().split(/\s+/));
  expect(afterCuts.has('4,107')).toBe(true);
  expect(afterCuts.has('11,107')).toBe(true);
});

it('uses Route 12 grass rate 15 for ODDISH L25 and proves a wild battle regrows both road cuts', async () => {
  await loadAfterBeatRoute12();
  const cooltrainer = host.overworldDeps().npcs.find(npc => npc.data.id === 'cooltrainer_m');
  if (!cooltrainer) throw new Error('Route 12 Cooltrainer M missing');
  cooltrainer.data.defeated = true;
  pinOverworldRandom(15);
  await step('right'); await step('up'); await step('right'); await step('up');
  expect(at()).toEqual(['Route12', 8, 88]);
  await cutRoute12Block(8, 88, 'left', 0x35, 0x4c);
  await walk('right', 2); await walk('down', 7); await walk('right', 4); await walk('down', 4); await walk('left', 4);
  expect(at()).toEqual(['Route12', 10, 99]);
  await cutRoute12Block(10, 99, 'left', 0x33, 0x6c);
  await walk('left', 2); await step('down'); await walk('left', 4);
  expect(at()).toEqual(['Route12', 4, 100]);
  expect([host.gameMap.isWalkable(8, 200), host.gameMap.isGrassTile(8, 200)]).toEqual([true, true]);
  host.ow.encounterCooldown = 0;
  for (let i = 0; i < 4; i++) { await step('right'); await step('left'); }
  expect(host.state).toBe('overworld');
  pinOverworldRandom(14);
  host.ow.encounterCooldown = 0;
  until(() => host.state === 'battle', () => ['right'], 5000);
  expect([host.session?.state.wEnemyMonSpecies, host.session?.state.wEnemyMonLevel]).toEqual([0xb9, 25]);
  await winCurrentBattle();
  expect([host.gameMap.getBlock(3, 44), host.gameMap.getBlock(4, 49)]).toEqual([0x35, 0x33]);
});

it('records the complete walkable Route 12 set on each side of Snorlax from Lavender', async () => {
  await world('Route12', 9, 0, []);
  const before = route12Reachable(true);
  const after = route12Reachable(false);
  const ledges: string[] = [];
  for (let y = 0; y < host.gameMap.height * 2; y++) for (let x = 0; x < host.gameMap.width * 2; x++)
    for (const direction of ['down', 'left', 'right'] as const)
      if (host.gameMap.isLedge(x * 2, y * 2, direction)) ledges.push(`${x},${y},${direction}`);
  expect(ledges).toEqual([]);
  const beforeRows = `
    0:8-9 1:8-9 2:8-9 3:8-9 4:8-9 5:8-9 6:8-9 7:8-9 8:8-9 9:8-9
    10:4-11 11:4-11 12:4-5,10-17 13:4-5,10-12,14-17 14:4-5,10-11 15:4-5,10-11
    16:4-5 17:4-5 21:10 22:10-11 23:10-11 24:10-11 25:10-11 26:4-15 27:4-15
    28:14-15 29:14-15 30:4-5,10-15 31:4-5,10-15 32:4-5,10-11 33:4-5,10-11
    34:4-11 35:4-11 36:4-5 37:4-5 38:4-5 39:4-5 40:4-15 41:4-15
    42:4-5,8-9 43:4-5,8-9 44:8-13 45:8-13 46:12-15 47:12-15
    48:4-9,12-13 49:4-9,12-13 50:4-5,8-9,12-15 51:4-5,8-9,12-15
    52:4-5,8-15 53:4-5,8-15 54:4-5 55:4-5 56:4-15 57:4-15
    58:10-11 59:10-11 60:10-11 61:10-11 62:11`;
  const afterRows = `
    0:8-9 1:8-9 2:8-9 3:8-9 4:8-9 5:8-9 6:8-9 7:8-9 8:8-9 9:8-9
    10:4-11 11:4-11 12:4-5,10-17 13:4-5,10-12,14-17 14:4-5,10-11 15:4-5,10-11
    16:4-5 17:4-5 21:10 22:10-11 23:10-11 24:10-11 25:10-11 26:4-15 27:4-15
    28:14-15 29:14-15 30:4-5,10-15 31:4-5,10-15 32:4-5,10-11 33:4-5,10-11
    34:4-11 35:4-11 36:4-5 37:4-5 38:4-5 39:4-5 40:4-15 41:4-15
    42:4-5,8-9 43:4-5,8-9 44:8-13 45:8-13 46:12-15 47:12-15
    48:4-9,12-13 49:4-9,12-13 50:4-5,8-9,12-15 51:4-5,8-9,12-15
    52:4-5,8-15 53:4-5,8-15 54:4-5 55:4-5 56:4-15 57:4-15
    58:10-11 59:10-11 60:10-11 61:0,2,10-11 62:0-11 63:1,3,10
    64:10-11 65:10-11 66:10-11 67:10-11 68:10-11 69:10-11 70:10-11 71:10-11
    72:10-15 73:10-15 74:14-15 75:14-15 76:4-9,14-15 77:4-9,11,14-15
    78:4-15 79:4-5 80:4-5 81:4-5 82:4-13 83:4-13 84:10-11 85:10-11 86:10-11 87:10-11
    88:8-11 89:7-11 90:6-7,10-15 91:4-7,10-15 92:4-11 93:4-11
    94:10-15 95:10-15 96:14-15 97:14-15 98:10-15 99:10-15
    100:12-13 101:12-13 102:12-13 103:12-13 104:10-13 105:10-13 106:10-11 107:10-11`;
  expect(compactReachability(before)).toEqual(beforeRows.trim().split(/\s+/));
  expect(compactReachability(after)).toEqual(afterRows.trim().split(/\s+/));
  expect(['10,61', '11,62'].every(square => before.has(square))).toBe(true);
  expect(['9,62', '10,63'].some(square => before.has(square))).toBe(false);
  expect(['10,31', '5,35', '8,40', '13,52'].every(square => before.has(square))).toBe(true);
  expect(['1,63', '3,63'].every(square => after.has(square))).toBe(true);
});

it('collects the Route 12 hidden Hyper Potion on foot after clearing Snorlax', async () => {
  await world('Route12', 10, 61, []);
  setFlag(ROUTE12_BEAT);
  hideObject(TOGGLE.ROUTE_12_SNORLAX);
  applyStoryNpcState('Route12', host.overworldDeps().npcs);
  host.bag.items = [];
  await step('down');
  for (let i = 0; i < 9; i++) await step('left');
  await step('down');
  expect(at()).toEqual(['Route12', 1, 63]);
  host.player.direction = 'right';
  const printed: string[] = [];
  const print = host.textBox.print.bind(host.textBox);
  vi.spyOn(host.textBox, 'print').mockImplementation((source, options) => {
    if ('program' in source) printed.push(source.program);
    return print(source, options);
  });
  pressA();
  until(() => hasFlag('HIDDEN_ITEM_ROUTE_12_HYPER_POTION') && host.bag.getCount('HYPER_POTION') === 1,
    () => [], 1000);
  expect(printed).toContain('FoundHiddenItemText');
  finishTextAndMenu();
});

it('opens Route 12 south to Route 13 and keeps its house and Route 11 exits live', async () => {
  // The house door is Route12's fourth warp. Its west Route 11 connection is open only on the connected rows.
  await world('Route12', 11, 78, []);
  expect(host.gameMap.isWalkable(22, 156)).toBe(true);
  await step('up');
  expect(host.gameMap.mapData?.name).toBe('Route12SuperRodHouse');
  expect(host.state).toBe('overworld');
  await step('down');
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route12', 11, 78]);

  for (const [x, y, dir, dest, destX, destY] of [
    [0, 62, 'left', 'Route11', 59, 8], [10, 107, 'down', 'Route13', 50, 0],
  ] as const) {
    await world('Route12', x, y, []);
    expect(host.gameMap.isWalkable(2 * x, 2 * y), `${x},${y}`).toBe(true);
    host.player.direction = dir;
    await step(dir);
    for (let i = 0; i < 60; i++) tick();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual([dest, destX, destY]);
  }

  await world('Route12', 10, 107, []);
  expect(host.gameMap.mapData?.connections).toEqual([
    { direction: 'north', mapName: 'LavenderTown', offset: 0 }, { direction: 'south', mapName: 'Route13', offset: -20 },
    { direction: 'west', mapName: 'Route11', offset: 27 },
  ]);
  expect(host.gameMap.mapData?.warps.find(warp => warp.x === 11 && warp.y === 77)?.destMap).toBe('Route12SuperRodHouse');
});

it('clears Route 12 FIGHT on the no-battle path but leaves it set after the BEAT branch', async () => {
  await world('Route12', 10, 61, []);
  expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
  expect([hasFlag(ROUTE12_FIGHT), getMapScript('Route12')]).toEqual([false, 0]);
  setFlag(ROUTE12_FIGHT);
  const wake = runMapScript(host.overworldDeps(), host.ow, true);
  expect(wake?.type).toBe('script');
  expect(hasFlag(ROUTE12_FIGHT)).toBe(false);
  setMapScript('Route12', 0);
  setFlag(ROUTE12_BEAT); setFlag(ROUTE12_FIGHT);
  expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
  expect(hasFlag(ROUTE12_FIGHT)).toBe(true);
  clearFlag(ROUTE12_BEAT);
});

it('Route12SnorlaxPostBattleScript holds Delay3 and ignores the returned text on raw result 2', async () => {
  await world('Route12', 10, 61, []);
  setMapScript('Route12', 3);
  setLastBattleResult(2);
  const action = runMapScript(host.overworldDeps(), host.ow, true);
  if (action?.type !== 'script') throw new Error('Route 12 post-battle script missing');
  expect(action.commands).not.toContainEqual({ type: 'printText', program: 'Route12SnorlaxCalmedDownText' });
  host.startScript(action.commands);
  let beatFrame = -1, defaultFrame = -1;
  for (let frame = 0; frame < 60 && defaultFrame < 0; frame++) {
    tick();
    if (beatFrame < 0 && hasFlag(ROUTE12_BEAT)) beatFrame = frame;
    if (getMapScript('Route12') === 0) defaultFrame = frame;
  }
  expect(defaultFrame - beatFrame).toBe(4);
});
