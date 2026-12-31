import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.hoisted(() => Object.assign(globalThis, {
  window: { addEventListener() {} },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
}));
import type { Direction, GameButton } from './core';
import * as audio from './audio';
import * as input from './input';
import { clearFlag, getFossilMon, hasFlag, setFossilMon, setFlag } from './events';
import { getActiveScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { getOwnedList, getSeenList, restorePokedex } from './pokedex_state';
import { getCompletedTradeFlags, inGameTradeOffer, loadInGameTrades, restoreCompletedTradeFlags } from './in_game_trades';
import { speciesInternalId } from './battle/battle_trainer_party';
import { createPokemon } from './battle/data';
import { POKEDEX_ORDER } from './battle/battle_state';
import { depositMon } from './pokemon_transfers';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem, setPartyAndBillsSavedMenuItem } from './list_state';
import { getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { debugSwitches, frameNow, gameLoopFrame, host, loadMainBattleRig, mon, output, resetGameLoopClock, resetMainBattleRig, tick, world } from './test/main_battle_rig';

const FOSSIL_FLAGS = [
  'EVENT_GAVE_FOSSIL_TO_LAB',
  'EVENT_LAB_STILL_REVIVING_FOSSIL',
  'EVENT_LAB_HANDING_OVER_FOSSIL_MON',
] as const;
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const active = () => getActiveScript()?.commands[getActiveScript()!.index];
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const pressed = () => frameNow() % 4 === 0 ? ['a' as const] : [];

function installMemoryStorage(): Map<string, string> {
  const saved = new Map<string, string>();
  globalThis.localStorage = {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => { saved.set(key, value); },
    removeItem: key => { saved.delete(key); }, clear: () => saved.clear(),
    key: index => [...saved.keys()][index] ?? null,
    get length() { return saved.size; },
  } as Storage;
  return saved;
}

function clearFossilState(): void {
  FOSSIL_FLAGS.forEach(clearFlag);
  clearFlag('EVENT_GOT_TM35');
  setFossilMon(0);
}

async function fresh(mapName: string, x: number, y: number, party: ReturnType<typeof mon>[] = [mon()]): Promise<void> {
  host.playerParty.length = 0;
  host.boxes.forEach(box => box.splice(0));
  host.currentPcBox = 0;
  await world(mapName, x, y, party);
}

function place(x: number, y: number, direction: Direction): void {
  host.player.setTilePosition(2 * x, 2 * y);
  host.player.direction = direction;
  host.ow.doorExitStep = false;
  host.ow.justWarped = false;
}

function tap(button: GameButton): number {
  while (frameNow() % 4 !== 0) tick();
  const accepted = frameNow();
  tick([button]); tick([button]); tick(); tick();
  return accepted + 2; // the two-frame overworld pass reads the held input here
}

function tapLong(button: GameButton): number {
  while (frameNow() % 4 !== 0) tick();
  const accepted = frameNow();
  for (let frame = 0; frame < 4; frame++) tick([button]);
  tick(); tick(); tick(); tick();
  return accepted + 4;
}

function tapMeasuredMenu(button: 'a' | 'b'): { acceptedAt: number; firstGlyphAt: number } {
  while (frameNow() % 4 !== 0) tick();
  const previous = text().replace(/[\s▼]/g, '');
  let acceptedAt = -1, firstGlyphAt = -1;
  for (let frame = 0; frame < 12; frame++) {
    const before = active()?.type;
    tick([button]);
    if (acceptedAt < 0 && before === 'menuInput' && active()?.type !== 'menuInput') acceptedAt = frameNow();
    const current = text().replace(/[\s▼]/g, '');
    if (acceptedAt >= 0 && current && current !== previous) { firstGlyphAt = frameNow(); break; }
  }
  tick(); tick();
  expect(acceptedAt, `${button} accepted by the live fossil list`).toBeGreaterThan(0);
  expect(firstGlyphAt, `${button} printed the next text's first glyph`).toBeGreaterThan(acceptedAt);
  return { acceptedAt, firstGlyphAt };
}

function pressA(): number {
  for (let frame = 0; frame < 90; frame++) {
    while (frameNow() % 4 !== 0) tick();
    const pressedAt = frameNow();
    tick(['a']); tick(['a']);
    if (host.textBox.active || getActiveScript() || host.state !== 'overworld') return pressedAt + 2;
    tick();
  }
  const people = host.overworldDeps().npcs.filter(person => !person.hidden)
    .map(person => `${person.data.id}@${person.mapStepX},${person.mapStepY}:${person.direction}:${person.movement.isMoving}`).join(';');
  throw new Error(`A did not start at ${at().join(',')} facing=${host.player.direction} state=${host.state} text=${text()} npcs=${people}`);
}

async function move(direction: Direction, expected?: readonly [string, number, number]): Promise<void> {
  const before = at();
  for (let frame = 0; frame < 120 && at().join('|') === before.join('|'); frame++) {
    tick([direction]); await Promise.resolve();
  }
  for (let frame = 0; frame < 600 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); frame++) {
    tick(); await Promise.resolve();
  }
  tick(); tick();
  if (expected) expect(at(), `step ${direction} from ${before.join(',')}`).toEqual(expected);
  else expect(at(), `step ${direction} from ${before.join(',')}`).not.toEqual(before);
  expect([host.state, getActiveScript(), input.joyHeldAtRead()]).toEqual(['overworld', null, 0]);
}

function programs(spy: ReturnType<typeof vi.spyOn>): unknown[] {
  return (spy.mock.calls as unknown[][]).flatMap(([source]) => source && typeof source === 'object' && 'program' in source
    ? [(source as { program: unknown }).program] : []);
}

function optionsFor(spy: ReturnType<typeof vi.spyOn>, program: string): Record<string, unknown> | undefined {
  const call = (spy.mock.calls as unknown[][]).find(([request]) => request && typeof request === 'object'
    && 'program' in request && (request as { program: unknown }).program === program);
  return call?.[1] && typeof call[1] === 'object' ? call[1] as Record<string, unknown> : undefined;
}

function waitForPrompt(limit = 8000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) return;
    tick();
  }
  throw new Error(`text prompt missing at ${at().join(',')} state=${host.state} text=${text()}`);
}

function waitForPhrase(phrase: string, limit = 12000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (text().toLowerCase().includes(phrase.toLowerCase())) return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  throw new Error(`text '${phrase}' missing at ${at().join(',')} state=${host.state} text=${text()}`);
}

function advanceUntilProgram(spy: ReturnType<typeof vi.spyOn>, program: string, limit = 12000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (programs(spy).includes(program)) return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  throw new Error(`${program} did not print while advancing at ${at().join(',')} state=${host.state} text=${text()}`);
}

function waitForProgram(spy: ReturnType<typeof vi.spyOn>, program: string, limit = 8000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (programs(spy).includes(program)) return;
    tick();
  }
  throw new Error(`${program} did not print at ${at().join(',')} state=${host.state} text=${text()}; got=${JSON.stringify(programs(spy))}`);
}

function waitForCommand(type: string, limit = 10000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (active()?.type === type) return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  throw new Error(`command ${type} missing at ${at().join(',')} state=${host.state} text=${text()} current=${active()?.type}`);
}

function finishText(limit = 16000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (host.state === 'overworld' && !host.textBox.active && !getActiveScript() && input.joyHeldAtRead() === 0) return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  throw new Error(`text did not finish at ${at().join(',')} state=${host.state} active=${active()?.type} text=${text()}`);
}

function waitForNpcStopped(id: string): void {
  const npc = host.overworldDeps().npcs.find(person => person.data.id === id);
  expect(npc, `live ${id} exists`).toBeDefined();
  if (!npc) return;
  let still = 0;
  for (let frame = 0; frame < 1200 && still < 8; frame++) {
    tick(); still = npc.movement.isMoving ? 0 : still + 1;
  }
  expect([npc.movement.isMoving, still], `${id} stopped before interaction`).toEqual([false, 8]);
}

function faceNpc(id: string): void {
  const npc = host.overworldDeps().npcs.find(person => person.data.id === id);
  expect(npc, `live ${id} exists`).toBeDefined();
  if (!npc) return;
  const spots: [number, number, Direction][] = [
    [npc.mapStepX - 1, npc.mapStepY, 'right'], [npc.mapStepX + 1, npc.mapStepY, 'left'],
    [npc.mapStepX, npc.mapStepY - 1, 'down'], [npc.mapStepX, npc.mapStepY + 1, 'up'],
  ];
  const spot = spots.find(([x, y]) => host.gameMap.isWalkable(2 * x, 2 * y)
    && !host.gameMap.getWarpAt(2 * x, 2 * y)
    && !host.overworldDeps().npcs.some(person => person !== npc && !person.hidden && person.mapStepX === x && person.mapStepY === y));
  expect(spot, `${id} has an adjacent square`).toBeDefined();
  if (spot) place(spot[0], spot[1], spot[2]);
}

function answerQuestion(answer: 'yes' | 'no' | 'b'): void {
  expect(active()?.type).toBe('yesNoChoice');
  if (answer === 'b') tap('b');
  else {
    if (answer === 'no') tap('down');
    tap('a');
  }
}

/** The tile rows with any ink in screen column 1, where the list's arrow goes, inside a box of this height. */
function arrowRows(height: number): number[] {
  resetGameLoopClock(); gameLoopFrame();
  const pixel = (x: number, y: number) => output.pixels.slice((y * 160 + x) * 4, (y * 160 + x) * 4 + 3).join();
  const paper = pixel(8, 8);
  return Array.from({ length: height - 2 }, (_, index) => index + 1)
    .filter(row => Array.from({ length: 64 }, (_, at) => pixel(8 + at % 8, 8 * row + (at >> 3))).some(colour => colour !== paper));
}

function noFlags(): boolean { return FOSSIL_FLAGS.every(flag => !hasFlag(flag)); }

function livePrintFrames(): { spy: ReturnType<typeof vi.spyOn>; frames: Map<string, number[]> } {
  const frames = new Map<string, number[]>();
  const original = TextBox.prototype.print;
  const spy = vi.spyOn(TextBox.prototype, 'print').mockImplementation(function(this: TextBox,
    ...args: Parameters<TextBox['print']>) {
    const request = args[0];
    if (request && typeof request === 'object' && 'program' in request) {
      const list = frames.get(request.program) ?? [];
      list.push(frameNow()); frames.set(request.program, list);
    }
    return original.apply(this, args);
  });
  return { spy, frames };
}

function pathTo(goal: readonly [number, number]): Direction[] | null {
  if (!host.gameMap.mapData) throw new Error('walk needs a loaded map');
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const start: [number, number] = [host.player.mapStepX, host.player.mapStepY];
  const queue: [number, number][] = [start];
  const previous = new Map<string, { from: string; direction: Direction }>();
  const seen = new Set([key(...start)]);
  const blocked = new Set(host.overworldDeps().npcs.filter(npc => !npc.hidden).map(npc => key(npc.mapStepX, npc.mapStepY)));
  const options: readonly [number, number, Direction][] = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']];
  let finish: string | undefined;
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index]!;
    if (x === goal[0] && y === goal[1]) { finish = key(x, y); break; }
    for (const [dx, dy, direction] of options) {
      const ledge = host.gameMap.isLedge(2 * x, 2 * y, direction);
      const nx = x + dx * (ledge ? 2 : 1), ny = y + dy * (ledge ? 2 : 1), next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next) || blocked.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      if (!ledge && landTilePairCollision(host.gameMap.mapData.tileset, host.gameMap.getTileAt(2 * x, 2 * y + 1),
        host.gameMap.getTileAt(2 * nx, 2 * ny + 1))) continue;
      if (host.gameMap.getWarpAt(2 * nx, 2 * ny) && (nx !== goal[0] || ny !== goal[1])) continue;
      seen.add(next); previous.set(next, { from: key(x, y), direction }); queue.push([nx, ny]);
    }
  }
  if (!finish) return null;
  const path: Direction[] = [];
  for (let cursor = finish; cursor !== key(...start);) {
    const edge = previous.get(cursor)!; path.push(edge.direction); cursor = edge.from;
  }
  return path.reverse();
}

async function walkTo(x: number, y: number): Promise<void> {
  for (let frame = 0; frame < 500 && (host.player.mapStepX !== x || host.player.mapStepY !== y); frame++) {
    const path = pathTo([x, y]);
    expect(path, `collision-safe route from ${at().join(',')} to ${x},${y}`).not.toBeNull();
    if (!path?.length) break;
    await move(path[0]!);
  }
  expect(at()).toEqual([host.gameMap.mapData?.name, x, y]);
}

async function continueSavedGame(saveAlreadyWritten = false): Promise<void> {
  if (!saveAlreadyWritten) host.writeSave();
  host.reset();
  await world('PalletTown', 5, 6, []);
  for (let frame = 0; frame < 60; frame++) tick();
  host.state = 'main_menu';
  const choice = vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
  for (let frame = 0; frame < 3000 && !(host.state === 'overworld' && host.fade === 0); frame++) {
    tick(); await Promise.resolve();
  }
  choice.mockRestore();
  expect(host.state).toBe('overworld');
}

async function handOverAtCurrentRoom(item: 'DOME_FOSSIL' | 'HELIX_FOSSIL' | 'OLD_AMBER'): Promise<void> {
  const print = vi.spyOn(TextBox.prototype, 'print');
  host.bag.items = [{ id: item, count: 1 }];
  talkTo('scientist1');
  waitForCommand('menuInput'); tap('a');
  waitForProgram(print, 'GiveFossilToCinnabarLab.ScientistSeesFossilText');
  waitForCommand('yesNoChoice'); answerQuestion('yes');
  waitForPhrase('handed over'); waitForPrompt();
  expect([host.bag.getCount(item), hasFlag('EVENT_GAVE_FOSSIL_TO_LAB'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')])
    .toEqual([1, false, false]);
  advanceUntilProgram(print, 'GiveFossilToCinnabarLab.GoForAWalkText');
  expect([host.bag.getCount(item), hasFlag('EVENT_GAVE_FOSSIL_TO_LAB'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')])
    .toEqual([0, false, false]);
  finishText();
  expect([hasFlag('EVENT_GAVE_FOSSIL_TO_LAB'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL'),
    hasFlag('EVENT_LAB_HANDING_OVER_FOSSIL_MON')]).toEqual([true, true, false]);
}

async function handOverFossil(item: 'DOME_FOSSIL' | 'HELIX_FOSSIL' | 'OLD_AMBER'): Promise<void> {
  clearFossilState();
  await fresh('CinnabarLabFossilRoom', 4, 4);
  await handOverAtCurrentRoom(item);
}

function readyFossil(species: number): void {
  clearFossilState();
  setFossilMon(species);
  setFlag('EVENT_GAVE_FOSSIL_TO_LAB');
}

function useBagItemLive(id: 'BICYCLE' | 'ESCAPE_ROPE'): void {
  host.bag.items = [{ id, count: 1 }]; setBagSavedMenuItem(0); setBattleAndStartSavedMenuItem(2); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 16; frame++) tick(); tap('a');
  if (id === 'ESCAPE_ROPE') { for (let frame = 0; frame < 3; frame++) tick(); tap('a'); }
  waitForPrompt();
}

function useDigLive(): string | null {
  const digger = createPokemon('RATTATA', 10)!; digger.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
  host.playerParty.length = 0; host.playerParty.push(digger);
  setPartyAndBillsSavedMenuItem(0); setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 24; frame++) tick(); tap('a');
  for (let frame = 0; frame < 5; frame++) tick(); tap('a');
  for (let frame = 0; frame < 1000 && Reflect.get(host.partyMenu, 'fieldResultText') !== 'ItemUseNotTimeText'; frame++) tick();
  return Reflect.get(host.partyMenu, 'fieldResultText') as string | null;
}

function useFieldMoveLive(move: 'FLY' | 'TELEPORT' | 'CUT' | 'SURF' | 'STRENGTH' | 'FLASH'): string | null {
  const user = mon(); user.moves = [{ id: move, pp: 15, maxPp: 15 }];
  host.playerParty.length = 0; host.playerParty.push(user);
  for (const badge of ['BADGE_1', 'BADGE_2', 'BADGE_3', 'BADGE_4', 'BADGE_5']) setFlag(badge);
  setPartyAndBillsSavedMenuItem(0); setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 24; frame++) tick(); tap('a');
  for (let frame = 0; frame < 5; frame++) tick(); tap('a');
  for (let frame = 0; frame < 1000 && !Reflect.get(host.partyMenu, 'fieldResultText'); frame++) tick();
  return Reflect.get(host.partyMenu, 'fieldResultText') as string | null;
}

function closeMenusToOverworld(): void {
  for (let frame = 0; frame < 5000; frame++) {
    if (host.state === 'overworld' && !getActiveScript() && !host.textBox.active && input.joyHeldAtRead() === 0) break;
    if (active()?.type === 'yesNoChoice') answerQuestion('b');
    else if (active()?.type === 'fieldPartyChoice') tapLong('b');
    else if (host.textBox.active && host.textBox.isWaitingForInput) tap('a');
    else if (host.state !== 'overworld') tick(frameNow() % 16 < 8 ? ['b'] : []);
    else tick();
  }
  expect([host.state, getActiveScript(), input.joyHeldAtRead()]).toEqual(['overworld', null, 0]);
}

function talkTo(id: string): void {
  for (let attempt = 0; attempt < 16; attempt++) {
    waitForNpcStopped(id); faceNpc(id); tap('a');
    if (host.textBox.active || getActiveScript() || host.state !== 'overworld') return;
  }
  const npc = host.overworldDeps().npcs.find(person => person.data.id === id);
  throw new Error(`talk to ${id} missed at ${at().join(',')} facing=${host.player.direction} npc=${npc?.mapStepX},${npc?.mapStepY}`);
}

function waitForTradeLoading(limit = 12000): void {
  for (let frame = 0; frame < limit && !host.tradeLoading; frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  expect(host.tradeLoading, 'the live trade reached its loading handoff').toBe(true);
}

beforeAll(async () => { await loadMainBattleRig(); await loadInGameTrades(); });
beforeEach(() => {
  resetMainBattleRig(); installMemoryStorage(); debugSwitches.noEncounters = true;
  const fetchJson = globalThis.fetch;
  vi.stubGlobal('fetch', async (path: string) => path.endsWith('.tilemap')
    ? new Response(new Uint8Array(readFileSync('static/' + path))) : fetchJson(path));
  clearFossilState(); restoreCompletedTradeFlags(); restorePokedex([25], [25]);
});
afterEach(() => { debugSwitches.noEncounters = false; host.reset(); vi.restoreAllMocks(); });

it('walks every Cinnabar Lab door mat with the right sound, Pikachu square and uninterrupted Cinnabar song', async () => {
  const sounds = vi.spyOn(audio, 'playSFX');
  const music = vi.spyOn(audio, 'playMusic');
  const defaultMusic = vi.spyOn(audio, 'playDefaultMusic');
  await fresh('CinnabarIsland', 6, 10);
  sounds.mockClear(); music.mockClear(); defaultMusic.mockClear();
  await move('up', ['CinnabarLab', 2, 7]);
  expect([sounds.mock.calls.map(([name]) => name), host.player.direction, host.pikachuFollower.x / 16,
    host.pikachuFollower.y / 16, audio.getBattleAudioEngines().banks.lastMusicSoundId, music.mock.calls, defaultMusic.mock.calls])
    .toEqual([['go_inside'], 'up', 3, 7, 0xcd, [], []]);

  for (const x of [2, 3]) {
    await fresh('CinnabarLab', x, 6); sounds.mockClear(); music.mockClear(); defaultMusic.mockClear();
    await move('down', ['CinnabarIsland', 6, 10]);
    const playedSounds = sounds.mock.calls.map(([name]) => name);
    expect(playedSounds[playedSounds.length - 1]).toBe('go_outside');
    expect([host.player.direction, host.pikachuFollower.x / 16, host.pikachuFollower.y / 16,
      audio.getBattleAudioEngines().banks.lastMusicSoundId, music.mock.calls, defaultMusic.mock.calls])
      .toEqual(['down', 6, 9, 0xcd, [], []]);
  }

  const rooms = [
    { name: 'CinnabarLabTradeRoom', x: 8, music: 0xcd },
    { name: 'CinnabarLabMetronomeRoom', x: 12, music: 0xcd },
    { name: 'CinnabarLabFossilRoom', x: 16, music: 0xcd },
  ] as const;
  for (const room of rooms) {
    await fresh('CinnabarLab', room.x, 5); sounds.mockClear(); music.mockClear(); defaultMusic.mockClear();
    await move('up', [room.name, 2, 7]);
    expect([sounds.mock.calls.map(([name]) => name), host.player.direction, host.pikachuFollower.x / 16,
      host.pikachuFollower.y / 16, audio.getBattleAudioEngines().banks.lastMusicSoundId, music.mock.calls, defaultMusic.mock.calls], room.name)
      .toEqual([['go_outside'], 'up', 3, 7, room.music, [], []]);
    for (const x of [2, 3]) {
      await fresh(room.name, x, 6); sounds.mockClear(); music.mockClear(); defaultMusic.mockClear();
      await move('down', ['CinnabarLab', room.x, 5]);
      const playedSounds = sounds.mock.calls.map(([name]) => name);
      expect(playedSounds[playedSounds.length - 1], `${room.name} mat ${x}`).toBe('go_outside');
      expect([host.player.direction, host.pikachuFollower.x / 16, host.pikachuFollower.y / 16,
        audio.getBattleAudioEngines().banks.lastMusicSoundId, music.mock.calls, defaultMusic.mock.calls], `${room.name} mat ${x}`)
        .toEqual(['down', room.x, 4, 0xcd, [], []]);
    }
  }
});

it('prints the Lab text, e-mail, pipe and bookshelves, opens both PCs, and stays silent on the empty squares', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  const rows: [string, number, number, Direction, string][] = [
    ['CinnabarLab', 1, 4, 'up', 'We study POKéMON'],
    ['CinnabarLab', 3, 3, 'up', "DR.FUJI"],
    ['CinnabarLab', 9, 5, 'up', 'Meeting Room'],
    ['CinnabarLab', 13, 5, 'up', 'R-and-D Room'],
    ['CinnabarLab', 17, 5, 'up', 'Testing Room'],
    ['CinnabarLabTradeRoom', 3, 3, 'up', 'MT.MOON'],
    ['CinnabarLabMetronomeRoom', 0, 5, 'up', 'e-mail message'],
    ['CinnabarLabMetronomeRoom', 1, 5, 'up', 'e-mail message'],
    ['CinnabarLabMetronomeRoom', 0, 3, 'down', 'e-mail message'],
    ['CinnabarLabMetronomeRoom', 2, 2, 'up', 'amber pipe'],
  ];
  for (const [mapName, x, y, direction, phrase] of rows) {
    await fresh(mapName, x, y); place(x, y, direction); print.mockClear(); pressA();
    waitForPhrase(phrase);
    finishText();
  }
  await fresh('CinnabarLabMetronomeRoom', 5, 6); talkTo('scientist2'); waitForPhrase('EEVEE'); finishText();

  await fresh('CinnabarLabMetronomeRoom', 5, 2);
  for (const [x, y] of [[5, 2], [6, 2], [6, 6], [7, 6]]) { // (7,2) is under a shelf too, but the TM35 scientist stands there
    place(x, y, 'up'); print.mockClear(); pressA(); waitForPrompt();
    expect(text().toLowerCase()).toContain('pokémon');
    expect(programs(print)).toContain('PokemonBooksText');
    finishText();
  }

  for (const x of [0, 2]) {
    await fresh('CinnabarLabFossilRoom', x, 5); place(x, 5, 'up'); pressA();
    waitForCommand('pc');
    expect(active()).toMatchObject({ type: 'pc', mode: 'generic' });
    for (let frame = 0; frame < 1000 && active()?.type === 'pc'; frame++) tick(frameNow() % 4 === 0 ? ['b'] : []);
    finishText();
    expect([host.state, getActiveScript(), input.joyHeldAtRead()]).toEqual(['overworld', null, 0]);
  }

  for (const [mapName, x, y, direction] of [
    ['CinnabarLabFossilRoom', 1, 5, 'up'], ['CinnabarLabFossilRoom', 0, 3, 'down'],
    ['CinnabarLabMetronomeRoom', 6, 3, 'down'],
  ] as const) {
    await fresh(mapName, x, y); place(x, y, direction); print.mockClear();
    const before = frameNow();
    for (let frame = 0; frame < 16; frame++) tick(frame % 4 === 0 ? ['a'] : []);
    expect([programs(print), host.textBox.active, getActiveScript(), host.state, frameNow() - before], `${mapName} (${x},${y})`)
      .toEqual([[], false, null, 'overworld', 16]);
  }
});

it('gives TM35 after a full-bag retry and sets its event after the received text, before the last press, then explains it on later talks', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  await fresh('CinnabarLabMetronomeRoom', 6, 2);
  place(6, 2, 'right');
  host.bag.items = Array.from({ length: 20 }, () => ({ id: 'POTION', count: 1 }));
  pressA(); advanceUntilProgram(print, 'CinnabarLabMetronomeRoomScientist1Text.TM35NoRoomText');
  expect([host.bag.getCount('TM35'), hasFlag('EVENT_GOT_TM35')]).toEqual([0, false]);
  finishText();

  host.bag.items = [];
  print.mockClear(); place(6, 2, 'right'); pressA();
  advanceUntilProgram(print, 'CinnabarLabMetronomeRoomScientist1Text.ReceivedTM35Text');
  expect([host.bag.getCount('TM35'), hasFlag('EVENT_GOT_TM35')]).toEqual([1, false]);
  waitForCommand('displayClose'); waitForPrompt(); expect([host.bag.getCount('TM35'), hasFlag('EVENT_GOT_TM35')]).toEqual([1, true]);
  finishText(); expect([host.bag.getCount('TM35'), hasFlag('EVENT_GOT_TM35')]).toEqual([1, true]);
  print.mockClear(); place(6, 2, 'right'); pressA();
  waitForProgram(print, 'CinnabarLabMetronomeRoomScientist1Text.TM35ExplanationText');
  finishText(); expect(programs(print)).toEqual(['CinnabarLabMetronomeRoomScientist1Text.TM35ExplanationText']);
});

it('keeps fossils in DOME, HELIX, OLD AMBER order and uses the exact one- and two-row list boxes and cursor movement', async () => {
  const timed = livePrintFrames();
  const print = timed.spy;
  await fresh('CinnabarLabFossilRoom', 4, 4);
  host.bag.items = [{ id: 'DOME_FOSSIL', count: 1 }];
  waitForNpcStopped('scientist1'); faceNpc('scientist1'); print.mockClear();
  const firstPress = pressA();
  waitForCommand('menuInput');
  expect((timed.frames.get('CinnabarLabFossilRoomScientist1Text.Text')?.[0] ?? 0) - firstPress).toBe(20);
  const firstRun = getActiveScript()!;
  const firstBox = firstRun.commands.find(command => command.type === 'menuBox');
  expect(firstBox).toMatchObject({ type: 'menuBox', layout: { x: 0, y: 0, width: 15, height: 4,
    labels: [{ x: 2, y: 2, text: expect.stringContaining('DOME') }] } });
  gameLoopFrame();
  expect(programs(print)[0]).toBe('CinnabarLabFossilRoomScientist1Text.Text');
  const cancelTiming = tapMeasuredMenu('b'); waitForProgram(print, 'GiveFossilToCinnabarLab.ComeAgainText');
  expect(cancelTiming.firstGlyphAt - cancelTiming.acceptedAt).toBe(3);
  finishText();
  expect([host.bag.getCount('DOME_FOSSIL'), noFlags()]).toEqual([1, true]);

  await fresh('CinnabarLabFossilRoom', 4, 4);
  host.bag.items = [{ id: 'OLD_AMBER', count: 1 }, { id: 'HELIX_FOSSIL', count: 1 }];
  waitForNpcStopped('scientist1'); faceNpc('scientist1'); print.mockClear(); timed.frames.clear(); pressA(); waitForCommand('menuInput');
  const secondRun = getActiveScript()!;
  const secondBox = secondRun.commands.find(command => command.type === 'menuBox');
  expect(secondBox).toMatchObject({ type: 'menuBox', layout: { x: 0, y: 0, width: 15, height: 6,
    labels: [{ x: 2, y: 2, text: expect.stringContaining('HELIX') }, { x: 2, y: 4, text: expect.stringContaining('OLD AMBER') }] } });
  // The arrow as drawn: two rows down for the second fossil, and it stays there on another down.
  tap('up'); expect(arrowRows(6)).toEqual([2]);
  tap('down'); expect(arrowRows(6)).toEqual([4]);
  tap('down'); expect(arrowRows(6)).toEqual([4]);
  const chooseAmberTiming = tapMeasuredMenu('a');
  waitForProgram(print, 'GiveFossilToCinnabarLab.ScientistSeesFossilText');
  expect(chooseAmberTiming.firstGlyphAt - chooseAmberTiming.acceptedAt).toBe(3);
  expect(optionsFor(print, 'GiveFossilToCinnabarLab.ScientistSeesFossilText')?.bindings)
    .toEqual({ nameBuffer: 'OLD AMBER', stringBuffer: 'AERODACTYL' });
  expect(getFossilMon()).toBe(0xab);
  expect(host.bag.getCount('OLD_AMBER')).toBe(1);
  waitForCommand('yesNoChoice');
  answerQuestion('b');
  waitForProgram(print, 'GiveFossilToCinnabarLab.ComeAgainText'); finishText();
  expect([host.bag.getCount('OLD_AMBER'), host.bag.getCount('HELIX_FOSSIL'), noFlags()]).toEqual([1, 1, true]);

  // Down and up again is the first row, so both keys move the cursor.
  print.mockClear(); talkTo('scientist1'); waitForCommand('menuInput'); tick(); tick();
  tap('down'); tap('up'); tap('a'); waitForProgram(print, 'GiveFossilToCinnabarLab.ScientistSeesFossilText');
  expect(getFossilMon()).toBe(0x62);
  waitForCommand('yesNoChoice'); answerQuestion('no'); finishText();
});

it('prints no-fossil text and hands over each fossil only after its separate source text', async () => {
  const timed = livePrintFrames();
  const print = timed.spy;
  await fresh('CinnabarLabFossilRoom', 4, 4);
  waitForNpcStopped('scientist1'); faceNpc('scientist1');
  const emptyPress = pressA();
  waitForProgram(print, 'CinnabarLabFossilRoomScientist1Text.Text');
  expect((timed.frames.get('CinnabarLabFossilRoomScientist1Text.Text')?.[0] ?? 0) - emptyPress).toBe(20);
  advanceUntilProgram(print, 'CinnabarLabFossilRoomScientist1Text.NoFossilsText'); finishText();
  expect(noFlags()).toBe(true);

  const rows = [
    { item: 'DOME_FOSSIL', species: 0x5a, mon: 'KABUTO' },
    { item: 'HELIX_FOSSIL', species: 0x62, mon: 'OMANYTE' },
    { item: 'OLD_AMBER', species: 0xab, mon: 'AERODACTYL' },
  ] as const;
  for (const row of rows) {
    clearFossilState();
    await fresh('CinnabarLabFossilRoom', 4, 4);
    host.bag.items = [{ id: row.item, count: 1 }];
    waitForNpcStopped('scientist1'); faceNpc('scientist1'); print.mockClear(); timed.frames.clear();
    const pressAt = pressA();
    waitForCommand('menuInput');
    expect((timed.frames.get('CinnabarLabFossilRoomScientist1Text.Text')?.[0] ?? 0) - pressAt, row.item).toBe(20);
    const chooseTiming = tapMeasuredMenu('a');
    waitForProgram(print, 'GiveFossilToCinnabarLab.ScientistSeesFossilText');
    expect(chooseTiming.firstGlyphAt - chooseTiming.acceptedAt, row.item).toBe(3);
    expect(optionsFor(print, 'GiveFossilToCinnabarLab.ScientistSeesFossilText')?.bindings)
      .toEqual({ nameBuffer: row.item === 'OLD_AMBER' ? 'OLD AMBER' : row.item.replace('_', ' '), stringBuffer: row.mon });
    expect([getFossilMon(), host.bag.getCount(row.item), noFlags()]).toEqual([row.species, 1, true]);

    waitForCommand('yesNoChoice'); answerQuestion('yes');
    waitForProgram(print, 'GiveFossilToCinnabarLab.ScientistTakesFossilText');
    waitForPhrase('handed over'); waitForPrompt();
    expect([host.bag.getCount(row.item), noFlags()]).toEqual([1, true]);
    advanceUntilProgram(print, 'GiveFossilToCinnabarLab.GoForAWalkText');
    expect([host.bag.getCount(row.item), noFlags()]).toEqual([0, true]);
    waitForPhrase('little while'); waitForPrompt();
    expect([hasFlag('EVENT_GAVE_FOSSIL_TO_LAB'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')]).toEqual([true, true]);
    finishText();
    expect([hasFlag('EVENT_GAVE_FOSSIL_TO_LAB'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL'),
      hasFlag('EVENT_LAB_HANDING_OVER_FOSSIL_MON'), getFossilMon()])
      .toEqual([true, true, false, row.species]);
  }
});

/** Every stop of a conversation, in order: the bottom line each press answers, the list, and each question. */
function stops(id: string, answers: { list?: 'a' | 'b'; choice?: 'yes' | 'no' } = {}): string[] {
  const seen: string[] = [];
  const line = () => host.textBox.saveScreen().buffer.join('').replace(/▼/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(-2).join(' ');
  const leave = (command: ReturnType<typeof active>) => { for (let i = 0; i < 60 && active() === command; i++) tick(); };
  talkTo(id);
  for (let frame = 0; frame < 4000 && (host.textBox.active || getActiveScript()); frame++) {
    const command = active();
    if (command?.type === 'menuInput') { seen.push('<list>'); for (let i = 0; i < 4; i++) tick(); tap(answers.list ?? 'a'); leave(command); }
    else if (command?.type === 'yesNoChoice') {
      seen.push('<yes/no>'); for (let i = 0; i < 24; i++) tick(); answerQuestion(answers.choice ?? 'yes'); leave(command);
    } else if (host.textBox.active && host.textBox.isWaitingForInput) {
      const words = line(); seen.push(words);
      // One stop is one command on one line: a second wait on the same words belongs to another command and counts again.
      for (let i = 0; i < 20 && active() === command && host.textBox.active && host.textBox.isWaitingForInput && line() === words; i++) tap('a');
    } else tick();
  }
  expect([host.textBox.active, getActiveScript()], `${id}: ${seen.join(' / ')}`).toEqual([false, null]);
  return seen;
}

it('stops for exactly the presses the texts ask for: `prompt` once, `done` not at all before the list, a question or the end', async () => {
  const log: Record<string, string[]> = {};
  await fresh('CinnabarLabFossilRoom', 4, 4); log.none = stops('scientist1');
  host.bag.items = [{ id: 'HELIX_FOSSIL', count: 1 }];
  log.listB = stops('scientist1', { list: 'b' }); log.no = stops('scientist1', { choice: 'no' });
  log.yes = stops('scientist1'); log.waiting = stops('scientist1');
  clearFlag('EVENT_LAB_STILL_REVIVING_FOSSIL'); log.party = stops('scientist1', { choice: 'no' });
  readyFossil(0x62); await fresh('CinnabarLabFossilRoom', 4, 4, Array.from({ length: 6 }, () => mon(19)));
  log.box = stops('scientist1', { choice: 'no' });
  readyFossil(0x62); host.boxes[0] = Array.from({ length: 20 }, () => depositMon(mon(19)));
  log.full = stops('scientist1');
  await fresh('CinnabarLabMetronomeRoom', 5, 6); host.bag.items = Array.from({ length: 20 }, () => ({ id: 'POTION', count: 1 }));
  log.tmFull = stops('scientist1'); host.bag.items = []; log.tm = stops('scientist1'); log.tmAgain = stops('scientist1');
  // Taken from text/CinnabarLabFossilRoom.asm and CinnabarLabMetronomeRoom.asm: every `para`, `cont` and `prompt` stops, `done` doesn't.
  const hello = ['Hiya!', 'important doctor!', 'POKéMON fossils!', 'for me?'];
  const sees = ['<list>', 'HELIX FOSSIL!', 'OMANYTE, a', 'that is', 'already extinct!', 'will make', 'POKéMON live', '<yes/no>'];
  const back = ['were you?', 'to life!', 'I think!'], named = [...back, 'a nickname', '<yes/no>'];
  expect(log).toEqual({
    none: [...hello, 'too bad!'],
    listB: [...hello, '<list>', 'come again!'],
    no: [...hello, ...sees, 'come again!'],
    yes: [...hello, ...sees, 'me that!', 'HELIX FOSSIL', 'little time!', 'little while!'], // the arrow covers the 18th letter, "!"
    waiting: ['little time!', 'little while!'],
    party: named, // closes without a press
    box: [...named, 'for POKéMON!', 'OMANYTE was', 'to POKéMON', 'on PC!'],
    full: [...back, 'for POKéMON!', "and can't", 'any more!', 'POKéMON CENTER!'],
    tmFull: ['cool TM!', 'of fun!', 'crammed full!'],
    tm: ['cool TM!', 'of fun!', 'received TM35!'],
    tmAgain: ['the sound', 'a METRONOME!', "POKéMON's brain", 'using moves', "doesn't know!"],
  });
});

it('cancels at the fossil list and fossil question with B or NO without removing an item or setting an event', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  await fresh('CinnabarLabFossilRoom', 4, 4);
  host.bag.items = [{ id: 'DOME_FOSSIL', count: 1 }];
  waitForNpcStopped('scientist1'); faceNpc('scientist1'); pressA(); waitForCommand('menuInput'); tap('b');
  waitForProgram(print, 'GiveFossilToCinnabarLab.ComeAgainText'); finishText();
  expect([host.bag.getCount('DOME_FOSSIL'), noFlags()]).toEqual([1, true]);

  for (const answer of ['no', 'b'] as const) {
    await fresh('CinnabarLabFossilRoom', 4, 4);
    host.bag.items = [{ id: answer === 'no' ? 'HELIX_FOSSIL' : 'OLD_AMBER', count: 1 }];
    waitForNpcStopped('scientist1'); faceNpc('scientist1'); print.mockClear(); pressA(); waitForCommand('menuInput'); tap('a');
    waitForCommand('yesNoChoice');
    const expectedSpecies = answer === 'no' ? 0x62 : 0xab;
    expect([host.bag.items[0]?.count, getFossilMon()]).toEqual([1, expectedSpecies]);
    answerQuestion(answer); waitForProgram(print, 'GiveFossilToCinnabarLab.ComeAgainText'); finishText();
    expect([host.bag.items[0]?.count, noFlags(), getFossilMon()]).toEqual([1, true, expectedSpecies]);
  }
});

it('keeps the fossil waiting through a corridor round trip, then finishes it only after walking to the island and back', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  await fresh('CinnabarIsland', 6, 10);
  await move('up', ['CinnabarLab', 2, 7]);
  await walkTo(16, 5); await move('up', ['CinnabarLabFossilRoom', 2, 7]);
  await handOverAtCurrentRoom('DOME_FOSSIL');

  await walkTo(2, 6); await move('down', ['CinnabarLab', 16, 5]);
  await walkTo(16, 5); await move('up', ['CinnabarLabFossilRoom', 2, 7]);
  talkTo('scientist1'); waitForProgram(print, 'CinnabarLabFossilRoomScientist1Text.GoForAWalkText'); finishText();
  expect([hasFlag('EVENT_GAVE_FOSSIL_TO_LAB'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL'), getFossilMon()])
    .toEqual([true, true, 0x5a]);

  await walkTo(2, 6); await move('down', ['CinnabarLab', 16, 5]);
  await walkTo(2, 6); await move('down', ['CinnabarIsland', 6, 10]);
  for (let frame = 0; frame < 8; frame++) tick();
  expect(hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')).toBe(false);
  await move('up', ['CinnabarLab', 2, 7]);
  await walkTo(16, 5); await move('up', ['CinnabarLabFossilRoom', 2, 7]);
  talkTo('scientist1'); waitForProgram(print, 'CinnabarLabFossilRoomScientist1Text.FossilIsBackToLifeText');
  expect(optionsFor(print, 'CinnabarLabFossilRoomScientist1Text.FossilIsBackToLifeText')?.bindings)
    .toEqual({ stringBuffer: 'KABUTO' });
  advanceUntilProgram(print, 'GotMonText');
  waitForCommand('yesNoChoice'); expect(programs(print)).toContain('AddedPartyMonDummyText'); answerQuestion('no'); finishText();
  expect([hasFlag('EVENT_LAB_HANDING_OVER_FOSSIL_MON'), getFossilMon(), host.playerParty[host.playerParty.length - 1]?.species.id])
    .toEqual([false, 0x5a, 140]);
});

it('collects the revived level-30 fossil for the party, another current box, and after two full-box refusals', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  const species = speciesInternalId('KABUTO'), speciesDex = 140;
  readyFossil(species); await fresh('CinnabarLabFossilRoom', 4, 4);
  talkTo('scientist1'); waitForProgram(print, 'CinnabarLabFossilRoomScientist1Text.FossilIsBackToLifeText');
  expect(optionsFor(print, 'CinnabarLabFossilRoomScientist1Text.FossilIsBackToLifeText')?.bindings)
    .toEqual({ stringBuffer: 'KABUTO' });
  expect(hasFlag('EVENT_LAB_HANDING_OVER_FOSSIL_MON')).toBe(false);
  // The normal island pass has cleared STILL already. Set it while the live ready-text branch waits so this success
  // also proves that GivePokemon clears all three event bits when it returns carry.
  setFlag('EVENT_LAB_STILL_REVIVING_FOSSIL');
  advanceUntilProgram(print, 'GotMonText');
  waitForCommand('yesNoChoice'); expect(programs(print)).toContain('AddedPartyMonDummyText'); answerQuestion('yes');
  for (let frame = 0; frame < 1000 && host.state !== 'naming_screen'; frame++) tick();
  expect(host.state).toBe('naming_screen');
  tap('a'); tap('a'); tap('start');
  for (let frame = 0; frame < 4000 && (host.state !== 'overworld' || getActiveScript()); frame++) tick();
  for (let frame = 0; frame < 8 && input.joyHeldAtRead() !== 0; frame++) tick();
  expect([host.state, getActiveScript(), host.playerParty.find(member => member.species.id === speciesDex)?.level,
    host.playerParty.find(member => member.species.id === speciesDex)?.nickname, getWalkBikeSurfState(),
    getOwnedList().includes(140), getSeenList().includes(140), noFlags(), input.joyHeldAtRead()])
    .toEqual(['overworld', null, 30, 'Aa', 0, true, true, true, 0]);

  readyFossil(species); await fresh('CinnabarLabFossilRoom', 4, 4, Array.from({ length: 6 }, () => mon(19)));
  host.currentPcBox = 5;
  host.boxes[5]!.push(depositMon(mon(25, 7)));
  talkTo('scientist1'); waitForProgram(print, 'CinnabarLabFossilRoomScientist1Text.FossilIsBackToLifeText');
  advanceUntilProgram(print, 'GotMonText');
  waitForCommand('yesNoChoice'); answerQuestion('no');
  waitForProgram(print, 'SentToBoxText');
  const boxTextBindings = optionsFor(print, 'SentToBoxText')?.bindings as { stringBuffer?: string } | undefined;
  expect(boxTextBindings?.stringBuffer).toBe('6');
  expect([host.currentPcBox, host.boxes[5]?.length, host.boxes[5]?.[0]?.speciesName,
    host.boxes[5]?.[0]?.level, host.boxes[5]?.[1]?.speciesName, host.boxes[5]?.[1]?.level])
    .toEqual([5, 2, 'Kabuto', 30, 'Pikachu', 7]);
  finishText();
  expect([noFlags(), hasFlag('EVENT_LAB_HANDING_OVER_FOSSIL_MON')]).toEqual([true, false]);

  readyFossil(species); await fresh('CinnabarLabFossilRoom', 4, 4, Array.from({ length: 6 }, () => mon(19)));
  host.currentPcBox = 5;
  host.boxes[5] = Array.from({ length: 20 }, (_, index) => depositMon(mon(19, 5 + index)));
  for (let attempt = 0; attempt < 2; attempt++) {
    print.mockClear(); talkTo('scientist1'); waitForProgram(print, 'CinnabarLabFossilRoomScientist1Text.FossilIsBackToLifeText');
    advanceUntilProgram(print, 'BoxIsFullText'); finishText();
    expect([hasFlag('EVENT_GAVE_FOSSIL_TO_LAB'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL'),
      hasFlag('EVENT_LAB_HANDING_OVER_FOSSIL_MON'), host.boxes[5]?.length]).toEqual([true, false, true, 20]);
  }
  host.boxes[5]!.pop(); print.mockClear(); talkTo('scientist1');
  waitForProgram(print, 'CinnabarLabFossilRoomScientist1Text.FossilIsBackToLifeText');
  advanceUntilProgram(print, 'GotMonText'); waitForCommand('yesNoChoice');
  answerQuestion('no');
  waitForProgram(print, 'SentToBoxText'); finishText();
  expect([host.boxes[5]?.length, host.boxes[5]?.[0]?.speciesName, host.boxes[5]?.[0]?.level,
    getOwnedList().includes(140), getSeenList().includes(140), noFlags(), input.joyHeldAtRead()])
    .toEqual([20, 'Kabuto', 30, true, true, true, 0]);
});

it('continues a waiting KABUTO in its room and on the island, tolerates older saves, and clears it for a new game', async () => {
  const storage = installMemoryStorage();
  await handOverFossil('DOME_FOSSIL');
  host.writeSave();
  expect(JSON.parse([...storage.values()][0]!).fossilMon).toBe(0x5a);
  const savedRoomSpot = at();
  await continueSavedGame(true);
  expect([at(), getFossilMon(), hasFlag('EVENT_GAVE_FOSSIL_TO_LAB'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')])
    .toEqual([savedRoomSpot, 0x5a, true, true]);
  const print = vi.spyOn(TextBox.prototype, 'print');
  talkTo('scientist1'); waitForProgram(print, 'CinnabarLabFossilRoomScientist1Text.GoForAWalkText'); finishText();

  await walkTo(2, 6); await move('down', ['CinnabarLab', 16, 5]);
  await walkTo(2, 6); await move('down', ['CinnabarIsland', 6, 10]);
  for (let frame = 0; frame < 8; frame++) tick();
  expect(hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')).toBe(false);
  host.writeSave(); await continueSavedGame(true);
  expect([at(), getFossilMon(), hasFlag('EVENT_GAVE_FOSSIL_TO_LAB'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')])
    .toEqual([['CinnabarIsland', 6, 10], 0x5a, true, false]);
  await move('up', ['CinnabarLab', 2, 7]);
  await walkTo(16, 5); await move('up', ['CinnabarLabFossilRoom', 2, 7]);
  talkTo('scientist1'); waitForProgram(print, 'CinnabarLabFossilRoomScientist1Text.FossilIsBackToLifeText');
  advanceUntilProgram(print, 'GotMonText');
  waitForCommand('yesNoChoice'); expect(programs(print)).toContain('AddedPartyMonDummyText'); answerQuestion('no'); finishText();
  for (let frame = 0; frame < 4000 && (host.state !== 'overworld' || getActiveScript()); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  expect([host.playerParty[host.playerParty.length - 1]?.species.id, host.playerParty[host.playerParty.length - 1]?.level,
    hasFlag('EVENT_GAVE_FOSSIL_TO_LAB'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL'),
    hasFlag('EVENT_LAB_HANDING_OVER_FOSSIL_MON')]).toEqual([140, 30, false, false, false]);

  setFlag('EVENT_GAVE_FOSSIL_TO_LAB'); setFossilMon(0x5a); host.writeSave();
  const key = [...storage.keys()][0]!;
  const oldSave = JSON.parse(storage.get(key)!) as Record<string, unknown>;
  delete oldSave.fossilMon; storage.set(key, JSON.stringify(oldSave));
  await continueSavedGame(true);
  expect(getFossilMon()).toBe(0);

  setFossilMon(0xab); setFlag('EVENT_GAVE_FOSSIL_TO_LAB'); host.writeSave();
  expect(JSON.parse([...storage.values()][0]!).fossilMon).toBe(0xab);
  await continueSavedGame(true);
  expect([getFossilMon(), hasFlag('EVENT_GAVE_FOSSIL_TO_LAB')]).toEqual([0xab, true]);
  await host.startNewGame();
  expect([getFossilMon(), FOSSIL_FLAGS.map(flag => hasFlag(flag)), host.state])
    .toEqual([0, [false, false, false], 'overworld']);
});

it('runs the three Cinnabar trades through the trade movie, refusals, and repeat texts', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  const trades = [
    { index: 7, map: 'CinnabarLabTradeRoom', npc: 'gramps' },
    { index: 8, map: 'CinnabarLabTradeRoom', npc: 'beauty' },
    { index: 3, map: 'CinnabarLabFossilRoom', npc: 'scientist2' },
  ] as const;
  for (const row of trades) {
    const offer = inGameTradeOffer(row.index);
    await fresh(row.map, 4, 4, [createPokemon(offer.giveMonName, 19)!]);
    print.mockClear(); talkTo(row.npc);
    const number = offer.row.dialogueSet + 1;
    waitForProgram(print, `WannaTrade${number}Text`);
    waitForCommand('yesNoChoice');
    for (let frame = 0; frame < 12; frame++) tick();
    answerQuestion('yes'); waitForCommand('fieldPartyChoice'); for (let frame = 0; frame < 60; frame++) tick(); tap('a');
    waitForProgram(print, 'ConnectCableText'); waitForTradeLoading();
    for (let frame = 0; frame < 3000 && host.tradeLoading; frame++) { tick(pressed()); await Promise.resolve(); }
    expect(host.tradeLoading).toBe(false);
    for (let frame = 0; frame < 30000 && (host.state !== 'overworld' || getActiveScript()); frame++) {
      tick(pressed()); await Promise.resolve();
    }
    const received = host.playerParty[host.playerParty.length - 1]!;
    expect([received.species.id, received.level, received.nickname, received.otName,
      getCompletedTradeFlags() & (1 << row.index), programs(print).slice(-2), getActiveScript(), input.joyHeldAtRead()])
      .toEqual([POKEDEX_ORDER[offer.row.receiveSpecies - 1], 19, offer.row.nickname, 'TRAINER', 1 << row.index,
        [`TradedForText`, `Thanks${number}Text`], null, 0]);
    print.mockClear(); talkTo(row.npc); waitForProgram(print, `AfterTrade${number}Text`); finishText();
    expect(programs(print)).toEqual([`AfterTrade${number}Text`]);
  }

  const gramps = inGameTradeOffer(7);
  restoreCompletedTradeFlags();
  await fresh('CinnabarLabTradeRoom', 4, 4, [createPokemon(gramps.giveMonName, 20)!]);
  print.mockClear(); talkTo('gramps'); waitForProgram(print, 'WannaTrade2Text'); waitForCommand('yesNoChoice');
  for (let frame = 0; frame < 12; frame++) tick(); answerQuestion('no');
  waitForProgram(print, 'NoTrade2Text'); finishText(); expect(getCompletedTradeFlags()).toBe(0);

  restoreCompletedTradeFlags(); await fresh('CinnabarLabTradeRoom', 4, 4, [mon(25)]);
  print.mockClear(); talkTo('gramps'); waitForProgram(print, 'WannaTrade2Text'); waitForCommand('yesNoChoice');
  for (let frame = 0; frame < 12; frame++) tick(); answerQuestion('yes');
  waitForCommand('fieldPartyChoice'); for (let frame = 0; frame < 60; frame++) tick(); tap('a');
  waitForProgram(print, 'WrongMon2Text'); finishText();
  expect(getCompletedTradeFlags()).toBe(0);

  const beauty = inGameTradeOffer(8);
  restoreCompletedTradeFlags();
  await fresh('CinnabarLabTradeRoom', 4, 4, [createPokemon(beauty.giveMonName, 20)!]);
  print.mockClear(); talkTo('beauty'); waitForProgram(print, 'WannaTrade3Text'); waitForCommand('yesNoChoice');
  for (let frame = 0; frame < 12; frame++) tick(); answerQuestion('yes');
  waitForCommand('fieldPartyChoice'); for (let frame = 0; frame < 60; frame++) tick(); tap('b');
  waitForProgram(print, 'NoTrade3Text'); finishText();
  expect(getCompletedTradeFlags()).toBe(0);
});

it('refuses BICYCLE, ESCAPE ROPE and DIG in all four Lab maps, and tests the six field moves in each room', async () => {
  const rooms = ['CinnabarLab', 'CinnabarLabTradeRoom', 'CinnabarLabMetronomeRoom', 'CinnabarLabFossilRoom'] as const;
  for (const mapName of rooms) {
    await fresh(mapName, 4, 4); setWalkBikeSurfState(0); useBagItemLive('BICYCLE');
    expect([text().toLowerCase(), host.bag.getCount('BICYCLE')]).toEqual([expect.stringContaining('no cycling allowed here'), 1]);
    closeMenusToOverworld(); expect(getWalkBikeSurfState()).toBe(0);

    await fresh(mapName, 4, 4); useBagItemLive('ESCAPE_ROPE');
    expect(text().toLowerCase()).toContain("this isn't the");
    waitForPhrase('time'); expect([text().toLowerCase(), host.bag.getCount('ESCAPE_ROPE')])
      .toEqual([expect.stringContaining('time'), 1]);
    closeMenusToOverworld(); expect(at()[0]).toBe(mapName);

    await fresh(mapName, 4, 4);
    expect(useDigLive()).toBe('ItemUseNotTimeText');
    closeMenusToOverworld(); expect(at()[0]).toBe(mapName);
  }

  const fieldRooms = ['CinnabarLabTradeRoom', 'CinnabarLabMetronomeRoom', 'CinnabarLabFossilRoom'] as const;
  const fieldMoves = [
    ['FLY', 'StartMenu_Pokemon.cannotFlyHereText'],
    ['TELEPORT', 'StartMenu_Pokemon.cannotUseTeleportNowText'],
    ['CUT', 'UsedCut.NothingToCutText'], ['SURF', 'NoSurfingHereText'],
    ['STRENGTH', '_UsedStrengthText'], ['FLASH', 'StartMenu_Pokemon.flashLightsAreaText'],
  ] as const;
  for (const mapName of fieldRooms) for (const [move, expected] of fieldMoves) {
    await fresh(mapName, 4, 4);
    expect(useFieldMoveLive(move), `${mapName} ${move}`).toBe(expected);
    closeMenusToOverworld();
    expect([at()[0], getActiveScript(), input.joyHeldAtRead()], `${mapName} ${move} released the field menu`)
      .toEqual([mapName, null, 0]);
  }
});

